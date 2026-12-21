package com.quicktest.modules.iam;

import com.quicktest.modules.iam.dto.UserSummaryDto;
import com.quicktest.modules.iam.entity.AuthProvider;
import com.quicktest.modules.iam.entity.Role;
import com.quicktest.modules.iam.entity.User;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

/**
 * Unit tests for User domain behaviors and UserSummaryDto mapping in Stage 1.
 */
class UserDomainAndDtoTest {

    @Test
    @DisplayName("createLocalUser: has local password, not SSO linked, provider is LOCAL")
    void createLocalUser_ShouldSetLocalPasswordAndProvider() {
        User user = User.createLocalUser("local_user", "local@example.com", "encoded-pass", "Local User", Role.STUDENT);

        assertThat(user.hasLocalPassword()).isTrue();
        assertThat(user.isSsoLinked()).isFalse();
        assertThat(user.getAuthProvider()).isEqualTo(AuthProvider.LOCAL);
    }

    @Test
    @DisplayName("createSsoUser: no local password, SSO linked, provider is QUICK_BITE_SSO")
    void createSsoUser_ShouldSetSsoLinkedWithoutLocalPassword() {
        User user = User.createSsoUser("sub-123", "sso_user", "sso@example.com", "SSO User", Role.STUDENT);

        assertThat(user.hasLocalPassword()).isFalse();
        assertThat(user.isSsoLinked()).isTrue();
        assertThat(user.getAuthProvider()).isEqualTo(AuthProvider.QUICK_BITE_SSO);
    }

    @Test
    @DisplayName("linkSso on LOCAL user: preserves existing password, LOCAL provider, and tokenVersion")
    void linkSso_OnLocalUser_ShouldPreservePasswordAndTokenVersion() {
        User user = User.createLocalUser("dual_user", "dual@example.com", "encoded-secret", "Dual User", Role.TEACHER);
        user.setTokenVersion(2);

        user.linkSso("  qb-sub-999  ");

        assertThat(user.isSsoLinked()).isTrue();
        assertThat(user.getSsoSubjectId()).isEqualTo("qb-sub-999");
        assertThat(user.hasLocalPassword()).isTrue();
        assertThat(user.getPassword()).isEqualTo("encoded-secret");
        assertThat(user.getAuthProvider()).isEqualTo(AuthProvider.LOCAL);
        assertThat(user.getTokenVersion()).isEqualTo(2);
    }

    @Test
    @DisplayName("setInitialPassword on SSO-only user: sets password and increments tokenVersion")
    void setInitialPassword_OnSsoOnlyUser_ShouldSetPasswordAndIncrementTokenVersion() {
        User user = User.createSsoUser("sub-456", "sso_only", "sso-only@example.com", "SSO Only", Role.STUDENT);
        user.setTokenVersion(0);

        user.setInitialPassword("new-encoded-pass");

        assertThat(user.hasLocalPassword()).isTrue();
        assertThat(user.getPassword()).isEqualTo("new-encoded-pass");
        assertThat(user.getTokenVersion()).isEqualTo(1);
    }

    @Test
    @DisplayName("setInitialPassword when user already has local password: throws IllegalStateException")
    void setInitialPassword_WhenAlreadyHasPassword_ShouldThrow() {
        User user = User.createLocalUser("local_user", "local@example.com", "encoded-pass", "Local User", Role.STUDENT);

        assertThatThrownBy(() -> user.setInitialPassword("another-pass"))
                .isInstanceOf(IllegalStateException.class)
                .hasMessageContaining("already has a local password");
    }

    @Test
    @DisplayName("UserSummaryDto.fromEntity: maps ssoLinked and hasPassword accurately across all account types")
    void fromEntity_ShouldMapSsoLinkedAndHasPassword() {
        User localUser = User.createLocalUser("u1", "u1@example.com", "pw", "User One", Role.STUDENT);
        localUser.setId(UUID.randomUUID());

        User ssoOnlyUser = User.createSsoUser("sub-1", "u2", "u2@example.com", "User Two", Role.STUDENT);
        ssoOnlyUser.setId(UUID.randomUUID());

        User dualUser = User.createLocalUser("u3", "u3@example.com", "pw", "User Three", Role.TEACHER);
        dualUser.setId(UUID.randomUUID());
        dualUser.linkSso("sub-3");

        UserSummaryDto localDto = UserSummaryDto.fromEntity(localUser);
        UserSummaryDto ssoDto = UserSummaryDto.fromEntity(ssoOnlyUser);
        UserSummaryDto dualDto = UserSummaryDto.fromEntity(dualUser);

        assertThat(localDto.isSsoLinked()).isFalse();
        assertThat(localDto.isHasPassword()).isTrue();

        assertThat(ssoDto.isSsoLinked()).isTrue();
        assertThat(ssoDto.isHasPassword()).isFalse();

        assertThat(dualDto.isSsoLinked()).isTrue();
        assertThat(dualDto.isHasPassword()).isTrue();
        assertThat(dualDto.isGoogleLinked()).isFalse();
        assertThat(UserSummaryDto.fromEntity(null)).isNull();
    }

    @Test
    @DisplayName("createGoogleUser and linkGoogle: preserves local password and maps googleLinked flag")
    void googleUserAndLinkGoogle_ShouldWorkWithDualLogin() {
        User googleOnly = User.createGoogleUser("gg-1", "gg_user", "gg@example.com", "Google User", Role.STUDENT);
        googleOnly.setId(UUID.randomUUID());

        assertThat(googleOnly.isGoogleLinked()).isTrue();
        assertThat(googleOnly.isSsoLinked()).isFalse();
        assertThat(googleOnly.hasLocalPassword()).isFalse();
        assertThat(googleOnly.getAuthProvider()).isEqualTo(AuthProvider.GOOGLE);

        User localUser = User.createLocalUser("local_1", "local1@example.com", "encoded-pw", "Local", Role.TEACHER);
        localUser.setId(UUID.randomUUID());
        localUser.linkGoogle("  gg-2  ");

        assertThat(localUser.isGoogleLinked()).isTrue();
        assertThat(localUser.getGoogleSubjectId()).isEqualTo("gg-2");
        assertThat(localUser.hasLocalPassword()).isTrue();
        assertThat(localUser.getAuthProvider()).isEqualTo(AuthProvider.LOCAL);

        UserSummaryDto googleDto = UserSummaryDto.fromEntity(googleOnly);
        UserSummaryDto localDto = UserSummaryDto.fromEntity(localUser);

        assertThat(googleDto.isGoogleLinked()).isTrue();
        assertThat(googleDto.isHasPassword()).isFalse();
        assertThat(localDto.isGoogleLinked()).isTrue();
        assertThat(localDto.isHasPassword()).isTrue();
    }
}
