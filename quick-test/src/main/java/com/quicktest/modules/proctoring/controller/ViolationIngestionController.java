package com.quicktest.modules.proctoring.controller;

import com.cloudinary.Cloudinary;
import com.quicktest.config.CloudinaryProperties;
import com.quicktest.core.common.ApiResponse;
import com.quicktest.core.exception.ResourceNotFoundException;
import com.quicktest.core.security.UserDetailsImpl;
import com.quicktest.modules.proctoring.dto.ViolationAlertMessage;
import com.quicktest.modules.proctoring.dto.ViolationReportMessage;
import com.quicktest.modules.proctoring.service.ProctoringService;
import com.quicktest.modules.proctoring.service.RedisProctoringService;
import com.quicktest.modules.session.entity.AttemptStatus;
import com.quicktest.modules.session.entity.ExamAttempt;
import com.quicktest.modules.session.repository.ExamAttemptRepository;
import com.quicktest.modules.session.service.CandidateAccessGuard;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.Map;
import java.util.UUID;

/**
 * Dedicated high-throughput REST controller for candidate violation telemetry
 * ingestion.
 * Performs zero database writes by buffering telemetry in Redis with
 * sub-millisecond response times.
 */
@Slf4j
@RestController
@RequestMapping("/api/session")
@RequiredArgsConstructor
public class ViolationIngestionController {

    private final ExamAttemptRepository examAttemptRepository;
    private final ProctoringService proctoringService;
    private final RedisProctoringService redisProctoringService;
    private final Cloudinary cloudinary;
    private final CloudinaryProperties cloudinaryProperties;
    private final CandidateAccessGuard candidateAccessGuard;

    /**
     * Generates a signed upload signature for direct evidence upload from candidate
     * client to Cloudinary.
     * Prevents exposing Cloudinary apiSecret to client.
     */
    @GetMapping("/{attemptId}/proctoring/upload-signature")
    public ResponseEntity<ApiResponse<Map<String, Object>>> getUploadSignature(
            @PathVariable("attemptId") UUID attemptId,
            @AuthenticationPrincipal UserDetailsImpl currentUser,
            @RequestParam(value = "guestIdentifier", required = false) String guestIdentifier,
            @RequestHeader(value = "X-Guest-Identifier", required = false) String guestHeader,
            @RequestHeader(value = "X-Exam-Session-Token", required = false) String sessionToken) {

        if (!redisProctoringService.validateActiveSessionToken(attemptId, sessionToken)) {
            return ResponseEntity.status(409)
                    .body(ApiResponse.error(409,
                            "SESSION_EVICTED: Phiên làm bài đã được chuyển sang thiết bị hoặc trình duyệt khác."));
        }

        ExamAttempt attempt = examAttemptRepository.findByIdWithExamAndUser(attemptId)
                .orElseThrow(() -> new ResourceNotFoundException("ExamAttempt", "id", attemptId));

        verifyCandidateOwnership(attempt, currentUser, resolveGuestIdentifier(guestIdentifier, guestHeader));

        if (attempt.getStatus() != AttemptStatus.IN_PROGRESS) {
            return ResponseEntity.badRequest()
                    .body(ApiResponse.error(400, "Phiên thi không còn ở trạng thái đang làm bài."));
        }

        long timestamp = System.currentTimeMillis() / 1000L;
        String folder = "quick-test/proctoring/" + attemptId;

        Map<String, Object> paramsToSign = new java.util.TreeMap<>();
        paramsToSign.put("folder", folder);
        paramsToSign.put("timestamp", timestamp);

        String signature = cloudinary.apiSignRequest(paramsToSign, cloudinaryProperties.getApiSecret());

        Map<String, Object> signatureData = Map.of(
                "signature", signature,
                "timestamp", timestamp,
                "apiKey", cloudinaryProperties.getApiKey() != null ? cloudinaryProperties.getApiKey() : "",
                "cloudName", cloudinaryProperties.getCloudName() != null ? cloudinaryProperties.getCloudName() : "",
                "folder", folder);

        return ResponseEntity.ok(ApiResponse.success(signatureData, "Upload signature generated successfully"));
    }

    /**
     * Ingest candidate telemetry violation event (e.g. TAB_SWITCH, EXIT_FULLSCREEN,
     * DEVTOOLS_OPEN).
     * Buffers directly to Redis and dispatches non-blocking notifications to
     * QuickNotify.
     *
     * @param attemptId   The target exam attempt identifier
     * @param report      Violation details payload
     * @param currentUser Authenticated user principal (null for guest candidates)
     * @return Generated alert message with current infraction counts and
     *         disqualification status
     */
    @PostMapping("/{attemptId}/proctoring/violation")
    public ResponseEntity<ApiResponse<ViolationAlertMessage>> recordViolation(
            @PathVariable("attemptId") UUID attemptId,
            @Valid @RequestBody ViolationReportMessage report,
            @AuthenticationPrincipal UserDetailsImpl currentUser,
            @RequestParam(value = "guestIdentifier", required = false) String guestIdentifier,
            @RequestHeader(value = "X-Guest-Identifier", required = false) String guestHeader,
            @RequestHeader(value = "X-Exam-Session-Token", required = false) String sessionToken) {

        log.debug("Received HTTP violation telemetry for attemptId: {}, type: {}",
                attemptId, report.getViolationType());

        if (!redisProctoringService.validateActiveSessionToken(attemptId, sessionToken)) {
            return ResponseEntity.status(409)
                    .body(ApiResponse.error(409,
                            "SESSION_EVICTED: Phiên làm bài đã được chuyển sang thiết bị hoặc trình duyệt khác."));
        }

        UUID currentUserId = currentUser != null ? currentUser.getId() : null;
        String resolvedGuestId = resolveGuestIdentifier(guestIdentifier, guestHeader);
        report.setAttemptId(attemptId);
        ViolationAlertMessage alert = proctoringService.recordViolation(attemptId, report, currentUserId,
                resolvedGuestId);

        return ResponseEntity.ok(ApiResponse.success(alert, alert.getMessage()));
    }

    private void verifyCandidateOwnership(ExamAttempt attempt, UserDetailsImpl currentUser, String guestIdentifier) {
        UUID currentUserId = currentUser != null ? currentUser.getId() : null;
        if (candidateAccessGuard != null) {
            candidateAccessGuard.verifyAttemptOwnership(attempt, currentUserId, guestIdentifier);
            return;
        }
        if (attempt.getUser() != null) {
            if (currentUserId == null || !attempt.getUser().getId().equals(currentUserId)) {
                throw new AccessDeniedException("You are not authorized to access this attempt");
            }
        } else if (guestIdentifier == null || guestIdentifier.isBlank()
                || attempt.getGuestIdentifier() == null
                || !guestIdentifier.trim().equalsIgnoreCase(attempt.getGuestIdentifier().trim())) {
            throw new AccessDeniedException("Guest identifier does not match this attempt");
        }
    }

    private String resolveGuestIdentifier(String guestIdentifier, String guestHeader) {
        if (guestIdentifier != null && !guestIdentifier.isBlank()) {
            return guestIdentifier.trim();
        }
        if (guestHeader != null && !guestHeader.isBlank()) {
            return guestHeader.trim();
        }
        return null;
    }
}
