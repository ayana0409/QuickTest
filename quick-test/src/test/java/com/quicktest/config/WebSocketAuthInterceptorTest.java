package com.quicktest.config;

import com.quicktest.core.security.JwtTokenProvider;
import com.quicktest.core.security.TokenRevocationService;
import com.quicktest.core.security.UserDetailsImpl;
import com.quicktest.core.security.UserDetailsServiceImpl;
import com.quicktest.modules.assessment.entity.Exam;
import com.quicktest.modules.assessment.repository.ExamRepository;
import com.quicktest.modules.iam.entity.Role;
import com.quicktest.modules.iam.entity.User;
import com.quicktest.modules.session.repository.ExamAttemptRepository;
import com.quicktest.modules.session.service.CandidateAccessGuard;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.messaging.Message;
import org.springframework.messaging.MessageChannel;
import org.springframework.messaging.simp.stomp.StompCommand;
import org.springframework.messaging.simp.stomp.StompHeaderAccessor;
import org.springframework.messaging.support.MessageBuilder;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;

import java.util.HashMap;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class WebSocketAuthInterceptorTest {

    @Mock
    private JwtTokenProvider jwtTokenProvider;
    @Mock
    private UserDetailsServiceImpl userDetailsService;
    @Mock
    private TokenRevocationService tokenRevocationService;
    @Mock
    private ExamRepository examRepository;
    @Mock
    private ExamAttemptRepository examAttemptRepository;
    @Mock
    private CandidateAccessGuard candidateAccessGuard;
    @Mock
    private MessageChannel channel;

    private WebSocketAuthInterceptor interceptor;

    @BeforeEach
    void setUp() {
        interceptor = new WebSocketAuthInterceptor(
                jwtTokenProvider,
                userDetailsService,
                tokenRevocationService,
                examRepository,
                examAttemptRepository,
                candidateAccessGuard
        );
    }

    @Test
    @DisplayName("Anonymous client must be denied when subscribing to teacher proctoring or questions topics")
    void subscribe_Denied_ForAnonymousOnExamProctoringOrQuestions() {
        UUID examId = UUID.randomUUID();
        Message<?> msg1 = createSubscribeMessage("/topic/exams/" + examId + "/proctoring", null);
        Message<?> msg2 = createSubscribeMessage("/topic/exams/" + examId + "/questions", null);

        assertThrows(AccessDeniedException.class, () -> interceptor.preSend(msg1, channel));
        assertThrows(AccessDeniedException.class, () -> interceptor.preSend(msg2, channel));
    }

    @Test
    @DisplayName("Exam owner teacher should be allowed to subscribe to exam proctoring topic")
    void subscribe_Allowed_ForExamOwnerTeacher() {
        UUID examId = UUID.randomUUID();
        UUID teacherId = UUID.randomUUID();
        User teacher = User.builder().id(teacherId).username("t1").email("t1@test.com").role(Role.TEACHER).isActive(true).build();
        Exam exam = Exam.builder().id(examId).createdBy(teacher).build();
        when(examRepository.findById(examId)).thenReturn(Optional.of(exam));

        UserDetailsImpl principal = UserDetailsImpl.build(teacher);
        UsernamePasswordAuthenticationToken auth =
                new UsernamePasswordAuthenticationToken(principal, null, principal.getAuthorities());
        Message<?> msg = createSubscribeMessage("/topic/exams/" + examId + "/proctoring", auth);

        assertDoesNotThrow(() -> interceptor.preSend(msg, channel));
    }

    @Test
    @DisplayName("Anonymous client must be denied when sending proctoring telemetry")
    void send_Denied_ForAnonymousWithoutGuestHeader() {
        StompHeaderAccessor accessor = StompHeaderAccessor.create(StompCommand.SEND);
        accessor.setDestination("/app/proctoring/violation");
        Message<?> msg = MessageBuilder.createMessage(new byte[0], accessor.getMessageHeaders());

        assertThrows(AccessDeniedException.class, () -> interceptor.preSend(msg, channel));
    }

    @Test
    @DisplayName("STOMP CONNECT should authenticate using access token captured from handshake cookie")
    void connect_AuthenticatesFromCookieSessionAttribute() {
        UUID userId = UUID.randomUUID();
        User teacher = User.builder()
                .id(userId)
                .username("ws_cookie_teacher")
                .email("ws@test.com")
                .role(Role.TEACHER)
                .tokenVersion(0)
                .isActive(true)
                .build();
        UserDetailsImpl principal = UserDetailsImpl.build(teacher);

        when(jwtTokenProvider.validateAccessToken("cookie-ws-jwt")).thenReturn(true);
        when(jwtTokenProvider.getJtiFromToken("cookie-ws-jwt")).thenReturn("jti-ws-1");
        when(tokenRevocationService.isAccessTokenRevoked("jti-ws-1")).thenReturn(false);
        when(jwtTokenProvider.getUserIdFromToken("cookie-ws-jwt")).thenReturn(userId);
        when(jwtTokenProvider.getTokenVersionFromToken("cookie-ws-jwt")).thenReturn(0);
        when(userDetailsService.loadUserById(userId)).thenReturn(principal);

        StompHeaderAccessor accessor = StompHeaderAccessor.create(StompCommand.CONNECT);
        Map<String, Object> sessionAttrs = new HashMap<>();
        sessionAttrs.put(WebSocketCookieHandshakeInterceptor.ACCESS_TOKEN_SESSION_ATTR, "cookie-ws-jwt");
        accessor.setSessionAttributes(sessionAttrs);
        accessor.setLeaveMutable(true);

        Message<?> msg = MessageBuilder.createMessage(new byte[0], accessor.getMessageHeaders());
        interceptor.preSend(msg, channel);

        assertNotNull(accessor.getUser());
        assertEquals("ws_cookie_teacher", accessor.getUser().getName());
    }

    @Test
    @DisplayName("STOMP CONNECT should prioritize Authorization header over handshake cookie")
    void connect_PrioritizesAuthorizationHeaderOverCookieSessionAttribute() {
        UUID userId = UUID.randomUUID();
        User teacher = User.builder()
                .id(userId)
                .username("ws_header_teacher")
                .email("header@test.com")
                .role(Role.TEACHER)
                .tokenVersion(0)
                .isActive(true)
                .build();
        UserDetailsImpl principal = UserDetailsImpl.build(teacher);

        when(jwtTokenProvider.validateAccessToken("header-ws-jwt")).thenReturn(true);
        when(jwtTokenProvider.getJtiFromToken("header-ws-jwt")).thenReturn("jti-ws-2");
        when(tokenRevocationService.isAccessTokenRevoked("jti-ws-2")).thenReturn(false);
        when(jwtTokenProvider.getUserIdFromToken("header-ws-jwt")).thenReturn(userId);
        when(jwtTokenProvider.getTokenVersionFromToken("header-ws-jwt")).thenReturn(0);
        when(userDetailsService.loadUserById(userId)).thenReturn(principal);

        StompHeaderAccessor accessor = StompHeaderAccessor.create(StompCommand.CONNECT);
        accessor.setNativeHeader("Authorization", "Bearer header-ws-jwt");
        Map<String, Object> sessionAttrs = new HashMap<>();
        sessionAttrs.put(WebSocketCookieHandshakeInterceptor.ACCESS_TOKEN_SESSION_ATTR, "cookie-ws-jwt");
        accessor.setSessionAttributes(sessionAttrs);
        accessor.setLeaveMutable(true);

        Message<?> msg = MessageBuilder.createMessage(new byte[0], accessor.getMessageHeaders());
        interceptor.preSend(msg, channel);

        verify(jwtTokenProvider).validateAccessToken("header-ws-jwt");
        assertNotNull(accessor.getUser());
        assertEquals("ws_header_teacher", accessor.getUser().getName());
    }

    private Message<?> createSubscribeMessage(String destination, UsernamePasswordAuthenticationToken auth) {
        StompHeaderAccessor accessor = StompHeaderAccessor.create(StompCommand.SUBSCRIBE);
        accessor.setDestination(destination);
        if (auth != null) {
            accessor.setUser(auth);
        }
        return MessageBuilder.createMessage(new byte[0], accessor.getMessageHeaders());
    }
}
