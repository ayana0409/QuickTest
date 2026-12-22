package com.quicktest.modules.iam.service;

import com.quicktest.core.exception.AppException;
import com.quicktest.core.security.google.GoogleUserClaims;
import com.quicktest.modules.iam.entity.Role;
import com.quicktest.modules.iam.entity.User;
import com.quicktest.modules.iam.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.Optional;

/**
 * Transactional service handling direct Google OAuth2 user lookup, verified email Dual Login linking,
 * and race-safe Just-In-Time (JIT) user provisioning.
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class GoogleUserProvisioningService {

    private final UserRepository userRepository;

    /**
     * Resolve or provision a QuickTest User from verified Google OAuth2 claims.
     */
    @Transactional
    public User resolveOrProvisionGoogleUser(GoogleUserClaims claims) {
        if (claims == null || claims.getSub() == null || claims.getSub().isBlank()) {
            throw new AppException("Google token is missing required subject identifier", HttpStatus.UNAUTHORIZED);
        }
        if (claims.getEmail() == null || claims.getEmail().isBlank()) {
            throw new AppException("Google token is missing required email address", HttpStatus.UNAUTHORIZED);
        }

        String sub = claims.getSub().trim();
        String normalizedEmail = claims.getEmail().trim().toLowerCase();

        // 1. Lookup by immutable googleSubjectId first
        Optional<User> existingByGoogleSub = userRepository.findByGoogleSubjectId(sub);
        if (existingByGoogleSub.isPresent()) {
            User user = existingByGoogleSub.get();
            syncProfileSafely(user, claims);
            return userRepository.save(user);
        }

        // 2. Check existing account by email: link ONLY when email_verified=true and NEVER into ADMIN accounts
        Optional<User> existingByEmail = userRepository.findByEmail(normalizedEmail);
        if (existingByEmail.isPresent()) {
            User existingUser = existingByEmail.get();
            if (!claims.isEmailVerified()) {
                log.warn("Google login blocked for sub={}, email={}: account exists but email_verified=false", sub, normalizedEmail);
                throw new AppException(
                        "An account with this email already exists, and your Google email is not verified.",
                        HttpStatus.CONFLICT
                );
            }
            if (existingUser.getRole() == Role.ADMIN) {
                throw new AppException("Automatic Google account linking is not permitted for administrator accounts", HttpStatus.FORBIDDEN);
            }
            existingUser.linkGoogle(sub);
            syncProfileSafely(existingUser, claims);
            log.info("Linked verified user {} (email: {}) with Google subjectId: {}",
                    existingUser.getUsername(), existingUser.getEmail(), sub);
            return userRepository.save(existingUser);
        }

        // 3. JIT provision new Google user (require verified email)
        if (!claims.isEmailVerified()) {
            throw new AppException("Google account email must be verified before signing in", HttpStatus.FORBIDDEN);
        }

        try {
            String candidateUsername = resolveUniqueUsername(normalizedEmail, sub);
            String displayName = (claims.getFullName() != null && !claims.getFullName().isBlank())
                    ? claims.getFullName().trim()
                    : candidateUsername;
            User newUser = User.createGoogleUser(
                    sub,
                    candidateUsername,
                    normalizedEmail,
                    displayName,
                    Role.STUDENT
            );
            User saved = userRepository.save(newUser);
            log.info("Auto-provisioned new QuickTest user {} from Google OAuth2 (role: {})",
                    saved.getUsername(), saved.getRole());
            return saved;
        } catch (DataIntegrityViolationException ex) {
            log.warn("Concurrent Google JIT provisioning collision for sub={}, retrying lookup", sub);
            return userRepository.findByGoogleSubjectId(sub)
                    .orElseThrow(() -> new AppException("Unable to provision Google account due to conflicting email or username", HttpStatus.CONFLICT));
        }
    }

    private void syncProfileSafely(User user, GoogleUserClaims claims) {
        // Preserve custom display names edited by the user on QuickTest
        if (shouldSyncFullName(user)
                && claims.getFullName() != null
                && !claims.getFullName().isBlank()) {
            user.setFullName(claims.getFullName().trim());
        }
        if (claims.isEmailVerified()
                && claims.getEmail() != null
                && !claims.getEmail().isBlank()
                && !claims.getEmail().trim().equalsIgnoreCase(user.getEmail())) {
            String normalizedEmail = claims.getEmail().trim().toLowerCase();
            if (!userRepository.existsByEmailAndIdNot(normalizedEmail, user.getId())) {
                user.setEmail(normalizedEmail);
            }
        }
    }

    private boolean shouldSyncFullName(User user) {
        if (user.getFullName() == null || user.getFullName().isBlank()) {
            return true;
        }
        return user.getUsername() != null
                && user.getFullName().trim().equalsIgnoreCase(user.getUsername().trim());
    }

    private String resolveUniqueUsername(String normalizedEmail, String sub) {
        String localPart = normalizedEmail.contains("@")
                ? normalizedEmail.substring(0, normalizedEmail.indexOf('@'))
                : normalizedEmail;
        String sanitized = localPart.replaceAll("[^a-zA-Z0-9_]", "_").replaceAll("_+", "_");
        if (sanitized.isBlank() || sanitized.length() < 3) {
            sanitized = "gg_" + (sub.length() > 8 ? sub.substring(0, 8) : sub);
        }
        if (sanitized.length() > 80) {
            sanitized = sanitized.substring(0, 80);
        }

        String candidate = sanitized;
        int suffix = 1;
        while (userRepository.existsByUsername(candidate)) {
            candidate = sanitized + "_" + suffix++;
        }
        return candidate;
    }
}
