package com.quicktest.core.security.google;

import com.quicktest.core.exception.AppException;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.web.client.RestTemplateBuilder;
import org.springframework.http.HttpEntity;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpMethod;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.oauth2.core.DelegatingOAuth2TokenValidator;
import org.springframework.security.oauth2.core.OAuth2Error;
import org.springframework.security.oauth2.core.OAuth2TokenValidator;
import org.springframework.security.oauth2.core.OAuth2TokenValidatorResult;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.security.oauth2.jwt.JwtValidators;
import org.springframework.security.oauth2.jwt.NimbusJwtDecoder;
import org.springframework.stereotype.Component;
import org.springframework.util.LinkedMultiValueMap;
import org.springframework.util.MultiValueMap;
import org.springframework.web.client.RestTemplate;

import java.time.Duration;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.Map;
import java.util.Objects;

/**
 * Validates Google OAuth2 tokens (both JWT ID Tokens via Google JWKS and OAuth2 Access Tokens
 * via Google tokeninfo + userinfo) without requiring a Google Client Secret.
 */
@Slf4j
@Component
public class GoogleTokenValidator {

    private static final String GOOGLE_JWKS_URI = "https://www.googleapis.com/oauth2/v3/certs";
    private static final String GOOGLE_TOKENINFO_URI = "https://oauth2.googleapis.com/tokeninfo";
    private static final String GOOGLE_USERINFO_URI = "https://www.googleapis.com/oauth2/v3/userinfo";

    private final boolean enabled;
    private final String clientId;
    private final RestTemplate restTemplate;
    private volatile JwtDecoder jwtDecoder;

    @Autowired
    public GoogleTokenValidator(
            @Value("${app.oauth.google.enabled:false}") boolean enabled,
            @Value("${app.oauth.google.client-id:}") String clientId,
            RestTemplateBuilder restTemplateBuilder
    ) {
        this.enabled = enabled;
        this.clientId = clientId != null ? clientId.trim() : "";
        this.restTemplate = restTemplateBuilder
                .connectTimeout(Duration.ofSeconds(15))
                .readTimeout(Duration.ofSeconds(20))
                .build();
    }

    /**
     * Validate either a Google JWT ID Token or a Google OAuth2 Access Token issued to this clientId.
     */
    public GoogleUserClaims validateGoogleToken(String rawToken) {
        ensureConfigured();
        if (rawToken == null || rawToken.isBlank()) {
            throw new AppException("Missing Google token", HttpStatus.UNAUTHORIZED);
        }

        String cleanToken = rawToken.trim();
        if (cleanToken.startsWith("Bearer ")) {
            cleanToken = cleanToken.substring(7).trim();
        }
        if (cleanToken.isEmpty()) {
            throw new AppException("Missing Google token", HttpStatus.UNAUTHORIZED);
        }

        boolean looksLikeJwt = cleanToken.chars().filter(ch -> ch == '.').count() == 2;
        if (looksLikeJwt) {
            return validateIdToken(cleanToken);
        }

        return validateAccessToken(cleanToken);
    }

    /**
     * Cryptographically verify a Google ID token via Google's JWKS endpoint and extract user claims.
     */
    public GoogleUserClaims validateIdToken(String idToken) {
        ensureConfigured();
        if (idToken == null || idToken.isBlank()) {
            throw new AppException("Missing Google ID token", HttpStatus.UNAUTHORIZED);
        }

        JwtDecoder decoder = getJwtDecoder();
        if (decoder == null) {
            throw new AppException("Google JWKS decoder is unavailable", HttpStatus.SERVICE_UNAVAILABLE);
        }

        try {
            Jwt jwt = decoder.decode(idToken.trim());
            return extractClaimsFromJwt(jwt);
        } catch (AppException ae) {
            throw ae;
        } catch (Exception ex) {
            log.warn("Google ID token validation failed ({})", ex.getClass().getSimpleName());
            throw new AppException("Invalid or expired Google ID token", HttpStatus.UNAUTHORIZED);
        }
    }

    /**
     * Verify a Google OAuth2 Access Token against tokeninfo (checking audience/azp)
     * and fetch verified profile claims from Google's userinfo endpoint.
     */
    private GoogleUserClaims validateAccessToken(String accessToken) {
        try {
            // Send access_token in form-encoded POST body to keep sensitive tokens out of URLs and HTTP logs
            HttpHeaders tokenInfoHeaders = new HttpHeaders();
            tokenInfoHeaders.setContentType(MediaType.APPLICATION_FORM_URLENCODED);
            tokenInfoHeaders.setAccept(Collections.singletonList(MediaType.APPLICATION_JSON));
            MultiValueMap<String, String> tokenInfoForm = new LinkedMultiValueMap<>();
            tokenInfoForm.add("access_token", accessToken);
            HttpEntity<MultiValueMap<String, String>> tokenInfoEntity = new HttpEntity<>(tokenInfoForm, tokenInfoHeaders);

            @SuppressWarnings("unchecked")
            ResponseEntity<Map<String, Object>> tokenInfoResponse = (ResponseEntity<Map<String, Object>>) (ResponseEntity<?>) restTemplate.postForEntity(
                    GOOGLE_TOKENINFO_URI,
                    tokenInfoEntity,
                    Map.class
            );

            if (!tokenInfoResponse.getStatusCode().is2xxSuccessful() || tokenInfoResponse.getBody() == null) {
                throw new AppException("Invalid or expired Google access token", HttpStatus.UNAUTHORIZED);
            }

            Map<String, Object> tokenInfo = tokenInfoResponse.getBody();
            String aud = Objects.toString(tokenInfo.get("aud"), "");
            String azp = Objects.toString(tokenInfo.get("azp"), "");
            if (!clientId.equals(aud) && !clientId.equals(azp)) {
                throw new AppException("Google token audience does not match client_id", HttpStatus.UNAUTHORIZED);
            }

            HttpHeaders headers = new HttpHeaders();
            headers.setBearerAuth(accessToken);
            headers.setAccept(Collections.singletonList(MediaType.APPLICATION_JSON));
            HttpEntity<Void> requestEntity = new HttpEntity<>(headers);

            @SuppressWarnings("unchecked")
            ResponseEntity<Map<String, Object>> userInfoResponse = (ResponseEntity<Map<String, Object>>) (ResponseEntity<?>) restTemplate.exchange(
                    GOOGLE_USERINFO_URI,
                    HttpMethod.GET,
                    requestEntity,
                    Map.class
            );

            if (!userInfoResponse.getStatusCode().is2xxSuccessful() || userInfoResponse.getBody() == null) {
                throw new AppException("Failed to retrieve user profile from Google", HttpStatus.UNAUTHORIZED);
            }

            Map<String, Object> body = userInfoResponse.getBody();
            String sub = Objects.toString(body.get("sub"), null);
            String email = Objects.toString(body.get("email"), null);
            if (sub == null || sub.isBlank() || email == null || email.isBlank()) {
                throw new AppException("Google userinfo response is missing required claims", HttpStatus.UNAUTHORIZED);
            }

            boolean emailVerified = parseBooleanClaim(body.get("email_verified"));
            String fullName = Objects.toString(body.get("name"), "");
            if (fullName.isBlank()) {
                fullName = email.split("@")[0];
            }

            return GoogleUserClaims.builder()
                    .sub(sub.trim())
                    .email(email.trim().toLowerCase())
                    .emailVerified(emailVerified)
                    .fullName(fullName.trim())
                    .build();
        } catch (AppException ae) {
            throw ae;
        } catch (Exception ex) {
            log.warn("Google access token validation failed ({})", ex.getClass().getSimpleName());
            throw new AppException("Invalid or expired Google access token", HttpStatus.UNAUTHORIZED);
        }
    }

    private void ensureConfigured() {
        if (!enabled) {
            throw new AppException("Google sign-in is currently disabled", HttpStatus.FORBIDDEN);
        }
        if (clientId.isBlank()) {
            throw new AppException("Google OAuth2 client ID is not configured", HttpStatus.INTERNAL_SERVER_ERROR);
        }
    }

    private JwtDecoder getJwtDecoder() {
        if (jwtDecoder == null) {
            synchronized (this) {
                if (jwtDecoder == null) {
                    NimbusJwtDecoder decoder = NimbusJwtDecoder.withJwkSetUri(GOOGLE_JWKS_URI).build();
                    List<OAuth2TokenValidator<Jwt>> validators = new ArrayList<>();
                    validators.add(JwtValidators.createDefault());
                    validators.add(jwt -> {
                        String iss = jwt.getIssuer() != null ? jwt.getIssuer().toString() : jwt.getClaimAsString("iss");
                        if ("https://accounts.google.com".equalsIgnoreCase(iss) || "accounts.google.com".equalsIgnoreCase(iss)) {
                            return OAuth2TokenValidatorResult.success();
                        }
                        return OAuth2TokenValidatorResult.failure(
                                new OAuth2Error("invalid_token", "Invalid Google token issuer", null));
                    });
                    validators.add(jwt -> {
                        List<String> audiences = jwt.getAudience();
                        if (audiences != null && audiences.contains(clientId)) {
                            return OAuth2TokenValidatorResult.success();
                        }
                        return OAuth2TokenValidatorResult.failure(
                                new OAuth2Error("invalid_token", "Google token audience does not match client_id", null));
                    });
                    decoder.setJwtValidator(new DelegatingOAuth2TokenValidator<>(validators));
                    jwtDecoder = decoder;
                    log.info("Initialized Google NimbusJwtDecoder with JWKS: {}", GOOGLE_JWKS_URI);
                }
            }
        }
        return jwtDecoder;
    }

    private GoogleUserClaims extractClaimsFromJwt(Jwt jwt) {
        String sub = jwt.getSubject();
        if (sub == null || sub.isBlank()) {
            throw new AppException("Google ID token is missing required 'sub' claim", HttpStatus.UNAUTHORIZED);
        }

        String email = jwt.getClaimAsString("email");
        if (email == null || email.isBlank()) {
            throw new AppException("Google ID token is missing required 'email' claim", HttpStatus.UNAUTHORIZED);
        }

        boolean emailVerified = parseBooleanClaim(jwt.getClaim("email_verified"));
        String fullName = jwt.getClaimAsString("name");
        if (fullName == null || fullName.isBlank()) {
            fullName = email.split("@")[0];
        }

        return GoogleUserClaims.builder()
                .sub(sub.trim())
                .email(email.trim().toLowerCase())
                .emailVerified(emailVerified)
                .fullName(fullName.trim())
                .build();
    }

    private boolean parseBooleanClaim(Object claim) {
        if (claim instanceof Boolean b) {
            return b;
        }
        if (claim instanceof String s) {
            return Boolean.parseBoolean(s.trim());
        }
        return false;
    }
}
