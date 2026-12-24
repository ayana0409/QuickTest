package com.quicktest.core.security;

import lombok.Data;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.stereotype.Component;

/**
 * Externalized configuration properties for HttpOnly authentication cookies.
 */
@Data
@Component
@ConfigurationProperties(prefix = "app.auth.cookie")
public class AuthCookieProperties {

    private String domain = "";
    private boolean secure = false;
    private String sameSite = "Lax";
    private String accessTokenName = "quick-test-access-token";
    private String refreshTokenName = "quick-test-refresh-token";
    private String path = "/";
    private String refreshPath = "/";
}
