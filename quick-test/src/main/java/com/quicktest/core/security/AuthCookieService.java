package com.quicktest.core.security;

import com.quicktest.modules.iam.dto.AuthResponse;
import jakarta.servlet.http.Cookie;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpHeaders;
import org.springframework.http.ResponseCookie;
import org.springframework.stereotype.Service;
import org.springframework.util.StringUtils;

import java.time.Duration;

/**
 * Service responsible for issuing, clearing, and extracting HttpOnly authentication cookies.
 */
@Service
@RequiredArgsConstructor
public class AuthCookieService {

    private static final long DEFAULT_ACCESS_MAX_AGE_MS = 86_400_000L;
    private static final long DEFAULT_REFRESH_MAX_AGE_MS = 604_800_000L;

    private final AuthCookieProperties properties;

    /**
     * Attach HttpOnly access and refresh token cookies to the HTTP response.
     */
    public void addAuthCookies(HttpServletResponse response, AuthResponse authResponse) {
        if (response == null || authResponse == null) {
            return;
        }

        if (StringUtils.hasText(authResponse.getAccessToken())) {
            long accessMaxAgeMs = resolveMaxAgeMs(authResponse.getExpiresIn(), DEFAULT_ACCESS_MAX_AGE_MS);
            ResponseCookie accessCookie = buildCookie(
                    properties.getAccessTokenName(),
                    authResponse.getAccessToken().trim(),
                    properties.getPath(),
                    Duration.ofMillis(accessMaxAgeMs)
            );
            response.addHeader(HttpHeaders.SET_COOKIE, accessCookie.toString());
        }

        if (StringUtils.hasText(authResponse.getRefreshToken())) {
            long refreshMaxAgeMs = resolveMaxAgeMs(authResponse.getRefreshExpiresIn(), DEFAULT_REFRESH_MAX_AGE_MS);
            ResponseCookie refreshCookie = buildCookie(
                    properties.getRefreshTokenName(),
                    authResponse.getRefreshToken().trim(),
                    properties.getRefreshPath(),
                    Duration.ofMillis(refreshMaxAgeMs)
            );
            response.addHeader(HttpHeaders.SET_COOKIE, refreshCookie.toString());
        }
    }

    /**
     * Expire both HttpOnly authentication cookies immediately on logout.
     */
    public void clearAuthCookies(HttpServletResponse response) {
        if (response == null) {
            return;
        }

        ResponseCookie clearAccess = buildCookie(
                properties.getAccessTokenName(),
                "",
                properties.getPath(),
                Duration.ZERO
        );
        ResponseCookie clearRefresh = buildCookie(
                properties.getRefreshTokenName(),
                "",
                properties.getRefreshPath(),
                Duration.ZERO
        );

        response.addHeader(HttpHeaders.SET_COOKIE, clearAccess.toString());
        response.addHeader(HttpHeaders.SET_COOKIE, clearRefresh.toString());
    }

    /**
     * Extract the access token from the configured HttpOnly cookie.
     */
    public String extractAccessToken(HttpServletRequest request) {
        return extractCookieValue(request, properties.getAccessTokenName());
    }

    /**
     * Extract the refresh token from the configured HttpOnly cookie.
     */
    public String extractRefreshToken(HttpServletRequest request) {
        return extractCookieValue(request, properties.getRefreshTokenName());
    }

    private ResponseCookie buildCookie(String name, String value, String path, Duration maxAge) {
        ResponseCookie.ResponseCookieBuilder builder = ResponseCookie.from(name, value)
                .httpOnly(true)
                .secure(properties.isSecure())
                .sameSite(properties.getSameSite())
                .path(StringUtils.hasText(path) ? path : "/")
                .maxAge(maxAge);

        if (StringUtils.hasText(properties.getDomain())) {
            builder.domain(properties.getDomain().trim());
        }

        return builder.build();
    }

    private long resolveMaxAgeMs(Long configuredMs, long fallbackMs) {
        return (configuredMs != null && configuredMs > 0) ? configuredMs : fallbackMs;
    }

    private String extractCookieValue(HttpServletRequest request, String cookieName) {
        if (request == null || !StringUtils.hasText(cookieName)) {
            return null;
        }

        Cookie[] cookies = request.getCookies();
        if (cookies == null) {
            return null;
        }

        for (Cookie cookie : cookies) {
            if (cookieName.equals(cookie.getName()) && StringUtils.hasText(cookie.getValue())) {
                return cookie.getValue().trim();
            }
        }
        return null;
    }
}
