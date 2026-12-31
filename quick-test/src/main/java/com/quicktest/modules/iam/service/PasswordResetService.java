package com.quicktest.modules.iam.service;

import com.quicktest.core.exception.AppException;
import com.quicktest.core.exception.ResourceNotFoundException;
import com.quicktest.core.notify.QuickNotifyDispatcherService;
import com.quicktest.modules.iam.dto.ResetPasswordRequest;
import com.quicktest.modules.iam.entity.PasswordResetToken;
import com.quicktest.modules.iam.entity.User;
import com.quicktest.modules.iam.repository.PasswordResetTokenRepository;
import com.quicktest.modules.iam.repository.UserRepository;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.http.HttpStatus;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.security.SecureRandom;
import java.time.Duration;
import java.time.LocalDateTime;
import java.util.Base64;
import java.util.HexFormat;
import java.util.Locale;
import java.util.Optional;

/**
 * Service handling one-time magic-link password resets with anti-enumeration,
 * email-level anti-bombing cooldowns, SHA-256 token hashing, and atomic consumption.
 */
@Slf4j
@Service
public class PasswordResetService {

    public static final int TOKEN_EXPIRY_MINUTES = 15;
    private static final int TOKEN_BYTES = 32;
    private static final Duration EMAIL_COOLDOWN = Duration.ofSeconds(60);
    private static final Duration EMAIL_HOURLY_WINDOW = Duration.ofHours(1);
    private static final long MAX_EMAIL_REQUESTS_PER_HOUR = 3L;
    private static final SecureRandom SECURE_RANDOM = new SecureRandom();

    private final UserRepository userRepository;
    private final PasswordResetTokenRepository tokenRepository;
    private final PasswordEncoder passwordEncoder;
    private final QuickNotifyDispatcherService quickNotifyDispatcherService;
    private final StringRedisTemplate redisTemplate;
    private final String frontendBaseUrl;

    @Autowired
    public PasswordResetService(
            UserRepository userRepository,
            PasswordResetTokenRepository tokenRepository,
            PasswordEncoder passwordEncoder,
            QuickNotifyDispatcherService quickNotifyDispatcherService,
            @Autowired(required = false) StringRedisTemplate redisTemplate,
            @Value("${app.frontend.base-url:http://localhost:3000}") String frontendBaseUrl) {
        this.userRepository = userRepository;
        this.tokenRepository = tokenRepository;
        this.passwordEncoder = passwordEncoder;
        this.quickNotifyDispatcherService = quickNotifyDispatcherService;
        this.redisTemplate = redisTemplate;
        this.frontendBaseUrl = frontendBaseUrl;
    }

    /**
     * Initiate a password reset request silently.
     * Never leaks whether an email exists or is throttled to prevent account enumeration.
     */
    @Transactional
    public void requestPasswordReset(String rawEmail) {
        if (rawEmail == null || rawEmail.isBlank()) {
            return;
        }

        String normalizedEmail = rawEmail.trim().toLowerCase(Locale.ROOT);
        Optional<User> userOpt = userRepository.findByEmailIgnoreCase(normalizedEmail);
        if (userOpt.isEmpty()) {
            return;
        }

        User user = userOpt.get();
        if (!Boolean.TRUE.equals(user.getIsActive())) {
            return;
        }

        if (isEmailThrottled(normalizedEmail)) {
            log.debug("Suppressed password reset request due to email cooldown/hourly cap");
            return;
        }

        String rawToken = generateOpaqueToken();
        String tokenHash = sha256Hex(rawToken);
        LocalDateTime now = LocalDateTime.now();

        PasswordResetToken resetToken = PasswordResetToken.builder()
                .userId(user.getId())
                .tokenHash(tokenHash)
                .expiresAt(now.plusMinutes(TOKEN_EXPIRY_MINUTES))
                .createdAt(now)
                .build();
        tokenRepository.save(resetToken);

        String resetUrl = buildResetUrl(rawToken);
        quickNotifyDispatcherService.dispatchPasswordResetEmail(
                user.getEmail(),
                user.getFullName(),
                resetUrl,
                TOKEN_EXPIRY_MINUTES
        );
    }

    /**
     * Atomically consume a one-time reset token, set the new password (supporting Dual Login
     * initialization for Google-only accounts), and revoke all existing sessions.
     */
    @Transactional
    public void resetPassword(ResetPasswordRequest request) {
        if (!request.getNewPassword().equals(request.getConfirmPassword())) {
            throw new AppException("New password and confirm password do not match", HttpStatus.BAD_REQUEST);
        }

        String rawToken = request.getToken() != null ? request.getToken().trim() : "";
        if (rawToken.isEmpty()) {
            throw new AppException("Invalid or expired password reset link", HttpStatus.BAD_REQUEST);
        }

        String tokenHash = sha256Hex(rawToken);
        LocalDateTime now = LocalDateTime.now();

        int claimedRows = tokenRepository.markTokenAsUsedIfValid(tokenHash, now);
        if (claimedRows != 1) {
            throw new AppException("Invalid or expired password reset link", HttpStatus.BAD_REQUEST);
        }

        PasswordResetToken tokenRecord = tokenRepository.findByTokenHash(tokenHash)
                .orElseThrow(() -> new AppException("Invalid or expired password reset link", HttpStatus.BAD_REQUEST));

        User user = userRepository.findById(tokenRecord.getUserId())
                .orElseThrow(() -> new ResourceNotFoundException("User", "id", tokenRecord.getUserId()));

        if (!Boolean.TRUE.equals(user.getIsActive())) {
            throw new AppException("Your account has been deactivated. Please contact an administrator.", HttpStatus.FORBIDDEN);
        }

        String encodedPassword = passwordEncoder.encode(request.getNewPassword());
        if (user.hasLocalPassword()) {
            user.updatePassword(encodedPassword);
        } else {
            // Enable Dual Login for Google/SSO-only users and increment tokenVersion
            user.setInitialPassword(encodedPassword);
        }

        userRepository.save(user);
        tokenRepository.invalidateAllUnusedTokensForUser(user.getId(), now);
        log.info("Password reset completed for userId={}", user.getId());
    }

    /**
     * Daily cleanup job removing expired password reset records older than 24 hours.
     */
    @Scheduled(cron = "0 0 3 * * *")
    @Transactional
    public void cleanupExpiredTokens() {
        LocalDateTime cutoff = LocalDateTime.now().minusHours(24);
        int deleted = tokenRepository.deleteExpiredTokensBefore(cutoff);
        if (deleted > 0) {
            log.info("Purged {} expired password reset token records", deleted);
        }
    }

    private boolean isEmailThrottled(String normalizedEmail) {
        if (redisTemplate == null) {
            return false;
        }
        try {
            String emailHash = sha256Hex(normalizedEmail);
            String cooldownKey = "pwd_reset:cooldown:" + emailHash;
            Boolean acquiredCooldown = redisTemplate.opsForValue().setIfAbsent(cooldownKey, "1", EMAIL_COOLDOWN);
            if (Boolean.FALSE.equals(acquiredCooldown)) {
                return true;
            }

            String hourlyKey = "pwd_reset:hourly:" + emailHash;
            Long count = redisTemplate.opsForValue().increment(hourlyKey);
            if (count != null && count == 1L) {
                redisTemplate.expire(hourlyKey, EMAIL_HOURLY_WINDOW);
            }
            return count != null && count > MAX_EMAIL_REQUESTS_PER_HOUR;
        } catch (Exception ex) {
            // Fail-open when Redis is temporarily unavailable
            log.warn("Redis email throttle check skipped: {}", ex.getClass().getSimpleName());
            return false;
        }
    }

    private String buildResetUrl(String rawToken) {
        String base = (frontendBaseUrl != null ? frontendBaseUrl.trim() : "http://localhost:3000")
                .replaceAll("/+$", "");
        if (!base.startsWith("http://") && !base.startsWith("https://")) {
            throw new IllegalStateException("app.frontend.base-url must start with http:// or https://");
        }
        return base + "/reset-password?token=" + rawToken;
    }

    private String generateOpaqueToken() {
        byte[] bytes = new byte[TOKEN_BYTES];
        SECURE_RANDOM.nextBytes(bytes);
        return Base64.getUrlEncoder().withoutPadding().encodeToString(bytes);
    }

    public static String sha256Hex(String input) {
        try {
            MessageDigest digest = MessageDigest.getInstance("SHA-256");
            byte[] hash = digest.digest(input.getBytes(StandardCharsets.UTF_8));
            return HexFormat.of().formatHex(hash);
        } catch (NoSuchAlgorithmException ex) {
            throw new IllegalStateException("SHA-256 algorithm unavailable", ex);
        }
    }
}
