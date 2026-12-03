package com.quicktest.core.security;

import io.jsonwebtoken.*;
import io.jsonwebtoken.io.Decoders;
import io.jsonwebtoken.security.Keys;
import io.jsonwebtoken.security.SecurityException;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.security.core.Authentication;
import org.springframework.stereotype.Component;

import javax.crypto.SecretKey;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.Date;
import java.util.List;
import java.util.UUID;

/**
 * Utility provider for generating, parsing, and validating JWT access & refresh tokens using JJWT 0.12.6.
 * Enforces strict token type separation ("access" vs "refresh") and distinct signing keys.
 */
@Slf4j
@Component
public class JwtTokenProvider {

    private final SecretKey accessSigningKey;
    private final SecretKey refreshSigningKey;
    private final long jwtExpirationMs;
    private final long jwtRefreshExpirationMs;

    @Autowired
    public JwtTokenProvider(
            @Value("${app.jwt.secret:${JWT_SECRET}}") String jwtSecret,
            @Value("${app.jwt.refresh-secret:${JWT_REFRESH_SECRET:}}") String jwtRefreshSecret,
            @Value("${app.jwt.expiration-ms:${JWT_EXPIRATION_MS:86400000}}") long jwtExpirationMs,
            @Value("${app.jwt.refresh-expiration-ms:${JWT_REFRESH_EXPIRATION_MS:604800000}}") long jwtRefreshExpirationMs
    ) {
        if (jwtSecret == null || jwtSecret.isBlank()) {
            throw new IllegalArgumentException("JWT secret key is missing. Please configure 'app.jwt.secret' or 'JWT_SECRET' environment variable.");
        }
        this.accessSigningKey = buildSigningKey(jwtSecret);
        if (jwtRefreshSecret != null && !jwtRefreshSecret.isBlank() && !jwtRefreshSecret.equals(jwtSecret)) {
            this.refreshSigningKey = buildSigningKey(jwtRefreshSecret);
        } else {
            this.refreshSigningKey = deriveSeparateKey(jwtSecret, ":quicktest:refresh-token-key");
        }
        this.jwtExpirationMs = jwtExpirationMs;
        this.jwtRefreshExpirationMs = jwtRefreshExpirationMs;
    }

    /**
     * Overloaded constructor for tests or components not specifying separate refresh secret.
     */
    public JwtTokenProvider(String jwtSecret, long jwtExpirationMs) {
        this(jwtSecret, "", jwtExpirationMs, 604800000L);
    }

    /**
     * Overloaded constructor for tests specifying refresh expiration.
     */
    public JwtTokenProvider(String jwtSecret, long jwtExpirationMs, long jwtRefreshExpirationMs) {
        this(jwtSecret, "", jwtExpirationMs, jwtRefreshExpirationMs);
    }

    private SecretKey buildSigningKey(String secret) {
        if (secret == null || secret.isBlank()) {
            throw new IllegalArgumentException("JWT signing secret must not be null or blank");
        }
        byte[] keyBytes;
        try {
            keyBytes = Decoders.BASE64.decode(secret);
            if (keyBytes.length < 32) {
                keyBytes = secret.getBytes(StandardCharsets.UTF_8);
            }
        } catch (Exception ex) {
            keyBytes = secret.getBytes(StandardCharsets.UTF_8);
        }
        if (keyBytes.length < 32) {
            throw new IllegalArgumentException("JWT signing secret must be at least 32 bytes (256 bits) for HS256");
        }
        return Keys.hmacShaKeyFor(keyBytes);
    }

    private SecretKey deriveSeparateKey(String secret, String domainSuffix) {
        try {
            MessageDigest digest = MessageDigest.getInstance("SHA-256");
            byte[] derived = digest.digest((secret + domainSuffix).getBytes(StandardCharsets.UTF_8));
            return Keys.hmacShaKeyFor(derived);
        } catch (NoSuchAlgorithmException ex) {
            throw new IllegalStateException("SHA-256 algorithm unavailable", ex);
        }
    }

    /**
     * Generate JWT access token from authenticated UserDetails.
     */
    public String generateToken(Authentication authentication) {
        UserDetailsImpl userPrincipal = (UserDetailsImpl) authentication.getPrincipal();
        String roleName = userPrincipal.getRole() != null ? userPrincipal.getRole().name() : "";
        int tokenVersion = userPrincipal.getTokenVersion() != null ? userPrincipal.getTokenVersion() : 0;
        return generateToken(userPrincipal.getId(), userPrincipal.getUsername(), userPrincipal.getEmail(), roleName, tokenVersion);
    }

    /**
     * Generate JWT access token with default tokenVersion = 0 (backward-compatible signature).
     */
    public String generateToken(UUID userId, String username, String email, String role) {
        return generateToken(userId, username, email, role, 0);
    }

    /**
     * Generate JWT access token directly from user properties with immutable userId subject, jti, and tokenVersion.
     */
    public String generateToken(UUID userId, String username, String email, String role, int tokenVersion) {
        Date now = new Date();
        Date expiryDate = new Date(now.getTime() + jwtExpirationMs);

        List<String> roles = role != null
                ? List.of(role.startsWith("ROLE_") ? role : "ROLE_" + role)
                : List.of();

        return Jwts.builder()
                .id(UUID.randomUUID().toString())
                .subject(userId.toString())
                .claim("type", "access")
                .claim("userId", userId.toString())
                .claim("username", username)
                .claim("email", email)
                .claim("roles", roles)
                .claim("role", role)
                .claim("tokenVersion", tokenVersion)
                .issuedAt(now)
                .expiration(expiryDate)
                .signWith(accessSigningKey, Jwts.SIG.HS256)
                .compact();
    }

    /**
     * Generate JWT refresh token with default tokenVersion and generated family/jti.
     */
    public String generateRefreshToken(UUID userId, String username, String email) {
        return generateRefreshToken(userId, username, email, 0, UUID.randomUUID().toString(), UUID.randomUUID().toString());
    }

    /**
     * Generate JWT refresh token signed with dedicated refresh key and rotation metadata.
     */
    public String generateRefreshToken(UUID userId, String username, String email, int tokenVersion, String familyId, String jti) {
        Date now = new Date();
        Date expiryDate = new Date(now.getTime() + jwtRefreshExpirationMs);

        return Jwts.builder()
                .id(jti)
                .subject(userId.toString())
                .claim("type", "refresh")
                .claim("familyId", familyId)
                .claim("userId", userId.toString())
                .claim("username", username)
                .claim("email", email)
                .claim("tokenVersion", tokenVersion)
                .issuedAt(now)
                .expiration(expiryDate)
                .signWith(refreshSigningKey, Jwts.SIG.HS256)
                .compact();
    }

    /**
     * Extract username claim (falls back to subject for legacy tokens).
     */
    public String getUsernameFromToken(String token) {
        Claims claims = extractAllClaims(token);
        String username = claims.get("username", String.class);
        return (username != null && !username.isBlank()) ? username : claims.getSubject();
    }

    /**
     * Extract immutable userId from token.
     */
    public UUID getUserIdFromToken(String token) {
        Claims claims = extractAllClaims(token);
        String userIdStr = claims.get("userId", String.class);
        if (userIdStr != null && !userIdStr.isBlank()) {
            return UUID.fromString(userIdStr);
        }
        return claims.getSubject() != null ? UUID.fromString(claims.getSubject()) : null;
    }

    /**
     * Extract jti claim from an access token.
     */
    public String getJtiFromToken(String token) {
        return extractAllClaims(token).getId();
    }

    /**
     * Extract tokenVersion claim from an access token (defaults to 0).
     */
    public int getTokenVersionFromToken(String token) {
        Integer version = extractAllClaims(token).get("tokenVersion", Integer.class);
        return version != null ? version : 0;
    }

    /**
     * Compute remaining lifetime in milliseconds for an access token.
     */
    public long getRemainingExpirationMs(String token) {
        Date exp = extractAllClaims(token).getExpiration();
        if (exp == null) {
            return 0L;
        }
        return Math.max(0L, exp.getTime() - System.currentTimeMillis());
    }

    /**
     * Extract roles list from token.
     */
    @SuppressWarnings("unchecked")
    public List<String> getRolesFromToken(String token) {
        Claims claims = extractAllClaims(token);
        Object rolesObj = claims.get("roles");
        if (rolesObj instanceof List<?>) {
            return (List<String>) rolesObj;
        }
        String singleRole = claims.get("role", String.class);
        if (singleRole != null) {
            return List.of(singleRole.startsWith("ROLE_") ? singleRole : "ROLE_" + singleRole);
        }
        return List.of();
    }

    /**
     * Extract all claims payload from an access token.
     */
    public Claims extractAllClaims(String token) {
        return Jwts.parser()
                .verifyWith(accessSigningKey)
                .build()
                .parseSignedClaims(token)
                .getPayload();
    }

    /**
     * Extract all claims payload from a refresh token using the refresh signing key.
     */
    public Claims extractRefreshClaims(String refreshToken) {
        return Jwts.parser()
                .verifyWith(refreshSigningKey)
                .build()
                .parseSignedClaims(refreshToken)
                .getPayload();
    }

    /**
     * Validate JWT access token (enforces access signing key and type="access").
     */
    public boolean validateToken(String authToken) {
        return validateAccessToken(authToken);
    }

    /**
     * Strictly validate an access token: verifies signature with access key and rejects refresh tokens.
     */
    public boolean validateAccessToken(String authToken) {
        try {
            Claims claims = Jwts.parser()
                    .verifyWith(accessSigningKey)
                    .build()
                    .parseSignedClaims(authToken)
                    .getPayload();
            return "access".equals(claims.get("type", String.class));
        } catch (SecurityException | MalformedJwtException ex) {
            log.warn("Invalid JWT access signature or malformed token: {}", ex.getMessage());
        } catch (ExpiredJwtException ex) {
            log.warn("Expired JWT access token: {}", ex.getMessage());
        } catch (UnsupportedJwtException ex) {
            log.warn("Unsupported JWT access token: {}", ex.getMessage());
        } catch (IllegalArgumentException ex) {
            log.warn("JWT claims string is empty or null: {}", ex.getMessage());
        }
        return false;
    }

    /**
     * Strictly validate a refresh token: verifies signature with refresh key and requires type="refresh".
     */
    public boolean validateRefreshToken(String refreshToken) {
        try {
            Claims claims = Jwts.parser()
                    .verifyWith(refreshSigningKey)
                    .build()
                    .parseSignedClaims(refreshToken)
                    .getPayload();
            return "refresh".equals(claims.get("type", String.class));
        } catch (SecurityException | MalformedJwtException ex) {
            log.warn("Invalid JWT refresh signature or malformed token: {}", ex.getMessage());
        } catch (ExpiredJwtException ex) {
            log.warn("Expired JWT refresh token: {}", ex.getMessage());
        } catch (UnsupportedJwtException ex) {
            log.warn("Unsupported JWT refresh token: {}", ex.getMessage());
        } catch (IllegalArgumentException ex) {
            log.warn("JWT refresh claims string is empty or null: {}", ex.getMessage());
        }
        return false;
    }

    public long getExpirationMs() {
        return jwtExpirationMs;
    }

    public long getRefreshExpirationMs() {
        return jwtRefreshExpirationMs;
    }
}
