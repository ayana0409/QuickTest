package com.quicktest.config;

import com.quicktest.core.security.AuthCookieProperties;
import com.quicktest.core.security.AuthCookieService;
import jakarta.servlet.http.Cookie;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.http.server.ServletServerHttpRequest;
import org.springframework.http.server.ServletServerHttpResponse;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.web.socket.WebSocketHandler;

import java.util.HashMap;
import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.mock;

/**
 * Unit tests for WebSocketCookieHandshakeInterceptor.
 */
class WebSocketCookieHandshakeInterceptorTest {

    @Test
    @DisplayName("beforeHandshake: stores quick-test-access-token cookie into WebSocket session attributes")
    void beforeHandshake_StoresCookieTokenInAttributes() {
        AuthCookieService cookieService = new AuthCookieService(new AuthCookieProperties());
        WebSocketCookieHandshakeInterceptor interceptor = new WebSocketCookieHandshakeInterceptor(cookieService);

        MockHttpServletRequest servletRequest = new MockHttpServletRequest();
        servletRequest.setCookies(new Cookie("quick-test-access-token", "ws-cookie-jwt"));
        Map<String, Object> attributes = new HashMap<>();

        boolean allowed = interceptor.beforeHandshake(
                new ServletServerHttpRequest(servletRequest),
                new ServletServerHttpResponse(new MockHttpServletResponse()),
                mock(WebSocketHandler.class),
                attributes
        );

        assertThat(allowed).isTrue();
        assertThat(attributes)
                .containsEntry(WebSocketCookieHandshakeInterceptor.ACCESS_TOKEN_SESSION_ATTR, "ws-cookie-jwt");
    }

    @Test
    @DisplayName("beforeHandshake: allows guest handshake without cookie")
    void beforeHandshake_AllowsGuestWithoutCookie() {
        AuthCookieService cookieService = new AuthCookieService(new AuthCookieProperties());
        WebSocketCookieHandshakeInterceptor interceptor = new WebSocketCookieHandshakeInterceptor(cookieService);

        MockHttpServletRequest servletRequest = new MockHttpServletRequest();
        Map<String, Object> attributes = new HashMap<>();

        boolean allowed = interceptor.beforeHandshake(
                new ServletServerHttpRequest(servletRequest),
                new ServletServerHttpResponse(new MockHttpServletResponse()),
                mock(WebSocketHandler.class),
                attributes
        );

        assertThat(allowed).isTrue();
        assertThat(attributes).doesNotContainKey(WebSocketCookieHandshakeInterceptor.ACCESS_TOKEN_SESSION_ATTR);
    }
}
