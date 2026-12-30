package com.quicktest.modules.iam;

import com.quicktest.core.exception.AppException;
import com.quicktest.core.security.JwtTokenProvider;
import com.quicktest.core.security.TokenRevocationService;
import com.quicktest.core.security.UserDetailsImpl;
import com.quicktest.modules.iam.dto.AuthResponse;
import com.quicktest.modules.iam.dto.LoginRequest;
import com.quicktest.modules.iam.dto.UpdatePasswordRequest;
import com.quicktest.modules.iam.dto.UpdateProfileRequest;
import com.quicktest.modules.iam.dto.UserSummaryDto;
import com.quicktest.modules.iam.entity.AuthProvider;
import com.quicktest.modules.iam.entity.Role;
import com.quicktest.modules.iam.entity.User;
import com.quicktest.modules.iam.repository.UserRepository;
import com.quicktest.modules.iam.service.AuthServiceImpl;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.security.crypto.password.PasswordEncoder;

import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

/**
 * Unit tests for AuthServiceImpl focusing on profile update and password change logic.
 */
@ExtendWith(MockitoExtension.class)
class AuthServiceImplTest {

    @Mock
    private UserRepository userRepository;

    @Mock
    private PasswordEncoder passwordEncoder;

    @Mock
    private AuthenticationManager authenticationManager;

    @Mock
    private JwtTokenProvider jwtTokenProvider;

    @Mock
    private TokenRevocationService tokenRevocationService;

    @InjectMocks
    private AuthServiceImpl authService;

    private UUID userId;
    private UserDetailsImpl userPrincipal;
    private User localUser;
    private User ssoUser;

    @BeforeEach
    void setUp() {
        userId = UUID.randomUUID();

        userPrincipal = UserDetailsImpl.builder()
                .id(userId)
                .username("teacher1")
                .email("teacher1@quicktest.com")
                .role(Role.TEACHER)
                .isActive(true)
                .build();

        localUser = User.builder()
                .id(userId)
                .username("teacher1")
                .email("teacher1@quicktest.com")
                .password("encoded_old_password")
                .fullName("Teacher One")
                .role(Role.TEACHER)
                .authProvider(AuthProvider.LOCAL)
                .isActive(true)
                .build();

        ssoUser = User.builder()
                .id(userId)
                .ssoSubjectId("sso-sub-123")
                .username("sso_user")
                .email("sso@google.com")
                .password(null)
                .fullName("SSO User")
                .role(Role.TEACHER)
                .authProvider(AuthProvider.QUICK_BITE_SSO)
                .isActive(true)
                .build();
    }

    @Test
    @DisplayName("updateProfile: Should successfully update full name")
    void updateProfile_Success() {
        UpdateProfileRequest request = new UpdateProfileRequest("New Full Name");
        when(userRepository.findById(userId)).thenReturn(Optional.of(localUser));
        when(userRepository.save(any(User.class))).thenAnswer(invocation -> invocation.getArgument(0));

        UserSummaryDto result = authService.updateProfile(userPrincipal, request);

        assertThat(result).isNotNull();
        assertThat(result.getFullName()).isEqualTo("New Full Name");
        verify(userRepository).save(localUser);
    }

    @Test
    @DisplayName("updateProfile: Should throw UNAUTHORIZED when principal is null")
    void updateProfile_ThrowsWhenNullPrincipal() {
        UpdateProfileRequest request = new UpdateProfileRequest("New Full Name");

        assertThatThrownBy(() -> authService.updateProfile(null, request))
                .isInstanceOf(AppException.class)
                .hasMessageContaining("User is not authenticated");
    }

    @Test
    @DisplayName("updatePassword: Should successfully change password for local user and return fresh tokens")
    void updatePassword_Success() {
        UpdatePasswordRequest request = new UpdatePasswordRequest("currentPass123", "newPass456", "newPass456");

        when(userRepository.findById(userId)).thenReturn(Optional.of(localUser));
        when(passwordEncoder.matches("currentPass123", "encoded_old_password")).thenReturn(true);
        when(passwordEncoder.matches("newPass456", "encoded_old_password")).thenReturn(false);
        when(passwordEncoder.encode("newPass456")).thenReturn("encoded_new_password");
        when(userRepository.save(any(User.class))).thenAnswer(invocation -> invocation.getArgument(0));
        when(jwtTokenProvider.generateToken(any(), any(), any(), any(), anyInt())).thenReturn("fresh-access");
        when(jwtTokenProvider.generateRefreshToken(any(), any(), any(), anyInt(), any(), any())).thenReturn("fresh-refresh");
        when(jwtTokenProvider.getExpirationMs()).thenReturn(86400000L);
        when(jwtTokenProvider.getRefreshExpirationMs()).thenReturn(604800000L);

        AuthResponse response = authService.updatePassword(userPrincipal, request);

        assertThat(localUser.getPassword()).isEqualTo("encoded_new_password");
        assertThat(response).isNotNull();
        assertThat(response.getAccessToken()).isEqualTo("fresh-access");
        assertThat(response.getRefreshToken()).isEqualTo("fresh-refresh");
        assertThat(response.getUserInfo().isHasPassword()).isTrue();
        verify(userRepository).save(localUser);
    }

    @Test
    @DisplayName("updatePassword: Should throw BAD_REQUEST when confirmation password does not match")
    void updatePassword_ThrowsWhenConfirmPasswordMismatch() {
        UpdatePasswordRequest request = new UpdatePasswordRequest("currentPass123", "newPass456", "differentPass");

        assertThatThrownBy(() -> authService.updatePassword(userPrincipal, request))
                .isInstanceOf(AppException.class)
                .hasMessageContaining("New password and confirm password do not match");

        verify(userRepository, never()).save(any());
    }

    @Test
    @DisplayName("updatePassword: Should initialize local password for SSO-only user without oldPassword and issue fresh tokens")
    void updatePassword_InitializesPasswordForSsoOnlyUser() {
        UpdatePasswordRequest request = new UpdatePasswordRequest(null, "newPass456", "newPass456");
        when(userRepository.findById(userId)).thenReturn(Optional.of(ssoUser));
        when(passwordEncoder.encode("newPass456")).thenReturn("encoded_initial_password");
        when(userRepository.save(any(User.class))).thenAnswer(invocation -> invocation.getArgument(0));
        when(jwtTokenProvider.generateToken(any(), any(), any(), any(), anyInt())).thenReturn("initial-access");
        when(jwtTokenProvider.generateRefreshToken(any(), any(), any(), anyInt(), any(), any())).thenReturn("initial-refresh");
        when(jwtTokenProvider.getExpirationMs()).thenReturn(86400000L);
        when(jwtTokenProvider.getRefreshExpirationMs()).thenReturn(604800000L);

        AuthResponse response = authService.updatePassword(userPrincipal, request);

        assertThat(ssoUser.hasLocalPassword()).isTrue();
        assertThat(ssoUser.getPassword()).isEqualTo("encoded_initial_password");
        assertThat(ssoUser.getTokenVersion()).isEqualTo(1);
        assertThat(response).isNotNull();
        assertThat(response.getAccessToken()).isEqualTo("initial-access");
        assertThat(response.getUserInfo().isHasPassword()).isTrue();
        verify(userRepository).save(ssoUser);
    }

    @Test
    @DisplayName("updatePassword: Should throw BAD_REQUEST when oldPassword is blank for local user")
    void updatePassword_ThrowsWhenOldPasswordBlankForLocalUser() {
        UpdatePasswordRequest request = new UpdatePasswordRequest("   ", "newPass456", "newPass456");
        when(userRepository.findById(userId)).thenReturn(Optional.of(localUser));

        assertThatThrownBy(() -> authService.updatePassword(userPrincipal, request))
                .isInstanceOf(AppException.class)
                .hasMessageContaining("Current password is required");

        verify(userRepository, never()).save(any());
    }

    @Test
    @DisplayName("updatePassword: Should allow Dual Login user to change password with valid oldPassword")
    void updatePassword_SuccessForDualLoginUser() {
        localUser.linkSso("sub-dual-1");
        UpdatePasswordRequest request = new UpdatePasswordRequest("currentPass123", "newPass456", "newPass456");

        when(userRepository.findById(userId)).thenReturn(Optional.of(localUser));
        when(passwordEncoder.matches("currentPass123", "encoded_old_password")).thenReturn(true);
        when(passwordEncoder.matches("newPass456", "encoded_old_password")).thenReturn(false);
        when(passwordEncoder.encode("newPass456")).thenReturn("encoded_new_password");
        when(userRepository.save(any(User.class))).thenAnswer(invocation -> invocation.getArgument(0));
        when(jwtTokenProvider.generateToken(any(), any(), any(), any(), anyInt())).thenReturn("dual-access");
        when(jwtTokenProvider.generateRefreshToken(any(), any(), any(), anyInt(), any(), any())).thenReturn("dual-refresh");
        when(jwtTokenProvider.getExpirationMs()).thenReturn(86400000L);
        when(jwtTokenProvider.getRefreshExpirationMs()).thenReturn(604800000L);

        AuthResponse response = authService.updatePassword(userPrincipal, request);

        assertThat(localUser.getPassword()).isEqualTo("encoded_new_password");
        assertThat(localUser.isSsoLinked()).isTrue();
        assertThat(response).isNotNull();
        assertThat(response.getAccessToken()).isEqualTo("dual-access");
        verify(userRepository).save(localUser);
    }

    @Test
    @DisplayName("login: Should throw UNAUTHORIZED with generic message for SSO-only user without local password")
    void login_ThrowsUnauthorizedWithGenericMessageForSsoOnlyUserWithoutLocalPassword() {
        LoginRequest request = new LoginRequest("sso_user", "anyPass123");
        when(userRepository.findByUsernameOrEmail("sso_user")).thenReturn(Optional.of(ssoUser));

        assertThatThrownBy(() -> authService.login(request))
                .isInstanceOf(AppException.class)
                .satisfies(ex -> {
                    AppException appEx = (AppException) ex;
                    assertThat(appEx.getStatus()).isEqualTo(HttpStatus.UNAUTHORIZED);
                    assertThat(appEx.getMessage()).isEqualTo("Invalid username or password");
                });

        verifyNoInteractions(authenticationManager);
    }

    @Test
    @DisplayName("login: Should succeed for SSO user after initializing local password")
    void login_SuccessForSsoUserWithInitializedLocalPassword() {
        ssoUser.setInitialPassword("encoded_initial_password");
        LoginRequest request = new LoginRequest("sso_user", "rawPass123");

        UserDetailsImpl principal = UserDetailsImpl.build(ssoUser);
        Authentication auth = new UsernamePasswordAuthenticationToken(principal, null, principal.getAuthorities());

        when(userRepository.findByUsernameOrEmail("sso_user")).thenReturn(Optional.of(ssoUser));
        when(authenticationManager.authenticate(any())).thenReturn(auth);
        when(userRepository.findById(userId)).thenReturn(Optional.of(ssoUser));
        when(jwtTokenProvider.generateToken(any(), any(), any(), any(), anyInt())).thenReturn("jwt-access");
        when(jwtTokenProvider.generateRefreshToken(any(), any(), any(), anyInt(), any(), any())).thenReturn("jwt-refresh");
        when(jwtTokenProvider.getExpirationMs()).thenReturn(86400000L);
        when(jwtTokenProvider.getRefreshExpirationMs()).thenReturn(604800000L);

        AuthResponse response = authService.login(request);

        assertThat(response).isNotNull();
        assertThat(response.getAccessToken()).isEqualTo("jwt-access");
        assertThat(response.getUserInfo().isHasPassword()).isTrue();
        assertThat(response.getUserInfo().isSsoLinked()).isTrue();
        verify(userRepository).save(ssoUser);
    }

    @Test
    @DisplayName("updatePassword: Should throw BAD_REQUEST when current password is incorrect")
    void updatePassword_ThrowsWhenOldPasswordIncorrect() {
        UpdatePasswordRequest request = new UpdatePasswordRequest("wrongOldPass", "newPass456", "newPass456");
        when(userRepository.findById(userId)).thenReturn(Optional.of(localUser));
        when(passwordEncoder.matches("wrongOldPass", "encoded_old_password")).thenReturn(false);

        assertThatThrownBy(() -> authService.updatePassword(userPrincipal, request))
                .isInstanceOf(AppException.class)
                .hasMessageContaining("Current password is incorrect");

        verify(userRepository, never()).save(any());
    }

    @Test
    @DisplayName("updatePassword: Should throw BAD_REQUEST when new password is same as current password")
    void updatePassword_ThrowsWhenNewPasswordSameAsOld() {
        UpdatePasswordRequest request = new UpdatePasswordRequest("currentPass123", "currentPass123", "currentPass123");
        when(userRepository.findById(userId)).thenReturn(Optional.of(localUser));
        when(passwordEncoder.matches("currentPass123", "encoded_old_password")).thenReturn(true);

        assertThatThrownBy(() -> authService.updatePassword(userPrincipal, request))
                .isInstanceOf(AppException.class)
                .hasMessageContaining("New password cannot be the same as current password");

        verify(userRepository, never()).save(any());
    }

    @Test
    @DisplayName("revokeOtherSessions: Should increment tokenVersion and issue fresh tokens for current device")
    void revokeOtherSessions_IncrementsTokenVersionAndIssuesFreshTokens() {
        when(userRepository.findById(userId)).thenReturn(Optional.of(localUser));
        when(userRepository.save(any(User.class))).thenAnswer(invocation -> invocation.getArgument(0));
        when(jwtTokenProvider.generateToken(any(), any(), any(), any(), anyInt())).thenReturn("revoked-fresh-access");
        when(jwtTokenProvider.generateRefreshToken(any(), any(), any(), anyInt(), any(), any())).thenReturn("revoked-fresh-refresh");
        when(jwtTokenProvider.getExpirationMs()).thenReturn(86400000L);
        when(jwtTokenProvider.getRefreshExpirationMs()).thenReturn(604800000L);

        AuthResponse response = authService.revokeOtherSessions(userPrincipal);

        assertThat(localUser.getTokenVersion()).isEqualTo(1);
        assertThat(response).isNotNull();
        assertThat(response.getAccessToken()).isEqualTo("revoked-fresh-access");
        assertThat(response.getRefreshToken()).isEqualTo("revoked-fresh-refresh");
        verify(userRepository).save(localUser);
    }

    @Test
    @DisplayName("revokeOtherSessions: Should throw UNAUTHORIZED when principal is null")
    void revokeOtherSessions_ThrowsWhenNullPrincipal() {
        assertThatThrownBy(() -> authService.revokeOtherSessions(null))
                .isInstanceOf(AppException.class)
                .satisfies(ex -> assertThat(((AppException) ex).getStatus()).isEqualTo(HttpStatus.UNAUTHORIZED));

        verify(userRepository, never()).save(any());
    }
}
