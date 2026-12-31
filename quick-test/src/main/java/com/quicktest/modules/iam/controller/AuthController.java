package com.quicktest.modules.iam.controller;

import com.quicktest.core.common.ApiResponse;
import com.quicktest.core.exception.AppException;
import com.quicktest.core.security.AuthCookieService;
import com.quicktest.core.security.UserDetailsImpl;
import com.quicktest.modules.iam.dto.AuthResponse;
import com.quicktest.modules.iam.dto.ForgotPasswordRequest;
import com.quicktest.modules.iam.dto.GoogleTokenLoginRequest;
import com.quicktest.modules.iam.dto.LoginRequest;
import com.quicktest.modules.iam.dto.QuickBiteSsoLoginRequest;
import com.quicktest.modules.iam.dto.QuickBiteSsoTokenRequest;
import com.quicktest.modules.iam.dto.RefreshTokenRequest;
import com.quicktest.modules.iam.dto.RegisterRequest;
import com.quicktest.modules.iam.dto.ResetPasswordRequest;
import com.quicktest.modules.iam.dto.UpdatePasswordRequest;
import com.quicktest.modules.iam.dto.UpdateProfileRequest;
import com.quicktest.modules.iam.dto.UserSummaryDto;
import com.quicktest.modules.iam.service.AuthService;
import com.quicktest.modules.iam.service.PasswordResetService;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.util.StringUtils;
import org.springframework.web.bind.annotation.*;

/**
 * REST Controller exposing identity and access management endpoints.
 */
@RestController
@RequestMapping("/api/auth")
@RequiredArgsConstructor
public class AuthController {

    private final AuthService authService;
    private final AuthCookieService authCookieService;
    private final PasswordResetService passwordResetService;

    /**
     * Register a new user account.
     */
    @PostMapping("/register")
    public ResponseEntity<ApiResponse<AuthResponse>> register(
            @Valid @RequestBody RegisterRequest request,
            HttpServletResponse httpResponse) {
        AuthResponse response = authService.register(request);
        authCookieService.addAuthCookies(httpResponse, response);
        return ResponseEntity
                .status(HttpStatus.CREATED)
                .body(ApiResponse.success(response, "User registered successfully"));
    }

    /**
     * Authenticate an existing user and obtain an access token.
     */
    @PostMapping("/login")
    public ResponseEntity<ApiResponse<AuthResponse>> login(
            @Valid @RequestBody LoginRequest request,
            HttpServletResponse httpResponse) {
        AuthResponse response = authService.login(request);
        authCookieService.addAuthCookies(httpResponse, response);
        return ResponseEntity.ok(ApiResponse.success(response, "Login successful"));
    }

    /**
     * Authenticate or register an account via an existing QuickBite SSO Access Token.
     */
    @PostMapping("/sso/quickbite")
    public ResponseEntity<ApiResponse<AuthResponse>> authenticateQuickBiteToken(
            @Valid @RequestBody QuickBiteSsoTokenRequest request,
            HttpServletResponse httpResponse) {
        AuthResponse response = authService.authenticateWithQuickBiteToken(request.getAccessToken());
        authCookieService.addAuthCookies(httpResponse, response);
        return ResponseEntity.ok(ApiResponse.success(response, "QuickBite SSO authentication successful"));
    }

    /**
     * Authenticate using QuickBite credentials directly (OAuth2 Password Grant flow).
     */
    @PostMapping("/sso/quickbite/login")
    public ResponseEntity<ApiResponse<AuthResponse>> loginWithQuickBite(
            @Valid @RequestBody QuickBiteSsoLoginRequest request,
            HttpServletResponse httpResponse) {
        AuthResponse response = authService.loginWithQuickBiteCredentials(request.getUsername(), request.getPassword());
        authCookieService.addAuthCookies(httpResponse, response);
        return ResponseEntity.ok(ApiResponse.success(response, "QuickBite SSO login successful"));
    }

    /**
     * Authenticate using QuickBite OAuth2 Authorization Code flow (Redirect callback).
     */
    @PostMapping("/sso/quickbite/code")
    public ResponseEntity<ApiResponse<AuthResponse>> authenticateWithQuickBiteCode(
            @Valid @RequestBody com.quicktest.modules.iam.dto.QuickBiteSsoCodeRequest request,
            HttpServletResponse httpResponse) {
        AuthResponse response = authService.authenticateWithQuickBiteCode(
                request.getCode(), request.getRedirectUri(), request.getCodeVerifier());
        authCookieService.addAuthCookies(httpResponse, response);
        return ResponseEntity.ok(ApiResponse.success(response, "QuickBite SSO code exchange successful"));
    }

    /**
     * Authenticate using a Google ID Token or OAuth2 Access Token.
     */
    @PostMapping("/google")
    public ResponseEntity<ApiResponse<AuthResponse>> authenticateWithGoogleToken(
            @Valid @RequestBody GoogleTokenLoginRequest request,
            HttpServletResponse httpResponse) {
        AuthResponse response = authService.authenticateWithGoogleToken(request.getToken());
        authCookieService.addAuthCookies(httpResponse, response);
        return ResponseEntity.ok(ApiResponse.success(response, "Google authentication successful"));
    }

    /**
     * Get the profile details of the currently authenticated user.
     */
    @GetMapping("/me")
    public ResponseEntity<ApiResponse<UserSummaryDto>> getCurrentUser(@AuthenticationPrincipal UserDetailsImpl currentUser) {
        UserSummaryDto userProfile = authService.getCurrentUser(currentUser);
        return ResponseEntity.ok(ApiResponse.success(userProfile, "Profile retrieved successfully"));
    }

    /**
     * Refresh access and refresh tokens using request body or HttpOnly refresh cookie.
     */
    @PostMapping("/refresh")
    public ResponseEntity<ApiResponse<AuthResponse>> refreshToken(
            @RequestBody(required = false) RefreshTokenRequest request,
            HttpServletRequest httpRequest,
            HttpServletResponse httpResponse) {
        String refreshToken = (request != null && StringUtils.hasText(request.getRefreshToken()))
                ? request.getRefreshToken().trim()
                : authCookieService.extractRefreshToken(httpRequest);

        if (!StringUtils.hasText(refreshToken)) {
            throw new AppException("Refresh token is required", HttpStatus.BAD_REQUEST);
        }

        RefreshTokenRequest resolvedRequest = new RefreshTokenRequest();
        resolvedRequest.setRefreshToken(refreshToken);

        AuthResponse response = authService.refreshToken(resolvedRequest);
        authCookieService.addAuthCookies(httpResponse, response);
        return ResponseEntity.ok(ApiResponse.success(response, "Token refreshed successfully"));
    }

    /**
     * Logout, revoke current tokens (from header/body or HttpOnly cookies), and clear auth cookies.
     */
    @PostMapping("/logout")
    public ResponseEntity<ApiResponse<Void>> logout(
            @RequestHeader(value = "Authorization", required = false) String authHeader,
            @RequestBody(required = false) RefreshTokenRequest request,
            HttpServletRequest httpRequest,
            HttpServletResponse httpResponse) {
        String accessToken = (authHeader != null && authHeader.startsWith("Bearer "))
                ? authHeader.substring(7)
                : authCookieService.extractAccessToken(httpRequest);
        String refreshToken = (request != null && StringUtils.hasText(request.getRefreshToken()))
                ? request.getRefreshToken().trim()
                : authCookieService.extractRefreshToken(httpRequest);
        authService.logout(accessToken, refreshToken);
        authCookieService.clearAuthCookies(httpResponse);
        return ResponseEntity.ok(ApiResponse.success(null, "Logged out successfully"));
    }

    /**
     * Update profile details of the currently authenticated user.
     */
    @PutMapping("/profile")
    @PreAuthorize("isAuthenticated()")
    public ResponseEntity<ApiResponse<UserSummaryDto>> updateProfile(
            @AuthenticationPrincipal UserDetailsImpl currentUser,
            @Valid @RequestBody UpdateProfileRequest request) {
        UserSummaryDto userProfile = authService.updateProfile(currentUser, request);
        return ResponseEntity.ok(ApiResponse.success(userProfile, "Profile updated successfully"));
    }

    /**
     * Change password of the currently authenticated user and return refreshed auth tokens.
     */
    @PutMapping("/password")
    @PreAuthorize("isAuthenticated()")
    public ResponseEntity<ApiResponse<AuthResponse>> updatePassword(
            @AuthenticationPrincipal UserDetailsImpl currentUser,
            @Valid @RequestBody UpdatePasswordRequest request,
            HttpServletResponse httpResponse) {
        AuthResponse response = authService.updatePassword(currentUser, request);
        authCookieService.addAuthCookies(httpResponse, response);
        return ResponseEntity.ok(ApiResponse.success(response, "Password updated successfully"));
    }

    /**
     * Revoke all other active sessions and issue fresh auth cookies for the current device.
     */
    @PostMapping("/sessions/revoke-others")
    @PreAuthorize("isAuthenticated()")
    public ResponseEntity<ApiResponse<AuthResponse>> revokeOtherSessions(
            @AuthenticationPrincipal UserDetailsImpl currentUser,
            HttpServletResponse httpResponse) {
        AuthResponse response = authService.revokeOtherSessions(currentUser);
        authCookieService.addAuthCookies(httpResponse, response);
        return ResponseEntity.ok(ApiResponse.success(response, "Other sessions revoked successfully"));
    }

    /**
     * Initiate a password reset email without revealing whether the email is registered.
     */
    @PostMapping("/forgot-password")
    public ResponseEntity<ApiResponse<Void>> forgotPassword(@Valid @RequestBody ForgotPasswordRequest request) {
        passwordResetService.requestPasswordReset(request.getEmail());
        return ResponseEntity.ok(ApiResponse.success(
                null,
                "If an account with that email exists, password reset instructions have been sent."));
    }

    /**
     * Complete password reset using a valid one-time magic link token.
     */
    @PostMapping("/reset-password")
    public ResponseEntity<ApiResponse<Void>> resetPassword(@Valid @RequestBody ResetPasswordRequest request) {
        passwordResetService.resetPassword(request);
        return ResponseEntity.ok(ApiResponse.success(null, "Password has been reset successfully"));
    }
}
