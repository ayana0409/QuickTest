package com.quicktest.modules.iam;

import com.quicktest.core.exception.AppException;
import com.quicktest.core.security.sso.QuickBiteUserClaims;
import com.quicktest.modules.iam.entity.AuthProvider;
import com.quicktest.modules.iam.entity.Role;
import com.quicktest.modules.iam.entity.User;
import com.quicktest.modules.iam.repository.UserRepository;
import com.quicktest.modules.iam.service.SsoUserProvisioningService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

/**
 * Unit tests for SsoUserProvisioningService covering Dual Login linking,
 * role demotion protection, and profile name preservation in Stage 2.
 */
@ExtendWith(MockitoExtension.class)
class SsoUserProvisioningServiceTest {

    @Mock
    private UserRepository userRepository;

    private SsoUserProvisioningService provisioningService;

    @BeforeEach
    void setUp() {
        provisioningService = new SsoUserProvisioningService(userRepository);
    }

    @Test
    @DisplayName("JIT provisioning: creates new STUDENT without local password when user does not exist")
    void resolveOrProvision_NewUser_ShouldCreateSsoStudent() {
        QuickBiteUserClaims claims = QuickBiteUserClaims.builder()
                .sub("sub-new-1")
                .username("new_student")
                .email("new.student@example.com")
                .emailVerified(true)
                .fullName("New Student")
                .rawRoles(List.of("customer"))
                .mappedRole(Role.STUDENT)
                .build();

        when(userRepository.findBySsoSubjectId("sub-new-1")).thenReturn(Optional.empty());
        when(userRepository.findByEmail("new.student@example.com")).thenReturn(Optional.empty());
        when(userRepository.existsByUsername("new_student")).thenReturn(false);
        when(userRepository.save(any(User.class))).thenAnswer(inv -> inv.getArgument(0));

        User result = provisioningService.resolveOrProvisionSsoUser(claims);

        assertThat(result.getRole()).isEqualTo(Role.STUDENT);
        assertThat(result.isSsoLinked()).isTrue();
        assertThat(result.hasLocalPassword()).isFalse();
        assertThat(result.getAuthProvider()).isEqualTo(AuthProvider.QUICK_BITE_SSO);
        assertThat(result.getFullName()).isEqualTo("New Student");
    }

    @Test
    @DisplayName("Verified email linking: preserves local password, LOCAL provider, and custom fullName")
    void resolveOrProvision_ExistingLocalUserWithVerifiedEmail_ShouldPreservePasswordAndCustomName() {
        User localUser = User.createLocalUser("local_teacher", "teacher@example.com", "encoded-pass", "Custom Name", Role.TEACHER);
        localUser.setId(UUID.randomUUID());

        QuickBiteUserClaims claims = QuickBiteUserClaims.builder()
                .sub("sub-linked-1")
                .username("google_alias")
                .email("teacher@example.com")
                .emailVerified(true)
                .fullName("Google Profile Name")
                .mappedRole(Role.STUDENT)
                .build();

        when(userRepository.findBySsoSubjectId("sub-linked-1")).thenReturn(Optional.empty());
        when(userRepository.findByEmail("teacher@example.com")).thenReturn(Optional.of(localUser));
        when(userRepository.save(any(User.class))).thenAnswer(inv -> inv.getArgument(0));

        User result = provisioningService.resolveOrProvisionSsoUser(claims);

        assertThat(result.isSsoLinked()).isTrue();
        assertThat(result.getSsoSubjectId()).isEqualTo("sub-linked-1");
        assertThat(result.hasLocalPassword()).isTrue();
        assertThat(result.getPassword()).isEqualTo("encoded-pass");
        assertThat(result.getAuthProvider()).isEqualTo(AuthProvider.LOCAL);
        assertThat(result.getFullName()).isEqualTo("Custom Name");
        assertThat(result.getRole()).isEqualTo(Role.TEACHER);
    }

    @Test
    @DisplayName("Verified email linking: fills fullName from claims when current fullName matches username")
    void resolveOrProvision_ExistingLocalUserWithDefaultName_ShouldFillFullName() {
        User localUser = User.createLocalUser("alice_1", "alice@example.com", "encoded-pass", "alice_1", Role.STUDENT);
        localUser.setId(UUID.randomUUID());

        QuickBiteUserClaims claims = QuickBiteUserClaims.builder()
                .sub("sub-alice")
                .username("alice_1")
                .email("alice@example.com")
                .emailVerified(true)
                .fullName("Alice Nguyen")
                .mappedRole(Role.STUDENT)
                .build();

        when(userRepository.findBySsoSubjectId("sub-alice")).thenReturn(Optional.empty());
        when(userRepository.findByEmail("alice@example.com")).thenReturn(Optional.of(localUser));
        when(userRepository.save(any(User.class))).thenAnswer(inv -> inv.getArgument(0));

        User result = provisioningService.resolveOrProvisionSsoUser(claims);

        assertThat(result.getFullName()).isEqualTo("Alice Nguyen");
    }

    @Test
    @DisplayName("Unverified email linking: throws 409 CONFLICT when email matches local account")
    void resolveOrProvision_UnverifiedEmail_ShouldThrowConflict() {
        User localUser = User.createLocalUser("bob", "bob@example.com", "encoded-pass", "Bob", Role.STUDENT);

        QuickBiteUserClaims claims = QuickBiteUserClaims.builder()
                .sub("sub-bob")
                .username("bob")
                .email("bob@example.com")
                .emailVerified(false)
                .fullName("Bob")
                .mappedRole(Role.STUDENT)
                .build();

        when(userRepository.findBySsoSubjectId("sub-bob")).thenReturn(Optional.empty());
        when(userRepository.findByEmail("bob@example.com")).thenReturn(Optional.of(localUser));

        assertThatThrownBy(() -> provisioningService.resolveOrProvisionSsoUser(claims))
                .isInstanceOf(AppException.class)
                .satisfies(ex -> assertThat(((AppException) ex).getStatus()).isEqualTo(HttpStatus.CONFLICT));
    }

    @Test
    @DisplayName("ADMIN linking protection: throws 403 FORBIDDEN when email belongs to ADMIN")
    void resolveOrProvision_AdminEmail_ShouldThrowForbidden() {
        User adminUser = User.createLocalUser("admin", "admin@example.com", "encoded-pass", "Admin", Role.ADMIN);

        QuickBiteUserClaims claims = QuickBiteUserClaims.builder()
                .sub("sub-admin")
                .username("admin")
                .email("admin@example.com")
                .emailVerified(true)
                .fullName("Admin")
                .mappedRole(Role.STUDENT)
                .build();

        when(userRepository.findBySsoSubjectId("sub-admin")).thenReturn(Optional.empty());
        when(userRepository.findByEmail("admin@example.com")).thenReturn(Optional.of(adminUser));

        assertThatThrownBy(() -> provisioningService.resolveOrProvisionSsoUser(claims))
                .isInstanceOf(AppException.class)
                .satisfies(ex -> assertThat(((AppException) ex).getStatus()).isEqualTo(HttpStatus.FORBIDDEN));
    }

    @Test
    @DisplayName("Role demotion protection: existing TEACHER keeps TEACHER role when SSO returns STUDENT")
    void resolveOrProvision_ExistingTeacherWithStudentClaim_ShouldNotDemote() {
        User existingTeacher = User.createSsoUser("sub-teacher", "teacher_sso", "t@example.com", "Teacher", Role.TEACHER);
        existingTeacher.setId(UUID.randomUUID());

        QuickBiteUserClaims claims = QuickBiteUserClaims.builder()
                .sub("sub-teacher")
                .username("teacher_sso")
                .email("t@example.com")
                .emailVerified(true)
                .fullName("Updated Remote Name")
                .mappedRole(Role.STUDENT)
                .build();

        when(userRepository.findBySsoSubjectId("sub-teacher")).thenReturn(Optional.of(existingTeacher));
        when(userRepository.save(any(User.class))).thenAnswer(inv -> inv.getArgument(0));

        User result = provisioningService.resolveOrProvisionSsoUser(claims);

        assertThat(result.getRole()).isEqualTo(Role.TEACHER);
        assertThat(result.getFullName()).isEqualTo("Teacher");
        verify(userRepository).save(existingTeacher);
    }

    @Test
    @DisplayName("Role promotion: existing STUDENT is promoted to TEACHER when SSO returns TEACHER")
    void resolveOrProvision_ExistingStudentWithTeacherClaim_ShouldPromoteToTeacher() {
        User existingStudent = User.createSsoUser("sub-stu", "student_sso", "s@example.com", "Student", Role.STUDENT);
        existingStudent.setId(UUID.randomUUID());

        QuickBiteUserClaims claims = QuickBiteUserClaims.builder()
                .sub("sub-stu")
                .username("student_sso")
                .email("s@example.com")
                .emailVerified(true)
                .fullName("Student")
                .mappedRole(Role.TEACHER)
                .build();

        when(userRepository.findBySsoSubjectId("sub-stu")).thenReturn(Optional.of(existingStudent));
        when(userRepository.save(any(User.class))).thenAnswer(inv -> inv.getArgument(0));

        User result = provisioningService.resolveOrProvisionSsoUser(claims);

        assertThat(result.getRole()).isEqualTo(Role.TEACHER);
    }

    @Test
    @DisplayName("ADMIN role protection: never promotes STUDENT to ADMIN or demotes ADMIN to STUDENT")
    void resolveOrProvision_AdminRoleChanges_ShouldBeIgnored() {
        User student = User.createSsoUser("sub-s", "stu", "stu@example.com", "Stu", Role.STUDENT);
        student.setId(UUID.randomUUID());
        User admin = User.createSsoUser("sub-a", "adm", "adm@example.com", "Adm", Role.ADMIN);
        admin.setId(UUID.randomUUID());

        QuickBiteUserClaims adminClaim = QuickBiteUserClaims.builder()
                .sub("sub-s")
                .email("stu@example.com")
                .emailVerified(true)
                .mappedRole(Role.ADMIN)
                .build();
        QuickBiteUserClaims studentClaim = QuickBiteUserClaims.builder()
                .sub("sub-a")
                .email("adm@example.com")
                .emailVerified(true)
                .mappedRole(Role.STUDENT)
                .build();

        when(userRepository.findBySsoSubjectId("sub-s")).thenReturn(Optional.of(student));
        when(userRepository.findBySsoSubjectId("sub-a")).thenReturn(Optional.of(admin));
        when(userRepository.save(any(User.class))).thenAnswer(inv -> inv.getArgument(0));

        User studentResult = provisioningService.resolveOrProvisionSsoUser(adminClaim);
        User adminResult = provisioningService.resolveOrProvisionSsoUser(studentClaim);

        assertThat(studentResult.getRole()).isEqualTo(Role.STUDENT);
        assertThat(adminResult.getRole()).isEqualTo(Role.ADMIN);
    }
}
