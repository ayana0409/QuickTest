package com.quicktest.modules.iam.service;

import com.quicktest.core.security.UserDetailsImpl;
import com.quicktest.modules.iam.dto.AuthResponse;
import com.quicktest.modules.iam.dto.LoginRequest;
import com.quicktest.modules.iam.dto.RegisterRequest;
import com.quicktest.modules.iam.dto.UserSummaryDto;

/**
 * Application service interface for authentication and identity management operations.
 */
public interface AuthService {

    /**
     * Register a new user account with LOCAL auth provider.
     */
    AuthResponse register(RegisterRequest request);

    /**
     * Authenticate an existing user with username/email and password.
     */
    AuthResponse login(LoginRequest request);

    /**
     * Retrieve the user profile summary of the currently authenticated user.
     */
    UserSummaryDto getCurrentUser(UserDetailsImpl currentUser);

    /**
     * Refresh access and refresh tokens using a valid refresh token.
     */
    AuthResponse refreshToken(com.quicktest.modules.iam.dto.RefreshTokenRequest request);

    /**
     * Revoke the current access token and optional refresh token family on logout.
     */
    default void logout(String accessToken, String refreshToken) {}

    /**
     * Update profile details for the currently authenticated user.
     */
    UserSummaryDto updateProfile(UserDetailsImpl currentUser, com.quicktest.modules.iam.dto.UpdateProfileRequest request);

    /**
     * Update password for the currently authenticated user and issue fresh auth tokens.
     */
    AuthResponse updatePassword(UserDetailsImpl currentUser, com.quicktest.modules.iam.dto.UpdatePasswordRequest request);

    /**
     * Authenticate or register an account via an existing QuickBite SSO Access Token.
     */
    AuthResponse authenticateWithQuickBiteToken(String accessToken);

    /**
     * Authenticate using QuickBite credentials directly (Password Grant flow).
     */
    AuthResponse loginWithQuickBiteCredentials(String username, String password);

    /**
     * Authenticate using QuickBite OAuth2 Authorization Code flow.
     */
    AuthResponse authenticateWithQuickBiteCode(String code, String redirectUri);

    /**
     * Authenticate using QuickBite OAuth2 Authorization Code flow with optional PKCE code_verifier.
     */
    default AuthResponse authenticateWithQuickBiteCode(String code, String redirectUri, String codeVerifier) {
        return authenticateWithQuickBiteCode(code, redirectUri);
    }

    /**
     * Authenticate using a Google ID Token or OAuth2 Access Token.
     */
    AuthResponse authenticateWithGoogleToken(String token);

    /**
     * Invalidate all other active sessions by incrementing tokenVersion and issuing fresh tokens for the current device.
     */
    AuthResponse revokeOtherSessions(UserDetailsImpl currentUser);
}
