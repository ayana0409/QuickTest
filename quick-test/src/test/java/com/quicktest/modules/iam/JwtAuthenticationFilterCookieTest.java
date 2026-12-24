package com.quicktest.modules.iam;

import com.quicktest.core.security.AuthCookieProperties;
import com.quicktest.core.security.AuthCookieService;
import com.quicktest.core.security.JwtAuthenticationFilter;
import com.quicktest.core.security.JwtTokenProvider;
import com.quicktest.core.security.TokenRevocationService;
import com.quicktest.core.security.UserDetailsImpl;
import com.quicktest.core.security.UserDetailsServiceImpl;
import com.quicktest.core.security.sso.QuickBiteTokenValidator;
import com.quicktest.modules.iam.entity.Role;
import com.quicktest.modules.iam.service.SsoUserProvisioningService;
import jakarta.servlet.FilterChain;
import jakarta.servlet.http.Cookie;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.security.core.context.SecurityContextHolder;

import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/**
 * Unit tests verifying JwtAuthenticationFilter dual-read support (Bearer header + HttpOnly cookie).
 */
@ExtendWith(MockitoExtension.class)
class JwtAuthenticationFilterCookieTest {

    @Mock
    private JwtTokenProvider jwtTokenProvider;
    @Mock
    private UserDetailsServiceImpl userDetailsService;
    @Mock
    private TokenRevocationService tokenRevocationService;
    @Mock
    private QuickBiteTokenValidator quickBiteTokenValidator;
    @Mock
    private SsoUserProvisioningService ssoUserProvisioningService;
    @Mock
    private FilterChain filterChain;

    private JwtAuthenticationFilter filter;
    private UUID userId;
    private UserDetailsImpl userDetails;

    @BeforeEach
    void setUp() {
        AuthCookieService authCookieService = new AuthCookieService(new AuthCookieProperties());
        filter = new JwtAuthenticationFilter(
                jwtTokenProvider,
                userDetailsService,
                tokenRevocationService,
                authCookieService,
                quickBiteTokenValidator,
                ssoUserProvisioningService
        );

        userId = UUID.randomUUID();
        userDetails = UserDetailsImpl.builder()
                .id(userId)
                .username("cookie_user")
                .email("cookie@example.com")
                .role(Role.TEACHER)
                .tokenVersion(0)
                .isActive(true)
                .build();
    }

    @AfterEach
    void tearDown() {
        SecurityContextHolder.clearContext();
    }

    @Test
    @DisplayName("doFilter: authenticates request when only quick-test-access-token cookie is present")
    void doFilter_AuthenticatesFromCookie() throws Exception {
        MockHttpServletRequest request = new MockHttpServletRequest();
        request.setCookies(new Cookie("quick-test-access-token", "cookie-jwt"));
        MockHttpServletResponse response = new MockHttpServletResponse();

        when(jwtTokenProvider.validateAccessToken("cookie-jwt")).thenReturn(true);
        when(jwtTokenProvider.getJtiFromToken("cookie-jwt")).thenReturn("jti-1");
        when(tokenRevocationService.isAccessTokenRevoked("jti-1")).thenReturn(false);
        when(jwtTokenProvider.getUserIdFromToken("cookie-jwt")).thenReturn(userId);
        when(jwtTokenProvider.getTokenVersionFromToken("cookie-jwt")).thenReturn(0);
        when(userDetailsService.loadUserById(userId)).thenReturn(userDetails);

        filter.doFilter(request, response, filterChain);

        assertThat(SecurityContextHolder.getContext().getAuthentication()).isNotNull();
        assertThat(SecurityContextHolder.getContext().getAuthentication().getName()).isEqualTo("cookie_user");
        verify(filterChain).doFilter(request, response);
    }

    @Test
    @DisplayName("doFilter: prioritizes Authorization Bearer header over cookie when both are provided")
    void doFilter_PrioritizesAuthorizationHeaderOverCookie() throws Exception {
        MockHttpServletRequest request = new MockHttpServletRequest();
        request.addHeader("Authorization", "Bearer header-jwt");
        request.setCookies(new Cookie("quick-test-access-token", "cookie-jwt"));
        MockHttpServletResponse response = new MockHttpServletResponse();

        when(jwtTokenProvider.validateAccessToken("header-jwt")).thenReturn(true);
        when(jwtTokenProvider.getJtiFromToken("header-jwt")).thenReturn("jti-header");
        when(tokenRevocationService.isAccessTokenRevoked("jti-header")).thenReturn(false);
        when(jwtTokenProvider.getUserIdFromToken("header-jwt")).thenReturn(userId);
        when(jwtTokenProvider.getTokenVersionFromToken("header-jwt")).thenReturn(0);
        when(userDetailsService.loadUserById(userId)).thenReturn(userDetails);

        filter.doFilter(request, response, filterChain);

        assertThat(SecurityContextHolder.getContext().getAuthentication()).isNotNull();
        verify(jwtTokenProvider).validateAccessToken("header-jwt");
        verify(filterChain).doFilter(request, response);
    }
}
