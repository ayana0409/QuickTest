package com.quicktest.core.security;

import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.lang.NonNull;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.core.userdetails.UserDetails;
import org.springframework.security.web.authentication.WebAuthenticationDetailsSource;
import org.springframework.stereotype.Component;
import org.springframework.util.StringUtils;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;

/**
 * Filter that intercepts incoming HTTP requests, extracts JWT Bearer token,
 * validates it, and sets the authenticated user in the SecurityContext.
 */
@Slf4j
@Component
@RequiredArgsConstructor
public class JwtAuthenticationFilter extends OncePerRequestFilter {

    private final JwtTokenProvider jwtTokenProvider;
    private final UserDetailsServiceImpl userDetailsService;
    private final TokenRevocationService tokenRevocationService;
    private final AuthCookieService authCookieService;
    private final com.quicktest.core.security.sso.QuickBiteTokenValidator quickBiteTokenValidator;
    private final com.quicktest.modules.iam.service.SsoUserProvisioningService ssoUserProvisioningService;

    @Override
    protected void doFilterInternal(@NonNull HttpServletRequest request,
                                    @NonNull HttpServletResponse response,
                                    @NonNull FilterChain filterChain) throws ServletException, IOException {
        try {
            String jwt = parseJwt(request);
            if (jwt != null) {
                // 1. Try local QuickTest HMAC access token validation (rejects refresh tokens)
                if (jwtTokenProvider.validateAccessToken(jwt)) {
                    String jti = jwtTokenProvider.getJtiFromToken(jwt);
                    if (tokenRevocationService == null || !tokenRevocationService.isAccessTokenRevoked(jti)) {
                        java.util.UUID userId = jwtTokenProvider.getUserIdFromToken(jwt);
                        int tokenVersion = jwtTokenProvider.getTokenVersionFromToken(jwt);
                        UserDetailsImpl userDetails = userId != null
                                ? userDetailsService.loadUserById(userId)
                                : (UserDetailsImpl) userDetailsService.loadUserByUsername(jwtTokenProvider.getUsernameFromToken(jwt));

                        int currentVersion = userDetails.getTokenVersion() != null ? userDetails.getTokenVersion() : 0;
                        if (userDetails.isEnabled() && tokenVersion == currentVersion) {
                            UsernamePasswordAuthenticationToken authentication =
                                    new UsernamePasswordAuthenticationToken(
                                            userDetails,
                                            null,
                                            userDetails.getAuthorities()
                                    );
                            authentication.setDetails(new WebAuthenticationDetailsSource().buildDetails(request));
                            SecurityContextHolder.getContext().setAuthentication(authentication);
                        } else {
                            log.debug("Rejected JWT for disabled or token-version-revoked userId={}", userId);
                        }
                    } else {
                        log.debug("Rejected blacklisted access token jti={}", jti);
                    }
                }
                // 2. Fallback to QuickBite Identity OpenIddict JWT validation (JWKS only, no UserInfo outbound call)
                else if (quickBiteTokenValidator.isSsoEnabled() && quickBiteTokenValidator.isQuickBiteToken(jwt)) {
                    com.quicktest.core.security.sso.QuickBiteUserClaims claims =
                            quickBiteTokenValidator.validateJwtOnly(jwt);

                    com.quicktest.modules.iam.entity.User user = ssoUserProvisioningService.resolveOrProvisionSsoUser(claims);

                    if (Boolean.TRUE.equals(user.getIsActive())) {
                        UserDetails userDetails = UserDetailsImpl.build(user);
                        UsernamePasswordAuthenticationToken authentication =
                                new UsernamePasswordAuthenticationToken(
                                        userDetails,
                                        null,
                                        userDetails.getAuthorities()
                                );
                        authentication.setDetails(new WebAuthenticationDetailsSource().buildDetails(request));
                        SecurityContextHolder.getContext().setAuthentication(authentication);
                    }
                }
            }
        } catch (Exception ex) {
            log.error("Cannot set user authentication in security context: {}", ex.getMessage());
        }

        filterChain.doFilter(request, response);
    }

    /**
     * Extract JWT token from Authorization Bearer header first, falling back to HttpOnly cookie.
     */
    private String parseJwt(HttpServletRequest request) {
        String headerAuth = request.getHeader("Authorization");

        if (StringUtils.hasText(headerAuth) && headerAuth.startsWith("Bearer ")) {
            return headerAuth.substring(7);
        }

        return authCookieService.extractAccessToken(request);
    }
}
