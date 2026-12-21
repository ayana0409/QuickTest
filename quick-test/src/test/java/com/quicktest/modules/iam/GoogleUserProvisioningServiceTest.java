package com.quicktest.modules.iam;

import com.quicktest.core.exception.AppException;
import com.quicktest.core.security.google.GoogleUserClaims;
import com.quicktest.modules.iam.entity.AuthProvider;
import com.quicktest.modules.iam.entity.Role;
import com.quicktest.modules.iam.entity.User;
import com.quicktest.modules.iam.repository.UserRepository;
import com.quicktest.modules.iam.service.GoogleUserProvisioningService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;

import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/**
 * Unit tests for GoogleUserProvisioningService covering direct Google OAuth2 JIT provisioning,
 * Dual Login linking, teacher role preservation, and security guards.
 */
@ExtendWith(MockitoExtension.class)
class GoogleUserProvisioningServiceTest {

    @Mock
    private UserRepository userRepository;

    private GoogleUserProvisioningService provisioningService;

    @BeforeEach
    void setUp() {
        provisioningService = new GoogleUserProvisioningService(userRepository);
    }

    @Test
    @DisplayName("JIT provisioning: creates new STUDENT with GOOGLE provider and no local password")
    void resolveOrProvision_NewGoogleUser_ShouldCreateStudent() {
        GoogleUserClaims claims = GoogleUserClaims.builder()
                .sub("google-sub-001")
                .email("new.student@example.com")
                .emailVerified(true)
                .fullName("New Student")
                .build();

        when(userRepository.findByGoogleSubjectId("google-sub-001")).thenReturn(Optional.empty());
        when(userRepository.findByEmail("new.student@example.com")).thenReturn(Optional.empty());
        when(userRepository.existsByUsername("new_student")).thenReturn(false);
        when(userRepository.save(any(User.class))).thenAnswer(inv -> inv.getArgument(0));

        User result = provisioningService.resolveOrProvisionGoogleUser(claims);

        assertThat(result.getRole()).isEqualTo(Role.STUDENT);
        assertThat(result.isGoogleLinked()).isTrue();
        assertThat(result.getGoogleSubjectId()).isEqualTo("google-sub-001");
        assertThat(result.hasLocalPassword()).isFalse();
        assertThat(result.getAuthProvider()).isEqualTo(AuthProvider.GOOGLE);
        assertThat(result.getFullName()).isEqualTo("New Student");
    }

    @Test
    @DisplayName("Verified email linking: preserves local password, TEACHER role, and custom fullName")
    void resolveOrProvision_ExistingLocalTeacher_ShouldPreservePasswordRoleAndCustomName() {
        User localTeacher = User.createLocalUser("teacher_1", "teacher@example.com", "encoded-pass", "Custom Teacher Name", Role.TEACHER);
        localTeacher.setId(UUID.randomUUID());

        GoogleUserClaims claims = GoogleUserClaims.builder()
                .sub("google-sub-teacher")
                .email("teacher@example.com")
                .emailVerified(true)
                .fullName("Google Display Name")
                .build();

        when(userRepository.findByGoogleSubjectId("google-sub-teacher")).thenReturn(Optional.empty());
        when(userRepository.findByEmail("teacher@example.com")).thenReturn(Optional.of(localTeacher));
        when(userRepository.save(any(User.class))).thenAnswer(inv -> inv.getArgument(0));

        User result = provisioningService.resolveOrProvisionGoogleUser(claims);

        assertThat(result.isGoogleLinked()).isTrue();
        assertThat(result.hasLocalPassword()).isTrue();
        assertThat(result.getPassword()).isEqualTo("encoded-pass");
        assertThat(result.getAuthProvider()).isEqualTo(AuthProvider.LOCAL);
        assertThat(result.getRole()).isEqualTo(Role.TEACHER);
        assertThat(result.getFullName()).isEqualTo("Custom Teacher Name");
    }

    @Test
    @DisplayName("Verified email linking on SSO user: keeps ssoSubjectId and QUICK_BITE_SSO provider")
    void resolveOrProvision_ExistingSsoUser_ShouldPreserveSsoLink() {
        User ssoUser = User.createSsoUser("qb-sub-1", "qb_user", "qb@example.com", "qb_user", Role.STUDENT);
        ssoUser.setId(UUID.randomUUID());

        GoogleUserClaims claims = GoogleUserClaims.builder()
                .sub("google-sub-qb")
                .email("qb@example.com")
                .emailVerified(true)
                .fullName("QB User")
                .build();

        when(userRepository.findByGoogleSubjectId("google-sub-qb")).thenReturn(Optional.empty());
        when(userRepository.findByEmail("qb@example.com")).thenReturn(Optional.of(ssoUser));
        when(userRepository.save(any(User.class))).thenAnswer(inv -> inv.getArgument(0));

        User result = provisioningService.resolveOrProvisionGoogleUser(claims);

        assertThat(result.isGoogleLinked()).isTrue();
        assertThat(result.isSsoLinked()).isTrue();
        assertThat(result.getSsoSubjectId()).isEqualTo("qb-sub-1");
        assertThat(result.getAuthProvider()).isEqualTo(AuthProvider.QUICK_BITE_SSO);
        assertThat(result.getFullName()).isEqualTo("QB User");
    }

    @Test
    @DisplayName("Unverified email linking: throws 409 CONFLICT when email matches existing account")
    void resolveOrProvision_UnverifiedEmail_ShouldThrowConflict() {
        User localUser = User.createLocalUser("bob", "bob@example.com", "encoded-pass", "Bob", Role.STUDENT);

        GoogleUserClaims claims = GoogleUserClaims.builder()
                .sub("google-sub-bob")
                .email("bob@example.com")
                .emailVerified(false)
                .fullName("Bob")
                .build();

        when(userRepository.findByGoogleSubjectId("google-sub-bob")).thenReturn(Optional.empty());
        when(userRepository.findByEmail("bob@example.com")).thenReturn(Optional.of(localUser));

        assertThatThrownBy(() -> provisioningService.resolveOrProvisionGoogleUser(claims))
                .isInstanceOf(AppException.class)
                .satisfies(ex -> assertThat(((AppException) ex).getStatus()).isEqualTo(HttpStatus.CONFLICT));
    }

    @Test
    @DisplayName("ADMIN linking protection: throws 403 FORBIDDEN when email belongs to ADMIN")
    void resolveOrProvision_AdminEmail_ShouldThrowForbidden() {
        User adminUser = User.createLocalUser("admin", "admin@example.com", "encoded-pass", "Admin", Role.ADMIN);

        GoogleUserClaims claims = GoogleUserClaims.builder()
                .sub("google-sub-admin")
                .email("admin@example.com")
                .emailVerified(true)
                .fullName("Admin")
                .build();

        when(userRepository.findByGoogleSubjectId("google-sub-admin")).thenReturn(Optional.empty());
        when(userRepository.findByEmail("admin@example.com")).thenReturn(Optional.of(adminUser));

        assertThatThrownBy(() -> provisioningService.resolveOrProvisionGoogleUser(claims))
                .isInstanceOf(AppException.class)
                .satisfies(ex -> assertThat(((AppException) ex).getStatus()).isEqualTo(HttpStatus.FORBIDDEN));
    }

    @Test
    @DisplayName("Returning Google user: preserves TEACHER role and custom fullName")
    void resolveOrProvision_ReturningGoogleTeacher_ShouldPreserveRoleAndCustomName() {
        User existingGoogleTeacher = User.createGoogleUser("google-sub-t", "t_gg", "t@example.com", "My Teacher Name", Role.TEACHER);
        existingGoogleTeacher.setId(UUID.randomUUID());

        GoogleUserClaims claims = GoogleUserClaims.builder()
                .sub("google-sub-t")
                .email("t@example.com")
                .emailVerified(true)
                .fullName("Google Changed Name")
                .build();

        when(userRepository.findByGoogleSubjectId("google-sub-t")).thenReturn(Optional.of(existingGoogleTeacher));
        when(userRepository.save(any(User.class))).thenAnswer(inv -> inv.getArgument(0));

        User result = provisioningService.resolveOrProvisionGoogleUser(claims);

        assertThat(result.getRole()).isEqualTo(Role.TEACHER);
        assertThat(result.getFullName()).isEqualTo("My Teacher Name");
        verify(userRepository).save(existingGoogleTeacher);
    }

    @Test
    @DisplayName("Username collision: appends numeric suffix when derived username already exists")
    void resolveOrProvision_UsernameCollision_ShouldAppendSuffix() {
        GoogleUserClaims claims = GoogleUserClaims.builder()
                .sub("google-sub-dup")
                .email("alex@example.com")
                .emailVerified(true)
                .fullName("Alex")
                .build();

        when(userRepository.findByGoogleSubjectId("google-sub-dup")).thenReturn(Optional.empty());
        when(userRepository.findByEmail("alex@example.com")).thenReturn(Optional.empty());
        when(userRepository.existsByUsername("alex")).thenReturn(true);
        when(userRepository.existsByUsername("alex_1")).thenReturn(false);
        when(userRepository.save(any(User.class))).thenAnswer(inv -> inv.getArgument(0));

        User result = provisioningService.resolveOrProvisionGoogleUser(claims);

        assertThat(result.getUsername()).isEqualTo("alex_1");
    }
}
