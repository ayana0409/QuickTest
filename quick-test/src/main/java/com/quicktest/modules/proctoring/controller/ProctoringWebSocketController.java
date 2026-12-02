package com.quicktest.modules.proctoring.controller;

import com.quicktest.core.security.UserDetailsImpl;
import com.quicktest.modules.proctoring.dto.HeartbeatMessage;
import com.quicktest.modules.proctoring.dto.ViolationAlertMessage;
import com.quicktest.modules.proctoring.dto.ViolationReportMessage;
import com.quicktest.modules.proctoring.service.ProctoringService;
import com.quicktest.modules.session.entity.ExamAttempt;
import com.quicktest.modules.session.repository.ExamAttemptRepository;
import com.quicktest.modules.session.service.CandidateAccessGuard;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.messaging.handler.annotation.Header;
import org.springframework.messaging.handler.annotation.MessageMapping;
import org.springframework.messaging.handler.annotation.Payload;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.stereotype.Controller;

import java.security.Principal;
import java.util.UUID;

/**
 * WebSocket STOMP controller receiving candidate telemetry violations and periodic heartbeats.
 */
@Slf4j
@Controller
@RequiredArgsConstructor
public class ProctoringWebSocketController {

    private final ProctoringService proctoringService;
    private final ExamAttemptRepository examAttemptRepository;
    private final CandidateAccessGuard candidateAccessGuard;

    /**
     * Handle incoming violation report sent from candidate client.
     * Destination: /app/proctoring/violation
     */
    @MessageMapping("/proctoring/violation")
    public ViolationAlertMessage handleViolationReport(
            @Payload ViolationReportMessage message,
            @Header(value = "X-Guest-Identifier", required = false) String guestIdentifier,
            Principal principal) {

        UUID userId = extractUserId(principal);
        log.debug("Received STOMP violation report for attempt: {}, type: {}, userId: {}",
                message.getAttemptId(), message.getViolationType(), userId);

        return proctoringService.recordViolation(message.getAttemptId(), message, userId, guestIdentifier);
    }

    /**
     * Handle client heartbeat ping.
     * Destination: /app/proctoring/heartbeat
     */
    @MessageMapping("/proctoring/heartbeat")
    public void handleHeartbeat(
            @Payload HeartbeatMessage message,
            @Header(value = "X-Guest-Identifier", required = false) String guestIdentifier,
            Principal principal) {
        if (message == null || message.getAttemptId() == null) {
            return;
        }
        UUID userId = extractUserId(principal);
        ExamAttempt attempt = examAttemptRepository.findByIdWithExamAndUser(message.getAttemptId()).orElse(null);
        if (attempt == null) {
            return;
        }
        candidateAccessGuard.verifyAttemptOwnership(attempt, userId, guestIdentifier);
        proctoringService.recordHeartbeat(message.getAttemptId());
    }

    private UUID extractUserId(Principal principal) {
        if (principal instanceof UsernamePasswordAuthenticationToken auth) {
            if (auth.getPrincipal() instanceof UserDetailsImpl userDetails) {
                return userDetails.getId();
            }
        }
        return null;
    }
}
