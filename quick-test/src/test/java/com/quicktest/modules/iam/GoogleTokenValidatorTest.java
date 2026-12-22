package com.quicktest.modules.iam;

import com.quicktest.core.exception.AppException;
import com.quicktest.core.security.google.GoogleTokenValidator;
import com.quicktest.core.security.google.GoogleUserClaims;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.boot.web.client.RestTemplateBuilder;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.test.web.client.MockRestServiceServer;
import org.springframework.web.client.RestTemplate;

import java.time.Duration;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.content;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.header;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.method;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.requestTo;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withSuccess;

/**
 * Unit tests for GoogleTokenValidator configuration, input validation guards, and tokeninfo POST flow.
 */
class GoogleTokenValidatorTest {

    @Test
    @DisplayName("validateGoogleToken: throws 403 FORBIDDEN when Google sign-in is disabled")
    void validateGoogleToken_WhenDisabled_ShouldThrowForbidden() {
        GoogleTokenValidator validator = new GoogleTokenValidator(false, "mock-client-id", new RestTemplateBuilder());

        assertThatThrownBy(() -> validator.validateGoogleToken("dummy-token"))
                .isInstanceOf(AppException.class)
                .satisfies(ex -> assertThat(((AppException) ex).getStatus()).isEqualTo(HttpStatus.FORBIDDEN));
    }

    @Test
    @DisplayName("validateGoogleToken: throws 500 INTERNAL_SERVER_ERROR when clientId is blank")
    void validateGoogleToken_WhenClientIdMissing_ShouldThrowInternalServerError() {
        GoogleTokenValidator validator = new GoogleTokenValidator(true, "   ", new RestTemplateBuilder());

        assertThatThrownBy(() -> validator.validateGoogleToken("dummy-token"))
                .isInstanceOf(AppException.class)
                .satisfies(ex -> assertThat(((AppException) ex).getStatus()).isEqualTo(HttpStatus.INTERNAL_SERVER_ERROR));
    }

    @Test
    @DisplayName("validateGoogleToken: throws 401 UNAUTHORIZED when token is null, blank, or empty Bearer")
    void validateGoogleToken_WhenTokenMissingOrBlank_ShouldThrowUnauthorized() {
        GoogleTokenValidator validator = new GoogleTokenValidator(true, "mock-client-id", new RestTemplateBuilder());

        assertThatThrownBy(() -> validator.validateGoogleToken(null))
                .isInstanceOf(AppException.class)
                .satisfies(ex -> assertThat(((AppException) ex).getStatus()).isEqualTo(HttpStatus.UNAUTHORIZED));

        assertThatThrownBy(() -> validator.validateGoogleToken("   "))
                .isInstanceOf(AppException.class)
                .satisfies(ex -> assertThat(((AppException) ex).getStatus()).isEqualTo(HttpStatus.UNAUTHORIZED));

        assertThatThrownBy(() -> validator.validateGoogleToken("Bearer   "))
                .isInstanceOf(AppException.class)
                .satisfies(ex -> assertThat(((AppException) ex).getStatus()).isEqualTo(HttpStatus.UNAUTHORIZED));
    }

    @Test
    @DisplayName("validateGoogleToken: sends access_token in POST form body to tokeninfo without query string")
    void validateGoogleToken_AccessToken_UsesPostBodyAndVerifiesAudience() {
        RestTemplate restTemplate = new RestTemplate();
        MockRestServiceServer server = MockRestServiceServer.bindTo(restTemplate).build();

        RestTemplateBuilder builder = mock(RestTemplateBuilder.class);
        when(builder.connectTimeout(any(Duration.class))).thenReturn(builder);
        when(builder.readTimeout(any(Duration.class))).thenReturn(builder);
        when(builder.build()).thenReturn(restTemplate);

        server.expect(requestTo("https://oauth2.googleapis.com/tokeninfo"))
                .andExpect(method(HttpMethod.POST))
                .andExpect(content().contentTypeCompatibleWith(MediaType.APPLICATION_FORM_URLENCODED))
                .andExpect(content().string("access_token=ya29.test-access-token"))
                .andRespond(withSuccess("{\"aud\":\"mock-client-id\"}", MediaType.APPLICATION_JSON));

        server.expect(requestTo("https://www.googleapis.com/oauth2/v3/userinfo"))
                .andExpect(method(HttpMethod.GET))
                .andExpect(header(HttpHeaders.AUTHORIZATION, "Bearer ya29.test-access-token"))
                .andRespond(withSuccess(
                        "{\"sub\":\"google-sub-1\",\"email\":\"User@Example.com\",\"email_verified\":true,\"name\":\"Test User\"}",
                        MediaType.APPLICATION_JSON
                ));

        GoogleTokenValidator validator = new GoogleTokenValidator(true, "mock-client-id", builder);
        GoogleUserClaims claims = validator.validateGoogleToken("ya29.test-access-token");

        assertThat(claims.getSub()).isEqualTo("google-sub-1");
        assertThat(claims.getEmail()).isEqualTo("user@example.com");
        assertThat(claims.isEmailVerified()).isTrue();
        assertThat(claims.getFullName()).isEqualTo("Test User");
        server.verify();
    }

    @Test
    @DisplayName("validateGoogleToken: throws 401 UNAUTHORIZED when tokeninfo audience does not match clientId")
    void validateGoogleToken_AccessToken_RejectsMismatchedAudience() {
        RestTemplate restTemplate = new RestTemplate();
        MockRestServiceServer server = MockRestServiceServer.bindTo(restTemplate).build();

        RestTemplateBuilder builder = mock(RestTemplateBuilder.class);
        when(builder.connectTimeout(any(Duration.class))).thenReturn(builder);
        when(builder.readTimeout(any(Duration.class))).thenReturn(builder);
        when(builder.build()).thenReturn(restTemplate);

        server.expect(requestTo("https://oauth2.googleapis.com/tokeninfo"))
                .andExpect(method(HttpMethod.POST))
                .andRespond(withSuccess("{\"aud\":\"other-client-id\",\"azp\":\"other-client-id\"}", MediaType.APPLICATION_JSON));

        GoogleTokenValidator validator = new GoogleTokenValidator(true, "mock-client-id", builder);

        assertThatThrownBy(() -> validator.validateGoogleToken("ya29.test-access-token"))
                .isInstanceOf(AppException.class)
                .satisfies(ex -> assertThat(((AppException) ex).getStatus()).isEqualTo(HttpStatus.UNAUTHORIZED));

        server.verify();
    }
}
