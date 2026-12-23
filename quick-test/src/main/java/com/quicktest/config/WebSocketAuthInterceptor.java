package com.quicktest.config;

import com.quicktest.core.security.JwtTokenProvider;
import com.quicktest.core.security.TokenRevocationService;
import com.quicktest.core.security.UserDetailsImpl;
import com.quicktest.core.security.UserDetailsServiceImpl;
import com.quicktest.modules.assessment.entity.Exam;
import com.quicktest.modules.assessment.repository.ExamRepository;
import com.quicktest.modules.iam.entity.Role;
import com.quicktest.modules.session.entity.AttemptStatus;
import com.quicktest.modules.session.entity.ExamAttempt;
import com.quicktest.modules.session.repository.ExamAttemptRepository;
import com.quicktest.modules.session.service.CandidateAccessGuard;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.messaging.Message;
import org.springframework.messaging.MessageChannel;
import org.springframework.messaging.simp.stomp.StompCommand;
import org.springframework.messaging.simp.stomp.StompHeaderAccessor;
import org.springframework.messaging.support.ChannelInterceptor;
import org.springframework.messaging.support.MessageHeaderAccessor;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.stereotype.Component;

import java.security.Principal;
import java.util.UUID;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Channel interceptor authenticating STOMP CONNECT commands and enforcing strict
 * topic/destination authorization on STOMP SUBSCRIBE and SEND frames.
 */
@Slf4j
@Component
@RequiredArgsConstructor
public class WebSocketAuthInterceptor implements ChannelInterceptor {

    private static final Pattern EXAM_PROCTORING_OR_QUESTIONS_TOPIC =
            Pattern.compile("^/topic/exams/([0-9a-fA-F-]{36})/(proctoring|questions)$");
    private static final Pattern EXAM_LIFECYCLE_TOPIC =
            Pattern.compile("^/topic/exams/([0-9a-fA-F-]{36})/lifecycle$");
    private static final Pattern ATTEMPT_PROCTORING_TOPIC =
            Pattern.compile("^/topic/attempts/([0-9a-fA-F-]{36})/proctoring$");
    private static final Pattern TEACHER_NOTIFICATION_TOPIC =
            Pattern.compile("^/topic/teachers/([0-9a-fA-F-]{36})/notifications$");

    private final JwtTokenProvider jwtTokenProvider;
    private final UserDetailsServiceImpl userDetailsService;
    private final TokenRevocationService tokenRevocationService;
    private final ExamRepository examRepository;
    private final ExamAttemptRepository examAttemptRepository;
    private final CandidateAccessGuard candidateAccessGuard;

    @Override
    public Message<?> preSend(Message<?> message, MessageChannel channel) {
        StompHeaderAccessor accessor = MessageHeaderAccessor.getAccessor(message, StompHeaderAccessor.class);
        if (accessor == null || accessor.getCommand() == null) {
            return message;
        }

        if (StompCommand.CONNECT.equals(accessor.getCommand())) {
            handleConnect(accessor);
        } else if (StompCommand.SUBSCRIBE.equals(accessor.getCommand())) {
            authorizeSubscribe(accessor);
        } else if (StompCommand.SEND.equals(accessor.getCommand())) {
            authorizeSend(accessor);
        }

        return message;
    }

    private void handleConnect(StompHeaderAccessor accessor) {
        String token = null;

        String authHeader = accessor.getFirstNativeHeader("Authorization");
        if (authHeader != null && authHeader.startsWith("Bearer ")) {
            token = authHeader.substring(7);
        }

        if (token == null || token.isBlank()) {
            token = accessor.getFirstNativeHeader("token");
        }

        if ((token == null || token.isBlank()) && accessor.getSessionAttributes() != null) {
            Object cookieToken = accessor.getSessionAttributes()
                    .get(WebSocketCookieHandshakeInterceptor.ACCESS_TOKEN_SESSION_ATTR);
            if (cookieToken instanceof String s && !s.isBlank()) {
                token = s.trim();
            }
        }

        String guestHeader = accessor.getFirstNativeHeader("X-Guest-Identifier");
        if (guestHeader != null && !guestHeader.isBlank() && accessor.getSessionAttributes() != null) {
            accessor.getSessionAttributes().put("guestIdentifier", guestHeader.trim());
        }

        if (token != null && !token.isBlank() && jwtTokenProvider.validateAccessToken(token)) {
            try {
                String jti = jwtTokenProvider.getJtiFromToken(token);
                if (tokenRevocationService != null && tokenRevocationService.isAccessTokenRevoked(jti)) {
                    log.debug("Rejected revoked JWT on STOMP CONNECT jti={}", jti);
                    return;
                }
                UUID userId = jwtTokenProvider.getUserIdFromToken(token);
                int tokenVersion = jwtTokenProvider.getTokenVersionFromToken(token);
                UserDetailsImpl userDetails = userId != null
                        ? userDetailsService.loadUserById(userId)
                        : (UserDetailsImpl) userDetailsService.loadUserByUsername(jwtTokenProvider.getUsernameFromToken(token));

                int currentVersion = userDetails.getTokenVersion() != null ? userDetails.getTokenVersion() : 0;
                if (userDetails.isEnabled() && tokenVersion == currentVersion) {
                    UsernamePasswordAuthenticationToken authentication =
                            new UsernamePasswordAuthenticationToken(userDetails, null, userDetails.getAuthorities());
                    accessor.setUser(authentication);
                    log.debug("Established STOMP authentication for userId: {}", userDetails.getId());
                } else {
                    log.warn("Rejected STOMP CONNECT for disabled or token-version-revoked userId: {}", userId);
                }
            } catch (Exception ex) {
                log.warn("Failed to load user details for STOMP authentication: {}", ex.getMessage());
            }
        } else {
            log.debug("STOMP connection initiated without authenticated user (guest or anonymous)");
        }
    }

    private void authorizeSubscribe(StompHeaderAccessor accessor) {
        String destination = accessor.getDestination();
        if (destination == null || destination.isBlank()) {
            throw new AccessDeniedException("Missing STOMP subscription destination");
        }

        UserDetailsImpl user = extractUser(accessor.getUser());
        String guestIdentifier = resolveGuestIdentifier(accessor);

        Matcher teacherExamMatcher = EXAM_PROCTORING_OR_QUESTIONS_TOPIC.matcher(destination);
        if (teacherExamMatcher.matches()) {
            UUID examId = UUID.fromString(teacherExamMatcher.group(1));
            requireExamOwnerOrAdmin(examId, user);
            return;
        }

        Matcher lifecycleMatcher = EXAM_LIFECYCLE_TOPIC.matcher(destination);
        if (lifecycleMatcher.matches()) {
            UUID examId = UUID.fromString(lifecycleMatcher.group(1));
            if (isExamOwnerOrAdmin(examId, user) || hasActiveAttemptInExam(examId, user, guestIdentifier)) {
                return;
            }
            throw new AccessDeniedException("Not authorized to subscribe to exam lifecycle channel");
        }

        Matcher attemptMatcher = ATTEMPT_PROCTORING_TOPIC.matcher(destination);
        if (attemptMatcher.matches()) {
            UUID attemptId = UUID.fromString(attemptMatcher.group(1));
            ExamAttempt attempt = examAttemptRepository.findByIdWithExamAndUser(attemptId)
                    .orElseThrow(() -> new AccessDeniedException("Exam attempt not found"));
            candidateAccessGuard.verifyAttemptOwnership(attempt, user != null ? user.getId() : null, guestIdentifier);
            return;
        }

        Matcher teacherNotifMatcher = TEACHER_NOTIFICATION_TOPIC.matcher(destination);
        if (teacherNotifMatcher.matches()) {
            UUID teacherId = UUID.fromString(teacherNotifMatcher.group(1));
            if (user == null || (!user.getId().equals(teacherId) && user.getRole() != Role.ADMIN)) {
                throw new AccessDeniedException("Not authorized to subscribe to teacher notification channel");
            }
            return;
        }

        if (destination.startsWith("/user/")) {
            if (user == null) {
                throw new AccessDeniedException("Authentication required for user queue subscription");
            }
            return;
        }

        throw new AccessDeniedException("Subscription to destination is not permitted: " + destination);
    }

    private void authorizeSend(StompHeaderAccessor accessor) {
        String destination = accessor.getDestination();
        if (destination == null || destination.isBlank()) {
            throw new AccessDeniedException("Missing STOMP send destination");
        }
        if ("/app/proctoring/violation".equals(destination) || "/app/proctoring/heartbeat".equals(destination)) {
            UserDetailsImpl user = extractUser(accessor.getUser());
            String guestIdentifier = resolveGuestIdentifier(accessor);
            if (user == null && (guestIdentifier == null || guestIdentifier.isBlank())) {
                throw new AccessDeniedException("Candidate identity required for proctoring telemetry");
            }
            return;
        }
        throw new AccessDeniedException("Sending to STOMP destination is not permitted: " + destination);
    }

    private void requireExamOwnerOrAdmin(UUID examId, UserDetailsImpl user) {
        if (!isExamOwnerOrAdmin(examId, user)) {
            throw new AccessDeniedException("Only the exam creator or ADMIN may subscribe to this exam channel");
        }
    }

    private boolean isExamOwnerOrAdmin(UUID examId, UserDetailsImpl user) {
        if (user == null) {
            return false;
        }
        if (user.getRole() == Role.ADMIN) {
            return true;
        }
        if (user.getRole() != Role.TEACHER) {
            return false;
        }
        Exam exam = examRepository.findById(examId).orElse(null);
        return exam != null && exam.getCreatedBy() != null && exam.getCreatedBy().getId().equals(user.getId());
    }

    private boolean hasActiveAttemptInExam(UUID examId, UserDetailsImpl user, String guestIdentifier) {
        if (user != null) {
            return examAttemptRepository.findFirstByUserIdAndExamIdAndStatus(
                    user.getId(), examId, AttemptStatus.IN_PROGRESS).isPresent();
        }
        if (guestIdentifier != null && !guestIdentifier.isBlank()) {
            return examAttemptRepository.findFirstByExamIdAndGuestIdentifierAndStatus(
                    examId, guestIdentifier.trim(), AttemptStatus.IN_PROGRESS).isPresent();
        }
        return false;
    }

    private UserDetailsImpl extractUser(Principal principal) {
        if (principal instanceof UsernamePasswordAuthenticationToken auth
                && auth.getPrincipal() instanceof UserDetailsImpl userDetails) {
            return userDetails;
        }
        return null;
    }

    private String resolveGuestIdentifier(StompHeaderAccessor accessor) {
        String headerGuest = accessor.getFirstNativeHeader("X-Guest-Identifier");
        if (headerGuest != null && !headerGuest.isBlank()) {
            return headerGuest.trim();
        }
        if (accessor.getSessionAttributes() != null) {
            Object attr = accessor.getSessionAttributes().get("guestIdentifier");
            if (attr instanceof String s && !s.isBlank()) {
                return s.trim();
            }
        }
        return null;
    }
}
