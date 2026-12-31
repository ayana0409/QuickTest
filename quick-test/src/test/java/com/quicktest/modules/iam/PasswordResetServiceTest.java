package com.quicktest.modules.iam;

import com.quicktest.core.exception.AppException;
import com.quicktest.core.notify.QuickNotifyDispatcherService;
import com.quicktest.modules.iam.dto.ResetPasswordRequest;
import com.quicktest.modules.iam.entity.AuthProvider;
import com.quicktest.modules.iam.entity.PasswordResetToken;
import com.quicktest.modules.iam.entity.Role;
import com.quicktest.modules.iam.entity.User;
import com.quicktest.modules.iam.repository.PasswordResetTokenRepository;
import com.quicktest.modules.iam.repository.UserRepository;
import com.quicktest.modules.iam.service.PasswordResetService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.data.redis.core.ValueOperations;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;

import java.time.Duration;
import java.time.LocalDateTime;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyInt;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.*;

/**
 * Unit tests for PasswordResetService covering SHA-256 hashing, anti-enumeration,
 * email cooldown throttling, atomic single-use reset, and Google-only Dual Login setup.
 */
@ExtendWith(MockitoExtension.class)
class PasswordResetServiceTest {

    @Mock
    private UserRepository userRepository;
    @Mock
    private PasswordResetTokenRepository tokenRepository;
    @Mock
    private PasswordEncoder passwordEncoder;
    @Mock
    private QuickNotifyDispatcherService quickNotifyDispatcherService;
    @Mock
    private StringRedisTemplate redisTemplate;
    @Mock
    private ValueOperations<String, String> valueOperations;

    private PasswordResetService passwordResetService;
    private User localUser;
    private User googleOnlyUser;

    @BeforeEach
    void setUp() {
        passwordResetService = new PasswordResetService(
                userRepository,
                tokenRepository,
                passwordEncoder,
                quickNotifyDispatcherService,
                redisTemplate,
                "https://quicktest.example.com/"
        );

        localUser = User.builder()
                .id(UUID.randomUUID())
                .username("teacher1")
                .email("teacher1@example.com")
                .password("encoded_old")
                .fullName("Teacher One")
                .role(Role.TEACHER)
                .authProvider(AuthProvider.LOCAL)
                .tokenVersion(0)
                .isActive(true)
                .build();

        googleOnlyUser = User.builder()
                .id(UUID.randomUUID())
                .googleSubjectId("google-sub-1")
                .username("google_user")
                .email("google@example.com")
                .password(null)
                .fullName("Google User")
                .role(Role.STUDENT)
                .authProvider(AuthProvider.GOOGLE)
                .tokenVersion(2)
                .isActive(true)
                .build();
    }

    @Test
    @DisplayName("requestPasswordReset: stores only SHA-256 hash and dispatches reset link built from configured base URL")
    void requestPasswordReset_HashesTokenAndDispatchesEmail() {
        when(userRepository.findByEmailIgnoreCase("teacher1@example.com")).thenReturn(Optional.of(localUser));
        when(redisTemplate.opsForValue()).thenReturn(valueOperations);
        when(valueOperations.setIfAbsent(anyString(), eq("1"), any(Duration.class))).thenReturn(true);
        when(valueOperations.increment(anyString())).thenReturn(1L);

        passwordResetService.requestPasswordReset("  TEACHER1@example.com  ");

        ArgumentCaptor<PasswordResetToken> tokenCaptor = ArgumentCaptor.forClass(PasswordResetToken.class);
        verify(tokenRepository).save(tokenCaptor.capture());

        ArgumentCaptor<String> urlCaptor = ArgumentCaptor.forClass(String.class);
        verify(quickNotifyDispatcherService).dispatchPasswordResetEmail(
                eq("teacher1@example.com"),
                eq("Teacher One"),
                urlCaptor.capture(),
                eq(15)
        );

        String resetUrl = urlCaptor.getValue();
        assertThat(resetUrl).startsWith("https://quicktest.example.com/reset-password?token=");
        String rawToken = resetUrl.substring(resetUrl.indexOf("token=") + 6);
        assertThat(tokenCaptor.getValue().getTokenHash()).isEqualTo(PasswordResetService.sha256Hex(rawToken));
        assertThat(tokenCaptor.getValue().getTokenHash()).isNotEqualTo(rawToken);
    }

    @Test
    @DisplayName("requestPasswordReset: silently ignores unknown or inactive accounts (anti-enumeration)")
    void requestPasswordReset_SilentlyIgnoresUnknownOrInactive() {
        when(userRepository.findByEmailIgnoreCase("missing@example.com")).thenReturn(Optional.empty());
        passwordResetService.requestPasswordReset("missing@example.com");

        localUser.setIsActive(false);
        when(userRepository.findByEmailIgnoreCase("teacher1@example.com")).thenReturn(Optional.of(localUser));
        passwordResetService.requestPasswordReset("teacher1@example.com");

        verifyNoInteractions(tokenRepository);
        verifyNoInteractions(quickNotifyDispatcherService);
    }

    @Test
    @DisplayName("requestPasswordReset: suppresses duplicate requests within 60s email cooldown")
    void requestPasswordReset_SuppressesEmailCooldown() {
        when(userRepository.findByEmailIgnoreCase("teacher1@example.com")).thenReturn(Optional.of(localUser));
        when(redisTemplate.opsForValue()).thenReturn(valueOperations);
        when(valueOperations.setIfAbsent(anyString(), eq("1"), any(Duration.class))).thenReturn(false);

        passwordResetService.requestPasswordReset("teacher1@example.com");

        verifyNoInteractions(tokenRepository);
        verifyNoInteractions(quickNotifyDispatcherService);
    }

    @Test
    @DisplayName("resetPassword: claims token atomically, updates password, increments tokenVersion, and invalidates remaining tokens")
    void resetPassword_Success() {
        String rawToken = "opaque-reset-token";
        String tokenHash = PasswordResetService.sha256Hex(rawToken);
        PasswordResetToken tokenRecord = PasswordResetToken.builder()
                .id(UUID.randomUUID())
                .userId(localUser.getId())
                .tokenHash(tokenHash)
                .expiresAt(LocalDateTime.now().plusMinutes(10))
                .build();

        when(tokenRepository.markTokenAsUsedIfValid(eq(tokenHash), any(LocalDateTime.class))).thenReturn(1);
        when(tokenRepository.findByTokenHash(tokenHash)).thenReturn(Optional.of(tokenRecord));
        when(userRepository.findById(localUser.getId())).thenReturn(Optional.of(localUser));
        when(passwordEncoder.encode("newStrongPass")).thenReturn("encoded_new_strong");

        passwordResetService.resetPassword(new ResetPasswordRequest(rawToken, "newStrongPass", "newStrongPass"));

        assertThat(localUser.getPassword()).isEqualTo("encoded_new_strong");
        assertThat(localUser.getTokenVersion()).isEqualTo(1);
        verify(userRepository).save(localUser);
        verify(tokenRepository).invalidateAllUnusedTokensForUser(eq(localUser.getId()), any(LocalDateTime.class));
    }

    @Test
    @DisplayName("resetPassword: initializes local password for Google-only user (enabling Dual Login)")
    void resetPassword_InitializesPasswordForGoogleOnlyUser() {
        String rawToken = "google-user-reset-token";
        String tokenHash = PasswordResetService.sha256Hex(rawToken);
        PasswordResetToken tokenRecord = PasswordResetToken.builder()
                .id(UUID.randomUUID())
                .userId(googleOnlyUser.getId())
                .tokenHash(tokenHash)
                .expiresAt(LocalDateTime.now().plusMinutes(10))
                .build();

        when(tokenRepository.markTokenAsUsedIfValid(eq(tokenHash), any(LocalDateTime.class))).thenReturn(1);
        when(tokenRepository.findByTokenHash(tokenHash)).thenReturn(Optional.of(tokenRecord));
        when(userRepository.findById(googleOnlyUser.getId())).thenReturn(Optional.of(googleOnlyUser));
        when(passwordEncoder.encode("dualPass123")).thenReturn("encoded_dual");

        passwordResetService.resetPassword(new ResetPasswordRequest(rawToken, "dualPass123", "dualPass123"));

        assertThat(googleOnlyUser.hasLocalPassword()).isTrue();
        assertThat(googleOnlyUser.getPassword()).isEqualTo("encoded_dual");
        assertThat(googleOnlyUser.getTokenVersion()).isEqualTo(3);
        verify(userRepository).save(googleOnlyUser);
    }

    @Test
    @DisplayName("resetPassword: rejects expired or already consumed token when atomic claim returns 0")
    void resetPassword_RejectsExpiredOrReusedToken() {
        when(tokenRepository.markTokenAsUsedIfValid(anyString(), any(LocalDateTime.class))).thenReturn(0);

        assertThatThrownBy(() -> passwordResetService.resetPassword(
                new ResetPasswordRequest("reused-or-expired", "newPass123", "newPass123")))
                .isInstanceOf(AppException.class)
                .satisfies(ex -> assertThat(((AppException) ex).getStatus()).isEqualTo(HttpStatus.BAD_REQUEST));

        verify(userRepository, never()).save(any());
    }

    @Test
    @DisplayName("resetPassword: rejects mismatched confirmation password")
    void resetPassword_RejectsMismatchedConfirmPassword() {
        assertThatThrownBy(() -> passwordResetService.resetPassword(
                new ResetPasswordRequest("any-token", "newPass123", "otherPass456")))
                .isInstanceOf(AppException.class)
                .satisfies(ex -> assertThat(((AppException) ex).getStatus()).isEqualTo(HttpStatus.BAD_REQUEST));

        verifyNoInteractions(tokenRepository);
    }

    @Test
    @DisplayName("cleanupExpiredTokens: deletes expired records older than 24 hours")
    void cleanupExpiredTokens_DeletesOldRecords() {
        when(tokenRepository.deleteExpiredTokensBefore(any(LocalDateTime.class))).thenReturn(4);

        passwordResetService.cleanupExpiredTokens();

        verify(tokenRepository).deleteExpiredTokensBefore(any(LocalDateTime.class));
    }
}
