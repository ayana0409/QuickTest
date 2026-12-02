package com.quicktest.modules.iam.service;

import com.quicktest.core.exception.AppException;
import com.quicktest.core.exception.ResourceNotFoundException;
import com.quicktest.core.exception.UserAlreadyExistsException;
import com.quicktest.core.logging.AuditLog;
import com.quicktest.core.security.JwtTokenProvider;
import com.quicktest.core.security.TokenRevocationService;
import com.quicktest.core.security.UserDetailsImpl;
import com.quicktest.modules.iam.dto.AuthResponse;
import com.quicktest.modules.iam.dto.LoginRequest;
import com.quicktest.modules.iam.dto.RegisterRequest;
import com.quicktest.modules.iam.dto.UpdatePasswordRequest;
import com.quicktest.modules.iam.dto.UpdateProfileRequest;
import com.quicktest.modules.iam.dto.UserSummaryDto;
import com.quicktest.modules.iam.entity.AuthProvider;
import com.quicktest.modules.iam.entity.Role;
import com.quicktest.modules.iam.entity.User;
import com.quicktest.modules.iam.repository.UserRepository;
import com.quicktest.core.security.sso.QuickBiteTokenValidator;
import com.quicktest.core.security.sso.QuickBiteUserClaims;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.HttpStatus;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.Map;
import java.util.Optional;

/**
 * Implementation of AuthService applying Domain-Driven Design principles.
 * Orchestrates entity creation, domain mutations, authentication, and token generation.
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class AuthServiceImpl implements AuthService {

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final AuthenticationManager authenticationManager;
    private final JwtTokenProvider jwtTokenProvider;
    private final TokenRevocationService tokenRevocationService;
    private final QuickBiteTokenValidator quickBiteTokenValidator;

    @Override
    @Transactional
    @AuditLog(module = "AUTH", action = "REGISTER")
    public AuthResponse register(RegisterRequest request) {
        String username = request.getUsername().trim();
        String email = request.getEmail().trim().toLowerCase();

        // 1. Business Validation for uniqueness
        if (userRepository.existsByUsername(username)) {
            throw new UserAlreadyExistsException("Username '" + username + "' is already taken");
        }
        if (userRepository.existsByEmail(email)) {
            throw new UserAlreadyExistsException("Email '" + email + "' is already registered");
        }
        if (request.getRole() == Role.ADMIN) {
            throw new AppException("Registration with ADMIN role is not permitted", HttpStatus.FORBIDDEN);
        }

        // 2. Domain Entity Creation via Factory Method
        String encodedPassword = passwordEncoder.encode(request.getPassword());
        User newUser = User.createLocalUser(
                username,
                email,
                encodedPassword,
                request.getFullName().trim(),
                request.getRole()
        );

        User savedUser = userRepository.save(newUser);

        return issueAuthTokens(savedUser);
    }

    @Override
    @Transactional
    @AuditLog(module = "AUTH", action = "LOGIN")
    public AuthResponse login(LoginRequest request) {
        String usernameOrEmail = request.getUsernameOrEmail().trim();

        // 1. Authenticate user via AuthenticationManager
        Authentication authentication = authenticationManager.authenticate(
                new UsernamePasswordAuthenticationToken(usernameOrEmail, request.getPassword())
        );

        SecurityContextHolder.getContext().setAuthentication(authentication);

        UserDetailsImpl userPrincipal = (UserDetailsImpl) authentication.getPrincipal();

        // 2. Fetch aggregate root and invoke domain behavior to record login
        User user = userRepository.findById(userPrincipal.getId())
                .orElseThrow(() -> new ResourceNotFoundException("User", "id", userPrincipal.getId()));

        user.recordLogin();
        userRepository.save(user);

        return issueAuthTokens(user);
    }

    @Override
    @Transactional
    public AuthResponse refreshToken(com.quicktest.modules.iam.dto.RefreshTokenRequest request) {
        String token = request.getRefreshToken();

        if (!jwtTokenProvider.validateRefreshToken(token)) {
            throw new AppException("Invalid or expired refresh token", HttpStatus.UNAUTHORIZED);
        }

        io.jsonwebtoken.Claims claims;
        try {
            claims = jwtTokenProvider.extractRefreshClaims(token);
        } catch (Exception ex) {
            throw new AppException("Invalid token payload", HttpStatus.UNAUTHORIZED);
        }

        String userIdStr = claims.get("userId", String.class);
        java.util.UUID userId = userIdStr != null ? java.util.UUID.fromString(userIdStr)
                : (claims.getSubject() != null ? java.util.UUID.fromString(claims.getSubject()) : null);
        if (userId == null) {
            throw new AppException("User ID not found in token", HttpStatus.UNAUTHORIZED);
        }

        User user = userRepository.findById(userId)
                .orElseThrow(() -> new ResourceNotFoundException("User", "id", userId));

        if (!Boolean.TRUE.equals(user.getIsActive())) {
            throw new AppException("User is inactive", HttpStatus.FORBIDDEN);
        }

        int tokenVersion = claims.get("tokenVersion", Integer.class) != null
                ? claims.get("tokenVersion", Integer.class)
                : 0;
        int currentVersion = user.getTokenVersion() != null ? user.getTokenVersion() : 0;
        if (tokenVersion != currentVersion) {
            throw new AppException("Refresh token has been revoked", HttpStatus.UNAUTHORIZED);
        }

        String familyId = claims.get("familyId", String.class);
        String presentedJti = claims.getId();
        String nextJti = java.util.UUID.randomUUID().toString();
        if (tokenRevocationService != null && familyId != null && presentedJti != null) {
            boolean rotated = tokenRevocationService.consumeAndRotateRefreshToken(
                    familyId, presentedJti, nextJti, user.getId(), jwtTokenProvider.getRefreshExpirationMs());
            if (!rotated) {
                throw new AppException("Refresh token has been revoked or reused", HttpStatus.UNAUTHORIZED);
            }
        }

        String newAccessToken = jwtTokenProvider.generateToken(
                user.getId(),
                user.getUsername(),
                user.getEmail(),
                user.getRole().name(),
                currentVersion
        );
        String newRefreshToken = jwtTokenProvider.generateRefreshToken(
                user.getId(),
                user.getUsername(),
                user.getEmail(),
                currentVersion,
                familyId != null ? familyId : java.util.UUID.randomUUID().toString(),
                nextJti
        );

        return AuthResponse.builder()
                .accessToken(newAccessToken)
                .tokenType("Bearer")
                .expiresIn(jwtTokenProvider.getExpirationMs())
                .refreshToken(newRefreshToken)
                .refreshExpiresIn(jwtTokenProvider.getRefreshExpirationMs())
                .userInfo(UserSummaryDto.fromEntity(user))
                .build();
    }

    @Override
    public void logout(String accessToken, String refreshToken) {
        if (tokenRevocationService == null) {
            return;
        }
        if (accessToken != null && !accessToken.isBlank() && jwtTokenProvider.validateAccessToken(accessToken)) {
            String jti = jwtTokenProvider.getJtiFromToken(accessToken);
            long remainingMs = jwtTokenProvider.getRemainingExpirationMs(accessToken);
            tokenRevocationService.revokeAccessToken(jti, remainingMs);
        }
        if (refreshToken != null && !refreshToken.isBlank() && jwtTokenProvider.validateRefreshToken(refreshToken)) {
            io.jsonwebtoken.Claims refreshClaims = jwtTokenProvider.extractRefreshClaims(refreshToken);
            tokenRevocationService.revokeRefreshFamily(refreshClaims.get("familyId", String.class));
        }
    }

    @Override
    @Transactional(readOnly = true)
    public UserSummaryDto getCurrentUser(UserDetailsImpl currentUser) {
        if (currentUser == null) {
            throw new AppException("User is not authenticated", HttpStatus.UNAUTHORIZED);
        }

        User user = userRepository.findById(currentUser.getId())
                .orElseThrow(() -> new ResourceNotFoundException("User", "id", currentUser.getId()));

        return UserSummaryDto.fromEntity(user);
    }

    @Override
    @Transactional
    public UserSummaryDto updateProfile(UserDetailsImpl currentUser, UpdateProfileRequest request) {
        if (currentUser == null) {
            throw new AppException("User is not authenticated", HttpStatus.UNAUTHORIZED);
        }

        User user = userRepository.findById(currentUser.getId())
                .orElseThrow(() -> new ResourceNotFoundException("User", "id", currentUser.getId()));

        user.updateProfile(request.getFullName());
        User savedUser = userRepository.save(user);
        log.info("User {} updated profile fullName to '{}'", user.getUsername(), savedUser.getFullName());

        return UserSummaryDto.fromEntity(savedUser);
    }

    @Override
    @Transactional
    @AuditLog(module = "AUTH", action = "UPDATE_PASSWORD", logParams = false)
    public void updatePassword(UserDetailsImpl currentUser, UpdatePasswordRequest request) {
        if (currentUser == null) {
            throw new AppException("User is not authenticated", HttpStatus.UNAUTHORIZED);
        }

        // 1. Validate password confirmation
        if (!request.getNewPassword().equals(request.getConfirmPassword())) {
            throw new AppException("New password and confirm password do not match", HttpStatus.BAD_REQUEST);
        }

        User user = userRepository.findById(currentUser.getId())
                .orElseThrow(() -> new ResourceNotFoundException("User", "id", currentUser.getId()));

        // 2. Reject password change for third-party SSO accounts
        if (user.getAuthProvider() != AuthProvider.LOCAL) {
            throw new AppException("Password change is not supported for SSO accounts", HttpStatus.BAD_REQUEST);
        }

        // 3. Verify current password
        if (user.getPassword() == null || !passwordEncoder.matches(request.getOldPassword(), user.getPassword())) {
            throw new AppException("Current password is incorrect", HttpStatus.BAD_REQUEST);
        }

        // 4. Ensure new password is not identical to current password
        if (passwordEncoder.matches(request.getNewPassword(), user.getPassword())) {
            throw new AppException("New password cannot be the same as current password", HttpStatus.BAD_REQUEST);
        }

        // 5. Hash and update new password
        user.updatePassword(passwordEncoder.encode(request.getNewPassword()));
        userRepository.save(user);
        log.info("User {} successfully updated their password", user.getUsername());
    }

    @Override
    @Transactional
    @AuditLog(module = "AUTH", action = "SSO_LOGIN", logParams = false)
    public AuthResponse authenticateWithQuickBiteToken(String accessToken) {
        QuickBiteUserClaims claims = quickBiteTokenValidator.validateAndExtractClaims(accessToken);

        // 1. Look up user by ssoSubjectId (OpenIddict sub claim)
        Optional<User> userOpt = userRepository.findBySsoSubjectId(claims.getSub());
        User user;

        if (userOpt.isPresent()) {
            user = userOpt.get();
            // Sync user profile updates from QuickBite
            if (claims.getFullName() != null && !claims.getFullName().isBlank()) {
                user.setFullName(claims.getFullName());
            }
            if (claims.getEmail() != null && !claims.getEmail().isBlank() && !claims.getEmail().equals(user.getEmail())) {
                if (!userRepository.existsByEmailAndIdNot(claims.getEmail(), user.getId())) {
                    user.setEmail(claims.getEmail());
                }
            }
            // Update role if changed on QuickBite
            if (claims.getMappedRole() != null) {
                user.setRole(claims.getMappedRole());
            }
        } else {
            // 2. Check if a local user exists with the same email to link accounts
            Optional<User> localUserOpt = userRepository.findByEmail(claims.getEmail());
            if (localUserOpt.isPresent()) {
                user = localUserOpt.get();
                user.linkSso(claims.getSub());
                if (claims.getFullName() != null && !claims.getFullName().isBlank()) {
                    user.setFullName(claims.getFullName());
                }
                if (claims.getMappedRole() != null) {
                    user.setRole(claims.getMappedRole());
                }
                log.info("Linked existing local user {} (email: {}) with QuickBite SSO subjectId: {}",
                        user.getUsername(), user.getEmail(), claims.getSub());
            } else {
                // 3. Auto-provision a new user account for QuickBite user
                String baseUsername = claims.getUsername();
                if (baseUsername == null || baseUsername.isBlank()) {
                    baseUsername = "qb_" + (claims.getSub().length() > 8 ? claims.getSub().substring(0, 8) : claims.getSub());
                }
                String candidateUsername = baseUsername;
                int suffix = 1;
                while (userRepository.existsByUsername(candidateUsername)) {
                    candidateUsername = baseUsername + "_" + suffix++;
                }

                user = User.createSsoUser(
                        claims.getSub(),
                        candidateUsername,
                        claims.getEmail(),
                        claims.getFullName(),
                        claims.getMappedRole() != null ? claims.getMappedRole() : Role.STUDENT
                );
                log.info("Auto-provisioned new QuickTest user {} from QuickBite SSO (role: {})",
                        user.getUsername(), user.getRole());
            }
        }

        if (Boolean.FALSE.equals(user.getIsActive())) {
            throw new AppException("Your account has been deactivated. Please contact an administrator.", HttpStatus.FORBIDDEN);
        }

        user.recordLogin();
        User savedUser = userRepository.save(user);

        return issueAuthTokens(savedUser);
    }

    private AuthResponse issueAuthTokens(User user) {
        int tokenVersion = user.getTokenVersion() != null ? user.getTokenVersion() : 0;
        String familyId = java.util.UUID.randomUUID().toString();
        String refreshJti = java.util.UUID.randomUUID().toString();

        String token = jwtTokenProvider.generateToken(
                user.getId(),
                user.getUsername(),
                user.getEmail(),
                user.getRole().name(),
                tokenVersion
        );
        String refreshToken = jwtTokenProvider.generateRefreshToken(
                user.getId(),
                user.getUsername(),
                user.getEmail(),
                tokenVersion,
                familyId,
                refreshJti
        );

        if (tokenRevocationService != null) {
            tokenRevocationService.registerRefreshToken(
                    familyId, refreshJti, user.getId(), jwtTokenProvider.getRefreshExpirationMs());
        }

        return AuthResponse.builder()
                .accessToken(token)
                .tokenType("Bearer")
                .expiresIn(jwtTokenProvider.getExpirationMs())
                .refreshToken(refreshToken)
                .refreshExpiresIn(jwtTokenProvider.getRefreshExpirationMs())
                .userInfo(UserSummaryDto.fromEntity(user))
                .build();
    }

    @Override
    @Transactional
    @AuditLog(module = "AUTH", action = "SSO_CREDENTIAL_LOGIN", logParams = false)
    public AuthResponse loginWithQuickBiteCredentials(String username, String password) {
        Map<String, Object> tokenResponse = quickBiteTokenValidator.requestTokenByCredentials(username, password);
        String accessToken = (String) tokenResponse.get("access_token");

        if (accessToken == null || accessToken.isBlank()) {
            throw new AppException("Failed to obtain access token from QuickBite Identity Service", HttpStatus.UNAUTHORIZED);
        }

        return authenticateWithQuickBiteToken(accessToken);
    }

    @Override
    @Transactional
    @AuditLog(module = "AUTH", action = "SSO_CODE_LOGIN", logParams = false)
    public AuthResponse authenticateWithQuickBiteCode(String code, String redirectUri) {
        Map<String, Object> tokenResponse = quickBiteTokenValidator.requestTokenByAuthorizationCode(code, redirectUri);
        String accessToken = (String) tokenResponse.get("access_token");

        if (accessToken == null || accessToken.isBlank()) {
            throw new AppException("Failed to obtain access token from QuickBite Authorization Code", HttpStatus.UNAUTHORIZED);
        }

        return authenticateWithQuickBiteToken(accessToken);
    }
}
