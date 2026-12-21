package com.quicktest.modules.iam.dto;

import jakarta.validation.constraints.NotBlank;
import lombok.AllArgsConstructor;
import lombok.Data;
import lombok.NoArgsConstructor;

/**
 * Request DTO for authenticating with a Google ID Token or OAuth2 Access Token
 * without requiring a Google Client Secret.
 */
@Data
@NoArgsConstructor
@AllArgsConstructor
public class GoogleTokenLoginRequest {

    @NotBlank(message = "Google token is required")
    private String token;
}
