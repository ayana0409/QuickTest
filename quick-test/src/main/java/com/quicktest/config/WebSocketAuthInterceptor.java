package com.quicktest.config;

import com.quicktest.core.security.JwtTokenProvider;
import com.quicktest.core.security.TokenRevocationService;
import com.quicktest.core.security.UserDetailsImpl;
import com.quicktest.core.security.UserDetailsServiceImpl;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.messaging.Message;
import org.springframework.messaging.MessageChannel;
import org.springframework.messaging.simp.stomp.StompCommand;
import org.springframework.messaging.simp.stomp.StompHeaderAccessor;
import org.springframework.messaging.support.ChannelInterceptor;
import org.springframework.messaging.support.MessageHeaderAccessor;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.stereotype.Component;

import java.util.UUID;

/**
 * Channel interceptor authenticating STOMP CONNECT commands using JWT Bearer tokens
 * provided in STOMP native headers or propagated from session handshake attributes.
 */
@Slf4j
@Component
@RequiredArgsConstructor
public class WebSocketAuthInterceptor implements ChannelInterceptor {

    private final JwtTokenProvider jwtTokenProvider;
    private final UserDetailsServiceImpl userDetailsService;
    private final TokenRevocationService tokenRevocationService;

    @Override
    public Message<?> preSend(Message<?> message, MessageChannel channel) {
        StompHeaderAccessor accessor = MessageHeaderAccessor.getAccessor(message, StompHeaderAccessor.class);

        if (accessor != null && StompCommand.CONNECT.equals(accessor.getCommand())) {
            String token = null;

            // 1. Check native STOMP "Authorization: Bearer <token>" header
            String authHeader = accessor.getFirstNativeHeader("Authorization");
            if (authHeader != null && authHeader.startsWith("Bearer ")) {
                token = authHeader.substring(7);
            }

            // 2. Check native "token" header
            if (token == null || token.isBlank()) {
                token = accessor.getFirstNativeHeader("token");
            }

            // 3. Fallback to token saved in session attributes during handshake
            if ((token == null || token.isBlank()) && accessor.getSessionAttributes() != null) {
                token = (String) accessor.getSessionAttributes().get("token");
            }

            // Validate access token strictly, check revocation, enabled status, and tokenVersion
            if (token != null && !token.isBlank() && jwtTokenProvider.validateAccessToken(token)) {
                try {
                    String jti = jwtTokenProvider.getJtiFromToken(token);
                    if (tokenRevocationService != null && tokenRevocationService.isAccessTokenRevoked(jti)) {
                        log.debug("Rejected revoked JWT on STOMP CONNECT jti={}", jti);
                        return message;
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
        return message;
    }
}
