package com.quicktest.core.security;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.quicktest.core.common.ApiResponse;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.lang.NonNull;
import org.springframework.stereotype.Component;
import org.springframework.util.StringUtils;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.net.URI;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import java.util.regex.Pattern;

/**
 * Defense-in-depth CSRF protection for HttpOnly cookie authentication.
 * Validates Sec-Fetch-Site, Origin, and Referer on state-changing requests
 * that carry QuickTest authentication cookies.
 */
@Slf4j
@Component
public class OriginValidationFilter extends OncePerRequestFilter {

    private static final Set<String> SAFE_METHODS = Set.of("GET", "HEAD", "OPTIONS", "TRACE");

    private final AuthCookieService authCookieService;
    private final ObjectMapper objectMapper;
    private final boolean enabled;
    private final List<String> exactOrigins;
    private final List<Pattern> wildcardOriginPatterns;

    public OriginValidationFilter(
            AuthCookieService authCookieService,
            ObjectMapper objectMapper,
            @Value("${app.security.csrf.origin-check-enabled:true}") boolean enabled,
            @Value("${app.cors.allowed-origins:http://localhost:3000,http://localhost:5173,http://localhost:4173,http://127.0.0.1:3000,http://127.0.0.1:5173}") List<String> allowedOrigins,
            @Value("${app.cors.allowed-origin-patterns:}") List<String> allowedOriginPatterns
    ) {
        this.authCookieService = authCookieService;
        this.objectMapper = objectMapper;
        this.enabled = enabled;
        this.exactOrigins = new ArrayList<>();
        this.wildcardOriginPatterns = new ArrayList<>();

        registerOrigins(allowedOrigins);
        registerPatterns(allowedOriginPatterns);
    }

    @Override
    protected void doFilterInternal(
            @NonNull HttpServletRequest request,
            @NonNull HttpServletResponse response,
            @NonNull FilterChain filterChain
    ) throws ServletException, IOException {
        if (!enabled || isSafeMethod(request.getMethod())) {
            filterChain.doFilter(request, response);
            return;
        }

        // Only enforce origin validation when browser auth cookies are present
        boolean hasAuthCookie = authCookieService.extractAccessToken(request) != null
                || authCookieService.extractRefreshToken(request) != null;
        if (!hasAuthCookie) {
            filterChain.doFilter(request, response);
            return;
        }

        String secFetchSite = request.getHeader("Sec-Fetch-Site");
        if (StringUtils.hasText(secFetchSite) && "cross-site".equalsIgnoreCase(secFetchSite.trim())) {
            rejectForbidden(response, "Sec-Fetch-Site is cross-site");
            return;
        }

        String originHeader = request.getHeader("Origin");
        if (StringUtils.hasText(originHeader)) {
            if ("null".equalsIgnoreCase(originHeader.trim())) {
                rejectForbidden(response, "Origin header is null");
                return;
            }
            String normalizedOrigin = normalizeOrigin(originHeader);
            if (normalizedOrigin == null || !isAllowedOrigin(normalizedOrigin, request)) {
                rejectForbidden(response, "Origin not allowed");
                return;
            }
            filterChain.doFilter(request, response);
            return;
        }

        String refererHeader = request.getHeader("Referer");
        if (StringUtils.hasText(refererHeader)) {
            String refererOrigin = extractOriginFromUri(refererHeader);
            if (refererOrigin == null || !isAllowedOrigin(refererOrigin, request)) {
                rejectForbidden(response, "Referer origin not allowed");
                return;
            }
            filterChain.doFilter(request, response);
            return;
        }

        // Allow same-origin/same-site fetch metadata or explicit Bearer API clients without Origin/Referer
        if (StringUtils.hasText(secFetchSite)
                && ("same-origin".equalsIgnoreCase(secFetchSite.trim())
                || "same-site".equalsIgnoreCase(secFetchSite.trim()))) {
            filterChain.doFilter(request, response);
            return;
        }

        String authHeader = request.getHeader("Authorization");
        if (StringUtils.hasText(authHeader) && authHeader.startsWith("Bearer ")) {
            filterChain.doFilter(request, response);
            return;
        }

        rejectForbidden(response, "Missing Origin and Referer headers on cookie-authenticated request");
    }

    private boolean isSafeMethod(String method) {
        return method != null && SAFE_METHODS.contains(method.toUpperCase(Locale.ROOT));
    }

    private void registerOrigins(List<String> origins) {
        if (origins == null) {
            return;
        }
        for (String origin : origins) {
            if (!StringUtils.hasText(origin)) {
                continue;
            }
            String trimmed = origin.trim();
            if (trimmed.contains("*")) {
                wildcardOriginPatterns.add(compileWildcardPattern(trimmed));
            } else {
                String normalized = normalizeOrigin(trimmed);
                if (normalized != null) {
                    exactOrigins.add(normalized);
                }
            }
        }
    }

    private void registerPatterns(List<String> patterns) {
        if (patterns == null) {
            return;
        }
        for (String pattern : patterns) {
            if (StringUtils.hasText(pattern)) {
                wildcardOriginPatterns.add(compileWildcardPattern(pattern.trim()));
            }
        }
    }

    private Pattern compileWildcardPattern(String wildcardPattern) {
        StringBuilder regex = new StringBuilder("^");
        String[] parts = wildcardPattern.split("\\*", -1);
        for (int i = 0; i < parts.length; i++) {
            regex.append(Pattern.quote(parts[i]));
            if (i < parts.length - 1) {
                regex.append(".*");
            }
        }
        regex.append("$");
        return Pattern.compile(regex.toString(), Pattern.CASE_INSENSITIVE);
    }

    private boolean isAllowedOrigin(String candidateOrigin, HttpServletRequest request) {
        for (String allowed : exactOrigins) {
            if (allowed.equalsIgnoreCase(candidateOrigin)) {
                return true;
            }
        }
        for (Pattern pattern : wildcardOriginPatterns) {
            if (pattern.matcher(candidateOrigin).matches()) {
                return true;
            }
        }
        String serverOrigin = buildServerOrigin(request);
        return serverOrigin != null && serverOrigin.equalsIgnoreCase(candidateOrigin);
    }

    private String normalizeOrigin(String rawOrigin) {
        return extractOriginFromUri(rawOrigin);
    }

    private String extractOriginFromUri(String rawUri) {
        if (!StringUtils.hasText(rawUri)) {
            return null;
        }
        try {
            URI uri = URI.create(rawUri.trim());
            String scheme = uri.getScheme();
            String host = uri.getHost();
            if (!StringUtils.hasText(scheme) || !StringUtils.hasText(host)) {
                return null;
            }
            int port = uri.getPort();
            String lowerScheme = scheme.toLowerCase(Locale.ROOT);
            String lowerHost = host.toLowerCase(Locale.ROOT);
            if (port == -1
                    || ("http".equals(lowerScheme) && port == 80)
                    || ("https".equals(lowerScheme) && port == 443)) {
                return lowerScheme + "://" + lowerHost;
            }
            return lowerScheme + "://" + lowerHost + ":" + port;
        } catch (IllegalArgumentException ex) {
            return null;
        }
    }

    private String buildServerOrigin(HttpServletRequest request) {
        String scheme = request.getScheme();
        String host = request.getServerName();
        if (!StringUtils.hasText(scheme) || !StringUtils.hasText(host)) {
            return null;
        }
        String lowerScheme = scheme.toLowerCase(Locale.ROOT);
        String lowerHost = host.toLowerCase(Locale.ROOT);
        int port = request.getServerPort();
        if (port <= 0
                || ("http".equals(lowerScheme) && port == 80)
                || ("https".equals(lowerScheme) && port == 443)) {
            return lowerScheme + "://" + lowerHost;
        }
        return lowerScheme + "://" + lowerHost + ":" + port;
    }

    private void rejectForbidden(HttpServletResponse response, String reason) throws IOException {
        log.warn("Blocked potential CSRF request: {}", reason);
        response.setStatus(HttpStatus.FORBIDDEN.value());
        response.setContentType(MediaType.APPLICATION_JSON_VALUE);
        response.setCharacterEncoding(StandardCharsets.UTF_8.name());
        ApiResponse<Void> body = ApiResponse.error(HttpStatus.FORBIDDEN.value(), "Cross-site request blocked");
        objectMapper.writeValue(response.getWriter(), body);
    }
}
