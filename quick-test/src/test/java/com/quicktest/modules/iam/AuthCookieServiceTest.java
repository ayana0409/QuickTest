package com.quicktest.modules.iam;

import com.quicktest.core.security.AuthCookieProperties;
import com.quicktest.core.security.AuthCookieService;
import com.quicktest.modules.iam.dto.AuthResponse;
import jakarta.servlet.http.Cookie;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpHeaders;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;

import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;

/**
 * Unit tests for AuthCookieService covering cookie issuance, clearing, and extraction.
 */
class AuthCookieServiceTest {

    @Test
    @DisplayName("addAuthCookies: sets HttpOnly, Secure, SameSite, and Domain attributes when configured for production")
    void addAuthCookies_ProductionAttributes() {
        AuthCookieProperties properties = new AuthCookieProperties();
        properties.setDomain(".example.com");
        properties.setSecure(true);
        properties.setSameSite("Lax");
        AuthCookieService service = new AuthCookieService(properties);

        AuthResponse authResponse = AuthResponse.builder()
                .accessToken("access-jwt")
                .refreshToken("refresh-jwt")
                .expiresIn(3600_000L)
                .refreshExpiresIn(604_800_000L)
                .build();

        MockHttpServletResponse response = new MockHttpServletResponse();
        service.addAuthCookies(response, authResponse);

        List<String> setCookies = response.getHeaders(HttpHeaders.SET_COOKIE);
        assertThat(setCookies).hasSize(2);
        assertThat(setCookies.get(0))
                .contains("quick-test-access-token=access-jwt")
                .contains("HttpOnly")
                .contains("Secure")
                .contains("SameSite=Lax")
                .contains("Domain=.example.com")
                .contains("Path=/")
                .contains("Max-Age=3600");
        assertThat(setCookies.get(1))
                .contains("quick-test-refresh-token=refresh-jwt")
                .contains("HttpOnly")
                .contains("Secure")
                .contains("SameSite=Lax")
                .contains("Domain=.example.com")
                .contains("Path=/")
                .contains("Max-Age=604800");
    }

    @Test
    @DisplayName("addAuthCookies: omits Domain and Secure flags in default localhost mode")
    void addAuthCookies_LocalDefaults() {
        AuthCookieService service = new AuthCookieService(new AuthCookieProperties());
        AuthResponse authResponse = AuthResponse.builder()
                .accessToken("local-access")
                .refreshToken("local-refresh")
                .build();

        MockHttpServletResponse response = new MockHttpServletResponse();
        service.addAuthCookies(response, authResponse);

        List<String> setCookies = response.getHeaders(HttpHeaders.SET_COOKIE);
        assertThat(setCookies).hasSize(2);
        assertThat(setCookies.get(0))
                .contains("quick-test-access-token=local-access")
                .contains("HttpOnly")
                .doesNotContain("Domain=")
                .doesNotContain("Secure");
    }

    @Test
    @DisplayName("clearAuthCookies: sets Max-Age=0 for both access and refresh cookies")
    void clearAuthCookies_SetsZeroMaxAge() {
        AuthCookieService service = new AuthCookieService(new AuthCookieProperties());
        MockHttpServletResponse response = new MockHttpServletResponse();

        service.clearAuthCookies(response);

        List<String> setCookies = response.getHeaders(HttpHeaders.SET_COOKIE);
        assertThat(setCookies).hasSize(2);
        assertThat(setCookies.get(0)).contains("quick-test-access-token=").contains("Max-Age=0").contains("HttpOnly");
        assertThat(setCookies.get(1)).contains("quick-test-refresh-token=").contains("Max-Age=0").contains("HttpOnly");
    }

    @Test
    @DisplayName("extractAccessToken & extractRefreshToken: read configured cookie values safely")
    void extractTokens_FromMockRequest() {
        AuthCookieService service = new AuthCookieService(new AuthCookieProperties());
        MockHttpServletRequest request = new MockHttpServletRequest();
        request.setCookies(
                new Cookie("quick-test-access-token", "  access-123  "),
                new Cookie("quick-test-refresh-token", "refresh-456")
        );

        assertThat(service.extractAccessToken(request)).isEqualTo("access-123");
        assertThat(service.extractRefreshToken(request)).isEqualTo("refresh-456");
    }
}
