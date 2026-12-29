package com.quicktest.modules.iam;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.datatype.jsr310.JavaTimeModule;
import com.quicktest.core.security.AuthCookieProperties;
import com.quicktest.core.security.AuthCookieService;
import com.quicktest.core.security.OriginValidationFilter;
import jakarta.servlet.FilterChain;
import jakarta.servlet.http.Cookie;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;

import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.never;
import static org.mockito.Mockito.verify;

/**
 * Unit tests for OriginValidationFilter verifying defense-in-depth CSRF protection.
 */
@ExtendWith(MockitoExtension.class)
class OriginValidationFilterTest {

    @Mock
    private FilterChain filterChain;

    private AuthCookieService authCookieService;
    private ObjectMapper objectMapper;
    private OriginValidationFilter filter;

    @BeforeEach
    void setUp() {
        authCookieService = new AuthCookieService(new AuthCookieProperties());
        objectMapper = new ObjectMapper();
        objectMapper.registerModule(new JavaTimeModule());
        filter = new OriginValidationFilter(
                authCookieService,
                objectMapper,
                true,
                List.of("http://localhost:3000", "https://quicktest.example.com"),
                List.of("https://*.trusted.example.com")
        );
    }

    @Test
    @DisplayName("Safe GET request with auth cookie should bypass origin validation")
    void safeMethod_BypassesOriginCheck() throws Exception {
        MockHttpServletRequest request = new MockHttpServletRequest("GET", "/api/auth/me");
        request.setCookies(new Cookie("quick-test-access-token", "jwt-token"));
        request.addHeader("Origin", "https://evil.example.com");
        MockHttpServletResponse response = new MockHttpServletResponse();

        filter.doFilter(request, response, filterChain);

        verify(filterChain).doFilter(request, response);
    }

    @Test
    @DisplayName("Mutating POST without auth cookies (e.g. Bearer API or guest) should bypass origin validation")
    void mutatingWithoutCookies_BypassesOriginCheck() throws Exception {
        MockHttpServletRequest request = new MockHttpServletRequest("POST", "/api/session/start");
        request.addHeader("Origin", "https://other.example.com");
        MockHttpServletResponse response = new MockHttpServletResponse();

        filter.doFilter(request, response, filterChain);

        verify(filterChain).doFilter(request, response);
    }

    @Test
    @DisplayName("Mutating POST with auth cookie and allowed Origin should pass")
    void mutatingWithAllowedOrigin_Passes() throws Exception {
        MockHttpServletRequest request = new MockHttpServletRequest("POST", "/api/auth/logout");
        request.setCookies(new Cookie("quick-test-access-token", "jwt-token"));
        request.addHeader("Origin", "http://localhost:3000");
        MockHttpServletResponse response = new MockHttpServletResponse();

        filter.doFilter(request, response, filterChain);

        verify(filterChain).doFilter(request, response);
    }

    @Test
    @DisplayName("Mutating POST with auth cookie and Sec-Fetch-Site=cross-site should be blocked with 403")
    void mutatingWithCrossSiteFetchMetadata_Blocked403() throws Exception {
        MockHttpServletRequest request = new MockHttpServletRequest("POST", "/api/auth/logout");
        request.setCookies(new Cookie("quick-test-access-token", "jwt-token"));
        request.addHeader("Sec-Fetch-Site", "cross-site");
        request.addHeader("Origin", "http://localhost:3000");
        MockHttpServletResponse response = new MockHttpServletResponse();

        filter.doFilter(request, response, filterChain);

        verify(filterChain, never()).doFilter(request, response);
        assertThat(response.getStatus()).isEqualTo(403);
        assertThat(response.getContentAsString()).contains("Cross-site request blocked");
    }

    @Test
    @DisplayName("Mutating POST with auth cookie and disallowed or null Origin should be blocked with 403")
    void mutatingWithDisallowedOrNullOrigin_Blocked403() throws Exception {
        MockHttpServletRequest evilReq = new MockHttpServletRequest("POST", "/api/auth/sessions/revoke-others");
        evilReq.setCookies(new Cookie("quick-test-access-token", "jwt-token"));
        evilReq.addHeader("Origin", "https://evil.example.com");
        MockHttpServletResponse evilRes = new MockHttpServletResponse();

        filter.doFilter(evilReq, evilRes, filterChain);
        assertThat(evilRes.getStatus()).isEqualTo(403);

        MockHttpServletRequest nullReq = new MockHttpServletRequest("PUT", "/api/auth/password");
        nullReq.setCookies(new Cookie("quick-test-access-token", "jwt-token"));
        nullReq.addHeader("Origin", "null");
        MockHttpServletResponse nullRes = new MockHttpServletResponse();

        filter.doFilter(nullReq, nullRes, filterChain);
        assertThat(nullRes.getStatus()).isEqualTo(403);
        verify(filterChain, never()).doFilter(evilReq, evilRes);
        verify(filterChain, never()).doFilter(nullReq, nullRes);
    }

    @Test
    @DisplayName("Mutating POST without Origin should validate Referer origin")
    void mutatingWithoutOrigin_ValidatesReferer() throws Exception {
        MockHttpServletRequest validReq = new MockHttpServletRequest("POST", "/api/auth/refresh");
        validReq.setCookies(new Cookie("quick-test-refresh-token", "refresh-jwt"));
        validReq.addHeader("Referer", "https://quicktest.example.com/teacher/profile?tab=security");
        MockHttpServletResponse validRes = new MockHttpServletResponse();

        filter.doFilter(validReq, validRes, filterChain);
        verify(filterChain).doFilter(validReq, validRes);

        MockHttpServletRequest invalidReq = new MockHttpServletRequest("POST", "/api/auth/refresh");
        invalidReq.setCookies(new Cookie("quick-test-refresh-token", "refresh-jwt"));
        invalidReq.addHeader("Referer", "https://evil.example.com/phish");
        MockHttpServletResponse invalidRes = new MockHttpServletResponse();

        filter.doFilter(invalidReq, invalidRes, filterChain);
        assertThat(invalidRes.getStatus()).isEqualTo(403);
        verify(filterChain, never()).doFilter(invalidReq, invalidRes);
    }

    @Test
    @DisplayName("Mutating POST with auth cookie missing Origin and Referer requires same-site metadata or Bearer header")
    void mutatingMissingOriginAndReferer_RequiresSameSiteOrBearer() throws Exception {
        MockHttpServletRequest blockedReq = new MockHttpServletRequest("DELETE", "/api/teacher/exams/123");
        blockedReq.setCookies(new Cookie("quick-test-access-token", "jwt-token"));
        MockHttpServletResponse blockedRes = new MockHttpServletResponse();

        filter.doFilter(blockedReq, blockedRes, filterChain);
        assertThat(blockedRes.getStatus()).isEqualTo(403);
        verify(filterChain, never()).doFilter(blockedReq, blockedRes);

        MockHttpServletRequest sameSiteReq = new MockHttpServletRequest("POST", "/api/auth/logout");
        sameSiteReq.setCookies(new Cookie("quick-test-access-token", "jwt-token"));
        sameSiteReq.addHeader("Sec-Fetch-Site", "same-site");
        MockHttpServletResponse sameSiteRes = new MockHttpServletResponse();

        filter.doFilter(sameSiteReq, sameSiteRes, filterChain);
        verify(filterChain).doFilter(sameSiteReq, sameSiteRes);
    }

    @Test
    @DisplayName("Mutating POST with auth cookie matching wildcard origin pattern should pass")
    void mutatingMatchingWildcardOriginPattern_Passes() throws Exception {
        MockHttpServletRequest request = new MockHttpServletRequest("POST", "/api/auth/logout");
        request.setCookies(new Cookie("quick-test-access-token", "jwt-token"));
        request.addHeader("Origin", "https://app.trusted.example.com");
        MockHttpServletResponse response = new MockHttpServletResponse();

        filter.doFilter(request, response, filterChain);

        verify(filterChain).doFilter(request, response);
    }
}
