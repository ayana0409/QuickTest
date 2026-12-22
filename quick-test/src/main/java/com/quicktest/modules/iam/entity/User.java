package com.quicktest.modules.iam.entity;

import com.fasterxml.jackson.annotation.JsonIgnore;
import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.UpdateTimestamp;

import java.time.LocalDateTime;
import java.util.UUID;

/**
 * User entity representing registered teachers and students, supporting both local and SSO auth.
 */
@Entity
@Table(
    name = "users",
    indexes = {
        @Index(name = "idx_users_sso_sub", columnList = "ssoSubjectId"),
        @Index(name = "idx_users_google_sub", columnList = "google_subject_id"),
        @Index(name = "idx_users_email", columnList = "email")
    }
)
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class User {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    // Direct mapping with claim "sub" (ABP User Guid). Nullable for locally registered users
    @Column(unique = true, length = 64)
    private String ssoSubjectId;

    // Direct mapping with Google OAuth2 "sub" claim. Nullable for non-Google users
    @Column(name = "google_subject_id", unique = true, length = 128)
    private String googleSubjectId;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 30)
    @Builder.Default
    private AuthProvider authProvider = AuthProvider.LOCAL;

    @Column(unique = true, length = 100)
    private String username;

    // Nullable for users authenticated via SSO
    @JsonIgnore
    @Column(nullable = true)
    private String password;

    @Column(unique = true, nullable = false, length = 150)
    private String email;

    @Column(nullable = false, length = 150)
    private String fullName;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 30)
    private Role role; // TEACHER, STUDENT

    @Builder.Default
    private Boolean isActive = true;

    @Column(name = "token_version", nullable = false)
    @Builder.Default
    private Integer tokenVersion = 0;

    private LocalDateTime lastLoginAt;

    @CreationTimestamp
    @Column(updatable = false)
    private LocalDateTime createdAt;

    @UpdateTimestamp
    private LocalDateTime updatedAt;

    /**
     * Domain factory method: Create a new locally authenticated user.
     */
    public static User createLocalUser(String username, String email, String encodedPassword, String fullName, Role role) {
        return User.builder()
                .username(username)
                .email(email)
                .password(encodedPassword)
                .fullName(fullName)
                .role(role)
                .authProvider(AuthProvider.LOCAL)
                .isActive(true)
                .build();
    }

    /**
     * Domain factory method: Create a new user authenticated via QuickBite SSO.
     */
    public static User createSsoUser(String ssoSubjectId, String username, String email, String fullName, Role role) {
        return User.builder()
                .ssoSubjectId(ssoSubjectId)
                .username(username)
                .email(email)
                .fullName(fullName)
                .role(role)
                .authProvider(AuthProvider.QUICK_BITE_SSO)
                .isActive(true)
                .build();
    }

    /**
     * Domain factory method: Create a new user authenticated via direct Google OAuth2.
     */
    public static User createGoogleUser(String googleSubjectId, String username, String email, String fullName, Role role) {
        return User.builder()
                .googleSubjectId(googleSubjectId)
                .username(username)
                .email(email)
                .fullName(fullName)
                .role(role)
                .authProvider(AuthProvider.GOOGLE)
                .isActive(true)
                .build();
    }

    /**
     * Domain method: Link existing user account with QuickBite SSO subject ID
     * while preserving any existing local password for Dual Login support.
     */
    public void linkSso(String ssoSubjectId) {
        if (ssoSubjectId == null || ssoSubjectId.isBlank()) {
            throw new IllegalArgumentException("SSO subject ID must not be blank");
        }
        this.ssoSubjectId = ssoSubjectId.trim();
        // Keep LOCAL authProvider when user already has a local password so both login methods remain available
        if (!hasLocalPassword()) {
            this.authProvider = AuthProvider.QUICK_BITE_SSO;
        }
    }

    /**
     * Domain method: Link existing user account with Google OAuth2 subject ID
     * while preserving any existing local password or SSO link.
     */
    public void linkGoogle(String googleSubjectId) {
        if (googleSubjectId == null || googleSubjectId.isBlank()) {
            throw new IllegalArgumentException("Google subject ID must not be blank");
        }
        this.googleSubjectId = googleSubjectId.trim();
        if (!hasLocalPassword() && !isSsoLinked()) {
            this.authProvider = AuthProvider.GOOGLE;
        }
    }

    /**
     * Domain query: Check whether this account is linked to a Google OAuth2 subject.
     */
    public boolean isGoogleLinked() {
        return this.googleSubjectId != null && !this.googleSubjectId.isBlank();
    }

    /**
     * Domain query: Check whether this account currently has a local password configured.
     */
    public boolean hasLocalPassword() {
        return this.password != null && !this.password.isBlank();
    }

    /**
     * Domain query: Check whether this account is linked to an external SSO subject.
     */
    public boolean isSsoLinked() {
        return this.ssoSubjectId != null && !this.ssoSubjectId.isBlank();
    }

    /**
     * Domain method: Set an initial local password for an SSO-only account.
     */
    public void setInitialPassword(String encodedPassword) {
        if (hasLocalPassword()) {
            throw new IllegalStateException("User already has a local password");
        }
        if (encodedPassword == null || encodedPassword.isBlank()) {
            throw new IllegalArgumentException("Encoded password must not be blank");
        }
        this.password = encodedPassword;
        incrementTokenVersion();
    }

    /**
     * Domain method: Record a successful login timestamp.
     */
    public void recordLogin() {
        this.lastLoginAt = LocalDateTime.now();
    }

    /**
     * Domain method: Update profile details.
     */
    public void updateProfile(String fullName) {
        if (fullName != null && !fullName.trim().isEmpty()) {
            this.fullName = fullName.trim();
        }
    }

    /**
     * Domain method: Update user password and revoke existing tokens.
     */
    public void updatePassword(String encodedPassword) {
        this.password = encodedPassword;
        incrementTokenVersion();
    }

    /**
     * Domain method: Deactivate user account and revoke existing tokens.
     */
    public void deactivate() {
        this.isActive = false;
        incrementTokenVersion();
    }

    /**
     * Domain method: Increment tokenVersion to invalidate all previously issued JWTs.
     */
    public void incrementTokenVersion() {
        this.tokenVersion = (this.tokenVersion == null ? 0 : this.tokenVersion) + 1;
    }

    /**
     * Domain method: Activate user account.
     */
    public void activate() {
        this.isActive = true;
    }
}
