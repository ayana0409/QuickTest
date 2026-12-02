package com.quicktest.modules.proctoring.controller;

import com.quicktest.core.common.ApiResponse;
import com.quicktest.core.exception.AppException;
import com.quicktest.core.exception.ResourceNotFoundException;
import com.quicktest.core.security.UserDetailsImpl;
import com.quicktest.modules.proctoring.dto.HeartbeatMessage;
import com.quicktest.modules.proctoring.dto.ViolationAlertMessage;
import com.quicktest.modules.proctoring.dto.ViolationReportMessage;
import com.quicktest.modules.proctoring.service.ProctoringService;
import com.quicktest.modules.proctoring.service.RedisProctoringService;
import com.quicktest.modules.session.entity.ExamAttempt;
import com.quicktest.modules.session.repository.ExamAttemptRepository;
import com.quicktest.modules.session.service.CandidateAccessGuard;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.UUID;

/**
 * REST controller providing candidate proctoring endpoints for telemetry reporting
 * and heartbeat tracking (serving as HTTP beacon fallback for WebSocket).
 */
@Slf4j
@RestController
@RequestMapping("/api/session/proctoring")
@RequiredArgsConstructor
public class CandidateProctoringController {

    private final ProctoringService proctoringService;
    private final RedisProctoringService redisProctoringService;
    private final ExamAttemptRepository examAttemptRepository;
    private final CandidateAccessGuard candidateAccessGuard;

    /**
     * Submit a proctoring telemetry violation event.
     */
    @PostMapping("/violations")
    public ResponseEntity<ApiResponse<ViolationAlertMessage>> reportViolation(
            @Valid @RequestBody ViolationReportMessage request,
            @AuthenticationPrincipal UserDetailsImpl currentUser,
            @RequestParam(value = "guestIdentifier", required = false) String guestIdentifier,
            @RequestHeader(value = "X-Guest-Identifier", required = false) String guestHeader,
            @RequestHeader(value = "X-Exam-Session-Token", required = false) String sessionToken) {

        if (redisProctoringService != null
                && !redisProctoringService.validateActiveSessionToken(request.getAttemptId(), sessionToken)) {
            throw new AppException(
                    "SESSION_EVICTED: Phiên làm bài đã được chuyển sang thiết bị hoặc trình duyệt khác.",
                    HttpStatus.CONFLICT
            );
        }

        UUID userId = (currentUser != null) ? currentUser.getId() : null;
        String resolvedGuestId = resolveGuestIdentifier(guestIdentifier, guestHeader);
        ViolationAlertMessage alert = proctoringService.recordViolation(
                request.getAttemptId(), request, userId, resolvedGuestId);

        return ResponseEntity.ok(ApiResponse.success(alert, alert.getMessage()));
    }

    /**
     * Submit candidate heartbeat every 15s to keep session status active (60s TTL in Redis)
     * and verify that the active session lock has not been evicted by another browser/device.
     */
    @PostMapping("/heartbeat")
    public ResponseEntity<ApiResponse<String>> recordHeartbeat(
            @Valid @RequestBody HeartbeatMessage request,
            @AuthenticationPrincipal UserDetailsImpl currentUser,
            @RequestParam(value = "guestIdentifier", required = false) String guestIdentifier,
            @RequestHeader(value = "X-Guest-Identifier", required = false) String guestHeader,
            @RequestHeader(value = "X-Exam-Session-Token", required = false) String sessionToken) {

        if (redisProctoringService != null
                && !redisProctoringService.validateActiveSessionToken(request.getAttemptId(), sessionToken)) {
            throw new AppException(
                    "SESSION_EVICTED: Phiên làm bài đã được chuyển sang thiết bị hoặc trình duyệt khác.",
                    HttpStatus.CONFLICT
            );
        }

        ExamAttempt attempt = examAttemptRepository.findByIdWithExamAndUser(request.getAttemptId())
                .orElseThrow(() -> new ResourceNotFoundException("ExamAttempt", "id", request.getAttemptId()));
        candidateAccessGuard.verifyAttemptOwnership(
                attempt,
                currentUser != null ? currentUser.getId() : null,
                resolveGuestIdentifier(guestIdentifier, guestHeader));

        proctoringService.recordHeartbeat(request.getAttemptId());
        return ResponseEntity.ok(ApiResponse.success("Heartbeat recorded", "Heartbeat received"));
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
