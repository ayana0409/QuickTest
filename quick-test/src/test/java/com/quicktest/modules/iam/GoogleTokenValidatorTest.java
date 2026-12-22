package com.quicktest.modules.iam;

import com.quicktest.core.exception.AppException;
import com.quicktest.core.security.google.GoogleTokenValidator;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.boot.web.client.RestTemplateBuilder;
import org.springframework.http.HttpStatus;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

/**
 * Unit tests for GoogleTokenValidator configuration and input validation guards.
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
}
