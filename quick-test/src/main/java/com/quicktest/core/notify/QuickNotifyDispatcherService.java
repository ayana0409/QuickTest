package com.quicktest.core.notify;

import com.quicktest.modules.proctoring.dto.ViolationAlertMessage;
import lombok.extern.slf4j.Slf4j;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Qualifier;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpEntity;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Service;
import org.springframework.web.client.HttpStatusCodeException;
import org.springframework.web.client.ResourceAccessException;
import org.springframework.web.client.RestTemplate;

import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

/**
 * Asynchronous dispatcher transmitting real-time proctoring events and transactional email
 * requests to the QuickNotify Hub via its HTTP inbound endpoint (/api/v1/notify).
 * Strictly conforms to the QuickNotify JSON Envelope specification.
 */
@Slf4j
@Service
public class QuickNotifyDispatcherService {

    private static final String PROJECT_ID = "quicktest";
    private static final String CHANNEL_WEBSOCKET = "websocket";
    private static final String CHANNEL_EMAIL = "email";
    private static final String SCOPE_USER = "user";
    private static final String CONTENT_TYPE_RAW = "raw";
    private static final String CONTENT_TYPE_TEMPLATE = "template";
    private static final String TEMPLATE_PASSWORD_RESET = "password_reset";
    private static final String APP_DISPLAY_NAME = "QuickTest";
    private static final String PASSWORD_RESET_SUBJECT = "Đặt lại mật khẩu tài khoản QuickTest";
    private static final int MAX_EMAIL_RETRIES = 2;

    @Value("${quicknotify.base-url:http://localhost:8080}")
    private String quickNotifyBaseUrl;

    @Value("${quicknotify.api-key:${QUICKNOTIFY_API_KEY:}}")
    private String quickNotifyApiKey;

    private final RestTemplate restTemplate;
    private final RestTemplate emailRestTemplate;
    private long emailRetryBaseDelayMs = 2000L;

    @Autowired
    public QuickNotifyDispatcherService(
            @Qualifier("quickNotifyRestTemplate") RestTemplate restTemplate,
            @Qualifier("quickNotifyEmailRestTemplate") RestTemplate emailRestTemplate) {
        this.restTemplate = restTemplate;
        this.emailRestTemplate = emailRestTemplate;
    }

    /**
     * Asynchronously dispatches a candidate violation alert to both the candidate channel
     * and the teacher proctoring monitor channel.
     * Non-blocking: executed on the dedicated 'quickNotifyExecutor' thread pool.
     */
    @Async("quickNotifyExecutor")
    public void dispatchViolationAlert(UUID attemptId, UUID examId, ViolationAlertMessage alert) {
        String alertMessageText = alert.getMessage() != null ? alert.getMessage() : "Cảnh báo vi phạm quy chế thi";

        // 1. Dispatch alert directly to candidate's personal attempt channel
        Map<String, Object> candidateData = new HashMap<>();
        candidateData.put("message", alertMessageText);
        candidateData.put("eventType", "VIOLATION_ALERT");
        candidateData.put("attemptId", attemptId.toString());
        candidateData.put("violationType", alert.getViolationType() != null ? alert.getViolationType().name() : null);
        candidateData.put("violationCount", alert.getViolationCount());
        candidateData.put("maxAllowed", alert.getMaxAllowed());
        candidateData.put("remainingAllowed", alert.getRemainingAllowed());
        candidateData.put("disqualified", Boolean.TRUE.equals(alert.getDisqualified()));
        candidateData.put("evidenceUrl", alert.getEvidenceUrl());
        candidateData.put("timestamp", alert.getTimestamp() != null ? alert.getTimestamp().toString() : null);

        sendNotifyEnvelope("att_" + attemptId, "high", candidateData);

        // 2. Broadcast violation event to teacher monitoring channel for this exam
        Map<String, Object> teacherData = new HashMap<>();
        teacherData.put("message", String.format("Thí sinh bài thi %s vi phạm: %s", attemptId, alertMessageText));
        teacherData.put("eventType", "CANDIDATE_VIOLATION");
        teacherData.put("attemptId", attemptId.toString());
        teacherData.put("examId", examId.toString());
        teacherData.put("violationType", alert.getViolationType() != null ? alert.getViolationType().name() : null);
        teacherData.put("violationCount", alert.getViolationCount());
        teacherData.put("disqualified", Boolean.TRUE.equals(alert.getDisqualified()));
        teacherData.put("evidenceUrl", alert.getEvidenceUrl());
        teacherData.put("timestamp", alert.getTimestamp() != null ? alert.getTimestamp().toString() : null);

        sendNotifyEnvelope("exam_monitor_" + examId, "high", teacherData);
    }

    /**
     * Broadcasts an exam lifecycle event (e.g. EXAM_CLOSED, AUTO_SUBMIT) to all active candidate
     * channels (att_{attemptId}) as well as the teacher monitoring channel (exam_monitor_{examId}).
     */
    @Async("quickNotifyExecutor")
    public void dispatchExamLifecycleEvent(
            UUID examId,
            java.util.Collection<UUID> attemptIds,
            String eventType,
            String action,
            String reason,
            String message) {
        if (examId == null) {
            return;
        }
        Map<String, Object> data = new HashMap<>();
        data.put("message", message != null ? message : "Thông báo kỳ thi");
        data.put("eventType", eventType);
        data.put("action", action);
        data.put("examId", examId.toString());
        data.put("reason", reason);

        if (attemptIds != null) {
            for (UUID attemptId : attemptIds) {
                if (attemptId != null) {
                    sendNotifyEnvelope("att_" + attemptId, "high", data);
                }
            }
        }
        sendNotifyEnvelope("exam_monitor_" + examId, "high", data);
    }

    /**
     * Asynchronously dispatches a session eviction signal when a candidate opens the exam
     * on another device, browser, or tab, kicking out the previous session immediately.
     */
    @Async("quickNotifyExecutor")
    public void dispatchSessionEvicted(
            UUID attemptId,
            UUID examId,
            String evictedSessionToken,
            String activeSessionToken,
            String newIpAddress) {

        String evictionMessage = "Bài thi của bạn vừa được mở trên một thiết bị hoặc trình duyệt khác. Để bảo đảm tính bảo mật và công bằng, phiên làm bài tại đây đã dừng lại.";

        Map<String, Object> candidateData = new HashMap<>();
        candidateData.put("eventType", "SESSION_EVICTED");
        candidateData.put("attemptId", attemptId.toString());
        candidateData.put("examId", examId != null ? examId.toString() : null);
        candidateData.put("evictedSessionToken", evictedSessionToken);
        candidateData.put("activeSessionToken", activeSessionToken);
        candidateData.put("newIpAddress", newIpAddress);
        candidateData.put("message", evictionMessage);

        sendNotifyEnvelope("att_" + attemptId, "high", candidateData);

        if (examId != null) {
            Map<String, Object> teacherData = new HashMap<>();
            teacherData.put("eventType", "SESSION_EVICTED");
            teacherData.put("attemptId", attemptId.toString());
            teacherData.put("examId", examId.toString());
            teacherData.put("newIpAddress", newIpAddress);
            teacherData.put("message",
                    String.format("Thí sinh bài thi %s vừa chuyển sang làm bài trên thiết bị hoặc trình duyệt khác (IP: %s)", attemptId, newIpAddress));

            sendNotifyEnvelope("exam_monitor_" + examId, "normal", teacherData);
        }
    }

    /**
     * Constructs and posts a standard QuickNotify JSON Envelope to /api/v1/notify.
     */
    private void sendNotifyEnvelope(String targetUserId, String priority, Map<String, Object> contentData) {
        try {
            String eventId = "evt_" + UUID.randomUUID().toString().replace("-", "");
            String endpoint = quickNotifyBaseUrl + "/api/v1/notify";

            Map<String, Object> envelope = new HashMap<>();
            envelope.put("event_id", eventId);
            envelope.put("project_id", PROJECT_ID);
            envelope.put("scope", SCOPE_USER);
            envelope.put("priority", priority);
            envelope.put("channels", List.of(CHANNEL_WEBSOCKET));
            envelope.put("target", Map.of("user_id", targetUserId));
            envelope.put("content", Map.of(
                    "type", CONTENT_TYPE_RAW,
                    "data", contentData));

            HttpHeaders headers = new HttpHeaders();
            headers.setContentType(MediaType.APPLICATION_JSON);
            if (quickNotifyApiKey != null && !quickNotifyApiKey.isBlank()) {
                headers.set("X-API-Key", quickNotifyApiKey);
            }

            HttpEntity<Map<String, Object>> requestEntity = new HttpEntity<>(envelope, headers);
            restTemplate.postForEntity(endpoint, requestEntity, String.class);

            log.debug("Dispatched QuickNotify event {} to user_id: {}", eventId, targetUserId);
        } catch (Exception ex) {
            // Non-blocking fire-and-forget: failure to push WebSocket notification must never break business flow
            log.warn("Failed to dispatch QuickNotify event to target {}: {}", targetUserId, ex.getMessage());
        }
    }

    /**
     * Asynchronously dispatch a password reset email through QuickNotify's email channel
     * using the password_reset template. Retries up to 2 times (2s, 4s backoff) only on
     * transient 502/503/504 or network timeout errors; never logs resetUrl or secret tokens.
     */
    @Async("quickNotifyExecutor")
    public void dispatchPasswordResetEmail(String targetEmail, String fullName, String resetUrl, int expiresInMinutes) {
        if (targetEmail == null || targetEmail.isBlank() || resetUrl == null || resetUrl.isBlank()) {
            return;
        }

        String eventId = "evt_pwd_reset_" + UUID.randomUUID().toString().replace("-", "");
        String endpoint = quickNotifyBaseUrl + "/api/v1/notify";

        Map<String, Object> templateData = new HashMap<>();
        templateData.put("fullName", (fullName != null && !fullName.isBlank()) ? fullName.trim() : "bạn");
        templateData.put("resetUrl", resetUrl);
        templateData.put("expiresInMinutes", expiresInMinutes);
        templateData.put("appName", APP_DISPLAY_NAME);

        Map<String, Object> content = new HashMap<>();
        content.put("type", CONTENT_TYPE_TEMPLATE);
        content.put("template_id", TEMPLATE_PASSWORD_RESET);
        content.put("subject", PASSWORD_RESET_SUBJECT);
        content.put("data", templateData);

        Map<String, Object> envelope = new HashMap<>();
        envelope.put("event_id", eventId);
        envelope.put("project_id", PROJECT_ID);
        envelope.put("scope", SCOPE_USER);
        envelope.put("priority", "high");
        envelope.put("channels", List.of(CHANNEL_EMAIL));
        envelope.put("target", Map.of("email", targetEmail.trim()));
        envelope.put("content", content);

        HttpHeaders headers = new HttpHeaders();
        headers.setContentType(MediaType.APPLICATION_JSON);
        if (quickNotifyApiKey != null && !quickNotifyApiKey.isBlank()) {
            headers.set("X-API-Key", quickNotifyApiKey);
        }

        HttpEntity<Map<String, Object>> requestEntity = new HttpEntity<>(envelope, headers);

        for (int attempt = 0; attempt <= MAX_EMAIL_RETRIES; attempt++) {
            try {
                emailRestTemplate.postForEntity(endpoint, requestEntity, String.class);
                log.info("Dispatched password reset email via QuickNotify (eventId={})", eventId);
                return;
            } catch (HttpStatusCodeException ex) {
                int statusCode = ex.getStatusCode().value();
                boolean retryable = statusCode == 502 || statusCode == 503 || statusCode == 504;
                if (!retryable || attempt == MAX_EMAIL_RETRIES) {
                    log.warn("QuickNotify password reset email failed (eventId={}, status={}, attempt={})",
                            eventId, statusCode, attempt + 1);
                    return;
                }
                sleepBeforeRetry(eventId, attempt);
            } catch (ResourceAccessException ex) {
                if (attempt == MAX_EMAIL_RETRIES) {
                    log.warn("QuickNotify password reset email timed out or unreachable (eventId={}, attempt={})",
                            eventId, attempt + 1);
                    return;
                }
                sleepBeforeRetry(eventId, attempt);
            } catch (Exception ex) {
                log.warn("Unexpected error dispatching QuickNotify password reset email (eventId={}, type={})",
                        eventId, ex.getClass().getSimpleName());
                return;
            }
        }
    }

    private void sleepBeforeRetry(String eventId, int attempt) {
        long delayMs = emailRetryBaseDelayMs * (1L << attempt);
        if (delayMs <= 0) {
            return;
        }
        try {
            Thread.sleep(delayMs);
        } catch (InterruptedException ie) {
            Thread.currentThread().interrupt();
            log.warn("Retry wait interrupted for QuickNotify email (eventId={})", eventId);
        }
    }
}
