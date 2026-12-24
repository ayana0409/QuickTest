package com.quicktest.config;

import com.quicktest.core.security.AuthCookieService;
import lombok.RequiredArgsConstructor;
import org.springframework.http.server.ServerHttpRequest;
import org.springframework.http.server.ServerHttpResponse;
import org.springframework.http.server.ServletServerHttpRequest;
import org.springframework.stereotype.Component;
import org.springframework.util.StringUtils;
import org.springframework.web.socket.WebSocketHandler;
import org.springframework.web.socket.server.HandshakeInterceptor;

import java.util.Map;

/**
 * Captures the HttpOnly access token cookie during the WebSocket HTTP Upgrade handshake
 * so STOMP CONNECT frames can authenticate without exposing JWTs to client-side JavaScript.
 */
@Component
@RequiredArgsConstructor
public class WebSocketCookieHandshakeInterceptor implements HandshakeInterceptor {

    public static final String ACCESS_TOKEN_SESSION_ATTR = "quickTestAccessToken";

    private final AuthCookieService authCookieService;

    @Override
    public boolean beforeHandshake(
            ServerHttpRequest request,
            ServerHttpResponse response,
            WebSocketHandler wsHandler,
            Map<String, Object> attributes) {
        if (request instanceof ServletServerHttpRequest servletRequest) {
            String token = authCookieService.extractAccessToken(servletRequest.getServletRequest());
            if (StringUtils.hasText(token)) {
                attributes.put(ACCESS_TOKEN_SESSION_ATTR, token);
            }
        }
        // Always allow handshake so anonymous/guest candidates can still connect
        return true;
    }

    @Override
    public void afterHandshake(
            ServerHttpRequest request,
            ServerHttpResponse response,
            WebSocketHandler wsHandler,
            Exception exception) {
        // No post-handshake action needed
    }
}
