package com.quicktest.modules.iam.service;

import com.quicktest.core.exception.AppException;
import com.quicktest.core.security.sso.QuickBiteUserClaims;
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
 * Transactional service handling QuickBite SSO user lookup, verified email linking,
 * and race-safe Just-In-Time (JIT) user provisioning.
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class SsoUserProvisioningService {

    private final UserRepository userRepository;

    /**
     * Resolve or provision a QuickTest User from verified QuickBite SSO claims.
     */
    @Transactional
    public User resolveOrProvisionSsoUser(QuickBiteUserClaims claims) {
        if (claims == null || claims.getSub() == null || claims.getSub().isBlank()) {
            throw new AppException("SSO token is missing required subject identifier", HttpStatus.UNAUTHORIZED);
        }

        String sub = claims.getSub().trim();

        // 1. Lookup by immutable ssoSubjectId first
        Optional<User> existingBySub = userRepository.findBySsoSubjectId(sub);
        if (existingBySub.isPresent()) {
            User user = existingBySub.get();
            syncProfileSafely(user, claims);
            return userRepository.save(user);
        }

        // 2. Check existing account by email: link ONLY when email_verified=true and NEVER into ADMIN accounts
        String normalizedEmail = (claims.getEmail() != null && !claims.getEmail().isBlank())
                ? claims.getEmail().trim().toLowerCase()
                : sub + "@quickbite.internal";

        Optional<User> localUserOpt = userRepository.findByEmail(normalizedEmail);
        if (localUserOpt.isPresent()) {
            User localUser = localUserOpt.get();
            if (!claims.isEmailVerified()) {
                log.warn("SSO login blocked for sub={}, email={}: local account exists but email_verified=false", sub, normalizedEmail);
                throw new AppException(
                        "An account with this email already exists, and your SSO email is not verified. Please verify your email or sign in with your local password.",
                        HttpStatus.CONFLICT
                );
            }
            if (localUser.getRole() == Role.ADMIN) {
                throw new AppException("Automatic SSO email linking is not permitted for administrator accounts", HttpStatus.FORBIDDEN);
            }
            localUser.linkSso(sub);
            syncProfileSafely(localUser, claims);
            log.info("Linked verified local user {} (email: {}) with QuickBite SSO subjectId: {}",
                    localUser.getUsername(), localUser.getEmail(), sub);
            return userRepository.save(localUser);
        }

        // 3. JIT provision new SSO user (handle concurrent first-login race via DataIntegrityViolationException)
        Role initialRole = claims.getMappedRole() != null ? claims.getMappedRole() : Role.STUDENT;
        try {
            String candidateUsername = resolveUniqueUsername(claims, sub);
            User newUser = User.createSsoUser(
                    sub,
                    candidateUsername,
                    normalizedEmail,
                    claims.getFullName() != null && !claims.getFullName().isBlank() ? claims.getFullName().trim() : candidateUsername,
                    initialRole
            );
            User saved = userRepository.save(newUser);
            log.info("Auto-provisioned new QuickTest user {} from QuickBite SSO (role: {})",
                    saved.getUsername(), saved.getRole());
            return saved;
        } catch (DataIntegrityViolationException ex) {
            log.warn("Concurrent SSO JIT provisioning collision for sub={}, retrying lookup", sub);
            return userRepository.findBySsoSubjectId(sub)
                    .orElseThrow(() -> new AppException("Unable to provision SSO account due to conflicting email or username", HttpStatus.CONFLICT));
        }
    }

    private void syncProfileSafely(User user, QuickBiteUserClaims claims) {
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
        // Never demote an existing TEACHER or touch ADMIN roles during SSO sync
        if (user.getRole() == Role.STUDENT && claims.getMappedRole() == Role.TEACHER) {
            user.setRole(Role.TEACHER);
        }
    }

    private boolean shouldSyncFullName(User user) {
        if (user.getFullName() == null || user.getFullName().isBlank()) {
            return true;
        }
        return user.getUsername() != null
                && user.getFullName().trim().equalsIgnoreCase(user.getUsername().trim());
    }

    private String resolveUniqueUsername(QuickBiteUserClaims claims, String sub) {
        String baseUsername = claims.getUsername();
        if (baseUsername == null || baseUsername.isBlank()) {
            baseUsername = "qb_" + (sub.length() > 8 ? sub.substring(0, 8) : sub);
        }
        baseUsername = baseUsername.trim();
        String candidateUsername = baseUsername;
        int suffix = 1;
        while (userRepository.existsByUsername(candidateUsername)) {
            candidateUsername = baseUsername + "_" + suffix++;
        }
        return candidateUsername;
    }
}
