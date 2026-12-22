package com.quicktest.core.security.google;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

/**
 * Normalized user identity claims extracted from a verified Google OAuth2 ID Token.
 */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class GoogleUserClaims {

    private String sub;
    private String email;
    private boolean emailVerified;
    private String fullName;
}
