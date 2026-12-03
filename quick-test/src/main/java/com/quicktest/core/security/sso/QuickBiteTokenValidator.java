package com.quicktest.core.security.sso;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.nimbusds.jose.JOSEObjectType;
import com.nimbusds.jose.proc.DefaultJOSEObjectTypeVerifier;
import com.quicktest.core.exception.AppException;
import com.quicktest.modules.iam.entity.Role;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.web.client.RestTemplateBuilder;
import org.springframework.http.*;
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
import java.util.*;

/**
 * Validates QuickBite OpenIddict JWT tokens via JWKS (RFC 7517) or UserInfo endpoint,
 * and extracts normalized user claims and roles for QuickTest.
 */
@Slf4j
@Component
public class QuickBiteTokenValidator {

    private final String issuerUri;
    private final String jwkSetUri;
    private final String userInfoUri;
    private final String tokenUri;
    private final String clientId;
    private final String scope;
    private final List<String> allowedRedirectUris;
    private final List<String> expectedAudiences;
    private final boolean ssoEnabled;

    private final RestTemplate restTemplate;
    private final ObjectMapper objectMapper;
    private volatile JwtDecoder jwtDecoder;

    @org.springframework.beans.factory.annotation.Autowired
    public QuickBiteTokenValidator(
            @Value("${app.sso.quickbite.enabled:false}") boolean ssoEnabled,
            @Value("${app.sso.quickbite.issuer-uri:}") String issuerUri,
            @Value("${app.sso.quickbite.jwk-set-uri:}") String jwkSetUri,
            @Value("${app.sso.quickbite.userinfo-uri:}") String userInfoUri,
            @Value("${app.sso.quickbite.token-uri:}") String tokenUri,
            @Value("${app.sso.quickbite.client-id:}") String clientId,
            @Value("${app.sso.quickbite.scope:}") String scope,
            @Value("${app.sso.quickbite.allowed-redirect-uris:http://localhost:3000/signin-oidc,http://127.0.0.1:3000/signin-oidc}") List<String> allowedRedirectUris,
            @Value("${app.sso.quickbite.expected-audiences:}") List<String> expectedAudiences,
            RestTemplateBuilder restTemplateBuilder,
            ObjectMapper objectMapper
    ) {
        this.ssoEnabled = ssoEnabled;
        this.issuerUri = issuerUri != null ? issuerUri.trim() : "";
        this.jwkSetUri = jwkSetUri != null ? jwkSetUri.trim() : "";
        this.userInfoUri = userInfoUri != null ? userInfoUri.trim() : "";
        this.tokenUri = tokenUri != null ? tokenUri.trim() : "";
        this.clientId = clientId != null ? clientId.trim() : "";
        this.scope = scope != null && !scope.isBlank() ? scope.trim() : "openid profile email roles offline_access Identity";
        this.allowedRedirectUris = allowedRedirectUris != null
                ? allowedRedirectUris.stream().filter(Objects::nonNull).map(String::trim).filter(s -> !s.isEmpty()).toList()
                : List.of();
        this.expectedAudiences = expectedAudiences != null
                ? expectedAudiences.stream().filter(Objects::nonNull).map(String::trim).filter(s -> !s.isEmpty()).toList()
                : List.of();
        this.restTemplate = restTemplateBuilder
                .connectTimeout(Duration.ofSeconds(15))
                .readTimeout(Duration.ofSeconds(20))
                .build();
        this.objectMapper = objectMapper;
    }

    public QuickBiteTokenValidator(
            boolean ssoEnabled,
            String issuerUri,
            String jwkSetUri,
            String userInfoUri,
            String tokenUri,
            String clientId,
            String scope,
            RestTemplateBuilder restTemplateBuilder,
            ObjectMapper objectMapper
    ) {
        this(ssoEnabled, issuerUri, jwkSetUri, userInfoUri, tokenUri, clientId, scope,
                List.of("http://localhost:3000/signin-oidc"), List.of(), restTemplateBuilder, objectMapper);
    }

    public boolean isSsoEnabled() {
        return ssoEnabled;
    }

    /**
     * Validate that SSO is enabled and required token verification configuration is present.
     */
    private void ensureSsoEnabledAndConfigured() {
        if (!ssoEnabled) {
            throw new AppException("QuickBite SSO authentication is currently disabled", HttpStatus.FORBIDDEN);
        }
        if (issuerUri == null || issuerUri.isBlank()) {
            throw new AppException("QuickBite SSO configuration error: 'app.sso.quickbite.issuer-uri' is not configured in environment variables", HttpStatus.INTERNAL_SERVER_ERROR);
        }
        if (jwkSetUri == null || jwkSetUri.isBlank()) {
            throw new AppException("QuickBite SSO configuration error: 'app.sso.quickbite.jwk-set-uri' is not configured in environment variables", HttpStatus.INTERNAL_SERVER_ERROR);
        }
    }

    /**
     * Validate that SSO credentials password grant configuration is present.
     */
    private void ensurePasswordGrantConfigured() {
        ensureSsoEnabledAndConfigured();
        if (tokenUri == null || tokenUri.isBlank()) {
            throw new AppException("QuickBite SSO configuration error: 'app.sso.quickbite.token-uri' is not configured in environment variables", HttpStatus.INTERNAL_SERVER_ERROR);
        }
        if (clientId == null || clientId.isBlank()) {
            throw new AppException("QuickBite SSO configuration error: 'app.sso.quickbite.client-id' is not configured in environment variables", HttpStatus.INTERNAL_SERVER_ERROR);
        }
    }

    /**
     * Lazily initialize NimbusJwtDecoder using QuickBite's JWKS endpoint with strict iss and aud/client_id validation.
     */
    private JwtDecoder getJwtDecoder() {
        if (jwtDecoder == null) {
            synchronized (this) {
                if (jwtDecoder == null) {
                    try {
                        // OpenIddict issues RFC 9068 access tokens with JOSE header "typ": "at+jwt"
                        NimbusJwtDecoder decoder = NimbusJwtDecoder.withJwkSetUri(this.jwkSetUri)
                                .jwtProcessorCustomizer(processor -> processor.setJWSTypeVerifier(
                                        new DefaultJOSEObjectTypeVerifier<>(
                                                JOSEObjectType.JWT,
                                                new JOSEObjectType("at+jwt"),
                                                null
                                        )))
                                .build();
                        List<OAuth2TokenValidator<Jwt>> validators = new ArrayList<>();
                        validators.add(JwtValidators.createDefault());
                        if (this.issuerUri != null && !this.issuerUri.isBlank()) {
                            validators.add(jwt -> {
                                String tokenIss = jwt.getIssuer() != null ? jwt.getIssuer().toString() : jwt.getClaimAsString("iss");
                                if (isIssuerMatch(tokenIss, this.issuerUri)) {
                                    return OAuth2TokenValidatorResult.success();
                                }
                                return OAuth2TokenValidatorResult.failure(
                                        new OAuth2Error("invalid_token", "The iss claim is not valid: " + tokenIss, null));
                            });
                        }
                        if ((this.clientId != null && !this.clientId.isBlank()) || !this.expectedAudiences.isEmpty()) {
                            validators.add(jwt -> {
                                if (isAudienceOrClientValid(jwt)) {
                                    return OAuth2TokenValidatorResult.success();
                                }
                                return OAuth2TokenValidatorResult.failure(
                                        new OAuth2Error("invalid_token", "Token audience/client_id does not match QuickTest", null));
                            });
                        }
                        decoder.setJwtValidator(new DelegatingOAuth2TokenValidator<>(validators));
                        jwtDecoder = decoder;
                        log.info("Initialized QuickBite NimbusJwtDecoder with JWKS: {}", this.jwkSetUri);
                    } catch (Exception ex) {
                        log.error("Failed to initialize NimbusJwtDecoder with JWKS {}: {}", this.jwkSetUri, ex.getMessage());
                    }
                }
            }
        }
        return jwtDecoder;
    }

    /**
     * Strictly validate a QuickBite JWT via cryptographic JWKS verification only (no UserInfo fallback).
     * Used on per-request filter paths to prevent outbound DoS amplification on forged JWTs.
     */
    public QuickBiteUserClaims validateJwtOnly(String token) {
        ensureSsoEnabledAndConfigured();
        String cleanToken = cleanBearer(token);
        JwtDecoder decoder = getJwtDecoder();
        if (decoder == null) {
            throw new AppException("QuickBite JWKS decoder is unavailable", HttpStatus.SERVICE_UNAVAILABLE);
        }
        try {
            Jwt jwt = decoder.decode(cleanToken);
            return extractClaimsFromJwt(jwt);
        } catch (AppException ae) {
            throw ae;
        } catch (Exception ex) {
            log.warn("QuickBite JWKS validation failed ({}): {}", ex.getClass().getSimpleName(), ex.getMessage());
            throw new AppException("Invalid or expired QuickBite SSO token", HttpStatus.UNAUTHORIZED);
        }
    }

    /**
     * Validate QuickBite token and extract normalized claims for login endpoints.
     * Prefers cryptographic JWKS verification; falls back to /connect/userinfo for opaque
     * tokens or when JWKS verification fails (e.g. non-standard resource server aud/alg on IdP).
     * Note: JwtAuthenticationFilter uses validateJwtOnly() and NEVER calls UserInfo.
     */
    public QuickBiteUserClaims validateAndExtractClaims(String token) {
        ensureSsoEnabledAndConfigured();
        String cleanToken = cleanBearer(token);

        boolean looksLikeJwt = cleanToken.chars().filter(ch -> ch == '.').count() == 2;
        if (looksLikeJwt) {
            try {
                return validateJwtOnly(cleanToken);
            } catch (AppException ex) {
                if (this.userInfoUri == null || this.userInfoUri.isBlank()) {
                    throw ex;
                }
                log.warn("JWKS validation failed during SSO login ({}), falling back to UserInfo endpoint", ex.getMessage());
            }
        }

        if (this.userInfoUri == null || this.userInfoUri.isBlank()) {
            throw new AppException("QuickBite SSO configuration error: 'app.sso.quickbite.userinfo-uri' is not configured in environment variables", HttpStatus.INTERNAL_SERVER_ERROR);
        }

        try {
            return extractClaimsFromUserInfoEndpoint(cleanToken);
        } catch (AppException ae) {
            throw ae;
        } catch (Exception ex) {
            log.error("UserInfo verification failed: {}", ex.getMessage());
            throw new AppException("Invalid or expired QuickBite SSO token", HttpStatus.UNAUTHORIZED);
        }
    }

    private String cleanBearer(String token) {
        if (token == null || token.trim().isEmpty()) {
            throw new AppException("Missing QuickBite SSO token", HttpStatus.UNAUTHORIZED);
        }
        String cleanToken = token.trim();
        if (cleanToken.startsWith("Bearer ")) {
            cleanToken = cleanToken.substring(7).trim();
        }
        if (cleanToken.isEmpty()) {
            throw new AppException("Missing QuickBite SSO token", HttpStatus.UNAUTHORIZED);
        }
        return cleanToken;
    }

    private boolean isIssuerMatch(String tokenIss, String configuredIss) {
        if (tokenIss == null || tokenIss.isBlank() || configuredIss == null || configuredIss.isBlank()) {
            return false;
        }
        String normToken = tokenIss.trim().replaceAll("/+$", "");
        String normConfig = configuredIss.trim().replaceAll("/+$", "");
        if (normToken.equalsIgnoreCase(normConfig)) {
            return true;
        }
        // Allow http/https scheme difference only for local development (localhost / 127.0.0.1)
        boolean isLocal = normConfig.matches("(?i)^https?://(localhost|127\\.0\\.0\\.1)(:\\d+)?(/.*)?$");
        if (isLocal) {
            return normToken.replaceFirst("(?i)^https?://", "")
                    .equalsIgnoreCase(normConfig.replaceFirst("(?i)^https?://", ""));
        }
        return false;
    }

    private boolean isAudienceOrClientValid(Jwt jwt) {
        List<String> audiences = jwt.getAudience();
        String azp = jwt.getClaimAsString("azp");
        String tokenClientId = jwt.getClaimAsString("client_id");

        boolean hasClientClaim = (azp != null && !azp.isBlank()) || (tokenClientId != null && !tokenClientId.isBlank());
        if (hasClientClaim && this.clientId != null && !this.clientId.isBlank()) {
            boolean clientMatch = this.clientId.equalsIgnoreCase(azp) || this.clientId.equalsIgnoreCase(tokenClientId);
            if (!clientMatch) {
                return false;
            }
        }

        if (!this.expectedAudiences.isEmpty()) {
            if (audiences == null || audiences.isEmpty()) {
                return false;
            }
            for (String expected : this.expectedAudiences) {
                if (audiences.contains(expected)) {
                    return true;
                }
            }
            return this.clientId != null && !this.clientId.isBlank() && audiences.contains(this.clientId);
        }

        return true;
    }

    /**
     * Check if a given JWT token string was issued by QuickBite (based on unverified payload inspection).
     */
    public boolean isQuickBiteToken(String token) {
        if (!ssoEnabled || token == null) {
            return false;
        }
        try {
            String[] parts = token.split("\\.");
            if (parts.length < 2) {
                return false;
            }
            String payloadJson = new String(Base64.getUrlDecoder().decode(parts[1]));
            JsonNode root = objectMapper.readTree(payloadJson);

            // Compare issuer with configured issuerUri (scheme-agnostic comparison for local dev)
            JsonNode issNode = root.get("iss");
            if (issNode != null && !this.issuerUri.isBlank()) {
                String tokenIss = issNode.asText().toLowerCase().replaceAll("/+$", "").replaceFirst("^https?://", "");
                String configuredIss = this.issuerUri.toLowerCase().replaceAll("/+$", "").replaceFirst("^https?://", "");
                if (tokenIss.equals(configuredIss)) {
                    return true;
                }
            }

            // Compare client_id with configured clientId
            JsonNode clientIdNode = root.get("client_id");
            if (clientIdNode != null && !this.clientId.isBlank()) {
                if (clientIdNode.asText().equalsIgnoreCase(this.clientId)) {
                    return true;
                }
            }
        } catch (Exception ignored) {
            // Not a parsable JWT or not from QuickBite
        }
        return false;
    }

    /**
     * Authenticate directly against QuickBite Identity Service with username/email and password (OAuth2 Password Grant).
     */
    public Map<String, Object> requestTokenByCredentials(String username, String password) {
        ensurePasswordGrantConfigured();

        HttpHeaders headers = new HttpHeaders();
        headers.setContentType(MediaType.APPLICATION_FORM_URLENCODED);

        MultiValueMap<String, String> body = new LinkedMultiValueMap<>();
        body.add("grant_type", "password");
        body.add("client_id", this.clientId);
        body.add("scope", this.scope);
        body.add("username", username.trim());
        body.add("password", password);

        HttpEntity<MultiValueMap<String, String>> requestEntity = new HttpEntity<>(body, headers);

        try {
            @SuppressWarnings("unchecked")
            ResponseEntity<Map<String, Object>> response = (ResponseEntity<Map<String, Object>>) (ResponseEntity<?>) restTemplate.postForEntity(
                    this.tokenUri,
                    requestEntity,
                    Map.class
            );

            if (response.getStatusCode().is2xxSuccessful() && response.getBody() != null) {
                return response.getBody();
            }
            throw new AppException("Failed to authenticate with QuickBite Identity Service", HttpStatus.UNAUTHORIZED);
        } catch (Exception ex) {
            log.error("QuickBite Password Grant failed: {}", ex.getMessage());
            throw new AppException("Invalid QuickBite username or password", HttpStatus.UNAUTHORIZED);
        }
    }

    /**
     * Exchange an OAuth2 Authorization Code for tokens directly against QuickBite Identity Service.
     */
    public Map<String, Object> requestTokenByAuthorizationCode(String code, String redirectUri) {
        return requestTokenByAuthorizationCode(code, redirectUri, null);
    }

    /**
     * Exchange an OAuth2 Authorization Code (with optional PKCE code_verifier) for tokens.
     */
    public Map<String, Object> requestTokenByAuthorizationCode(String code, String redirectUri, String codeVerifier) {
        ensurePasswordGrantConfigured();

        String normalizedRedirectUri = redirectUri != null ? redirectUri.trim() : "";
        if (normalizedRedirectUri.isEmpty() || (!allowedRedirectUris.isEmpty() && !allowedRedirectUris.contains(normalizedRedirectUri))) {
            throw new AppException("Redirect URI is not in the authorized allowlist", HttpStatus.BAD_REQUEST);
        }

        HttpHeaders headers = new HttpHeaders();
        headers.setContentType(MediaType.APPLICATION_FORM_URLENCODED);

        MultiValueMap<String, String> body = new LinkedMultiValueMap<>();
        body.add("grant_type", "authorization_code");
        body.add("client_id", this.clientId);
        body.add("code", code.trim());
        body.add("redirect_uri", normalizedRedirectUri);
        if (codeVerifier != null && !codeVerifier.isBlank()) {
            body.add("code_verifier", codeVerifier.trim());
        }

        HttpEntity<MultiValueMap<String, String>> requestEntity = new HttpEntity<>(body, headers);

        try {
            @SuppressWarnings("unchecked")
            ResponseEntity<Map<String, Object>> response = (ResponseEntity<Map<String, Object>>) (ResponseEntity<?>) restTemplate.postForEntity(
                    this.tokenUri,
                    requestEntity,
                    Map.class
            );

            if (response.getStatusCode().is2xxSuccessful() && response.getBody() != null) {
                return response.getBody();
            }
            throw new AppException("Failed to exchange authorization code with QuickBite", HttpStatus.UNAUTHORIZED);
        } catch (AppException ae) {
            throw ae;
        } catch (Exception ex) {
            log.error("QuickBite Authorization Code exchange failed: {}", ex.getMessage());
            throw new AppException("Invalid or expired QuickBite authorization code", HttpStatus.UNAUTHORIZED);
        }
    }

    private QuickBiteUserClaims extractClaimsFromJwt(Jwt jwt) {
        String sub = jwt.getSubject();
        if (sub == null || sub.isBlank()) {
            sub = jwt.getClaimAsString("sub");
        }
        if (sub == null || sub.isBlank()) {
            throw new AppException("QuickBite SSO token is missing required 'sub' claim", HttpStatus.UNAUTHORIZED);
        }

        String username = jwt.getClaimAsString("preferred_username");
        if (username == null || username.isBlank()) {
            username = jwt.getClaimAsString("unique_name");
        }
        if (username == null || username.isBlank()) {
            username = jwt.getClaimAsString("given_name");
        }
        if (username == null || username.isBlank()) {
            username = sub;
        }

        String email = jwt.getClaimAsString("email");
        if (email == null || email.isBlank()) {
            email = username.toLowerCase() + "@quickbite.internal";
        }
        boolean emailVerified = parseBooleanClaim(jwt.getClaim("email_verified"));

        String fullName = jwt.getClaimAsString("name");
        if (fullName == null || fullName.isBlank()) {
            fullName = jwt.getClaimAsString("given_name");
        }
        if (fullName == null || fullName.isBlank()) {
            fullName = username;
        }

        List<String> rawRoles = extractRolesFromClaims(jwt.getClaims());
        Role mappedRole = mapToQuickTestRole(rawRoles);

        return QuickBiteUserClaims.builder()
                .sub(sub)
                .username(username)
                .email(email)
                .emailVerified(emailVerified)
                .fullName(fullName)
                .rawRoles(rawRoles)
                .mappedRole(mappedRole)
                .build();
    }

    private QuickBiteUserClaims extractClaimsFromUserInfoEndpoint(String cleanToken) {
        HttpHeaders headers = new HttpHeaders();
        headers.setBearerAuth(cleanToken);
        headers.setAccept(Collections.singletonList(MediaType.APPLICATION_JSON));
        HttpEntity<Void> requestEntity = new HttpEntity<>(headers);

        @SuppressWarnings("unchecked")
        ResponseEntity<Map<String, Object>> response = (ResponseEntity<Map<String, Object>>) (ResponseEntity<?>) restTemplate.exchange(
                this.userInfoUri,
                HttpMethod.GET,
                requestEntity,
                Map.class
        );

        if (!response.getStatusCode().is2xxSuccessful() || response.getBody() == null) {
            throw new AppException("Failed to retrieve userinfo from QuickBite", HttpStatus.UNAUTHORIZED);
        }

        Map<String, Object> body = response.getBody();
        String sub = Objects.toString(body.get("sub"), null);
        if (sub == null || sub.isBlank()) {
            throw new AppException("QuickBite UserInfo response is missing required 'sub' claim", HttpStatus.UNAUTHORIZED);
        }
        String username = Objects.toString(
                body.getOrDefault("preferred_username",
                        body.getOrDefault("name",
                                body.getOrDefault("given_name", sub))),
                "quickbite_user"
        );
        String email = Objects.toString(
                body.get("email"),
                username.toLowerCase() + "@quickbite.internal"
        );
        boolean emailVerified = parseBooleanClaim(body.get("email_verified"));
        String fullName = Objects.toString(
                body.getOrDefault("name",
                        body.getOrDefault("given_name", username)),
                username
        );

        List<String> rawRoles = extractRolesFromClaims(body);
        Role mappedRole = mapToQuickTestRole(rawRoles);

        return QuickBiteUserClaims.builder()
                .sub(sub)
                .username(username)
                .email(email)
                .emailVerified(emailVerified)
                .fullName(fullName)
                .rawRoles(rawRoles)
                .mappedRole(mappedRole)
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

    @SuppressWarnings("unchecked")
    private List<String> extractRolesFromClaims(Map<String, Object> claims) {
        List<String> result = new ArrayList<>();

        Object roleClaim = claims.get("role");
        if (roleClaim == null) {
            roleClaim = claims.get("roles");
        }
        if (roleClaim == null) {
            roleClaim = claims.get("http://schemas.microsoft.com/ws/2008/06/identity/claims/role");
        }

        if (roleClaim instanceof Collection<?>) {
            for (Object r : (Collection<?>) roleClaim) {
                if (r != null) result.add(r.toString().trim().toLowerCase());
            }
        } else if (roleClaim instanceof String roleStr) {
            String trimmed = roleStr.trim();
            if (trimmed.startsWith("[") && trimmed.endsWith("]")) {
                try {
                    List<String> parsed = objectMapper.readValue(trimmed, List.class);
                    for (String p : parsed) {
                        if (p != null) result.add(p.trim().toLowerCase());
                    }
                } catch (Exception ex) {
                    result.add(trimmed.toLowerCase());
                }
            } else {
                for (String part : trimmed.split("[,\\s]+")) {
                    if (!part.isBlank()) result.add(part.trim().toLowerCase());
                }
            }
        }

        return result;
    }

    /**
     * Role Mapping Matrix matching Section 4 of QuickBite SSO Guide:
     * - Admin Group -> Role.ADMIN
     * - Sub-Admin, Manager, Merchant, Teacher -> Role.TEACHER
     * - Others / Customer -> Role.STUDENT
     */
    public Role mapToQuickTestRole(List<String> roles) {
        Set<String> adminRoles = Set.of(
                "admin", "administrator", "superadmin", "system_admin", "quickbite-admin"
        );
        Set<String> teacherRoles = Set.of(
                "sub-admin", "subadmin", "sub_admin", "quickbite-sub-admin",
                "manager", "quickbite-manager",
                "merchant", "seller", "restaurant", "quickbite-merchant",
                "teacher", "staff"
        );

        for (String r : roles) {
            String clean = r.toLowerCase().trim();
            if (adminRoles.contains(clean)) {
                return Role.ADMIN;
            }
        }

        for (String r : roles) {
            String clean = r.toLowerCase().trim();
            if (teacherRoles.contains(clean)) {
                return Role.TEACHER;
            }
        }

        return Role.STUDENT;
    }
}
