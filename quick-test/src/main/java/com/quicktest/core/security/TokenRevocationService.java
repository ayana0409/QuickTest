package com.quicktest.core.security;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.stereotype.Service;

import java.time.Duration;
import java.util.UUID;

/**
 * Redis-backed token revocation and refresh-token rotation service.
 * Supports access token jti blacklisting on logout and refresh token reuse detection.
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class TokenRevocationService {

    private static final String ACCESS_BLACKLIST_PREFIX = "auth:blacklist:access:";
    private static final String REFRESH_FAMILY_PREFIX = "auth:refresh:family:";

    private final StringRedisTemplate stringRedisTemplate;

    /**
     * Blacklist an access token by its unique jti until its natural expiration.
     */
    public void revokeAccessToken(String jti, long remainingTtlMs) {
        if (jti == null || jti.isBlank() || remainingTtlMs <= 0) {
            return;
        }
        try {
            stringRedisTemplate.opsForValue().set(
                    ACCESS_BLACKLIST_PREFIX + jti,
                    "REVOKED",
                    Duration.ofMillis(remainingTtlMs)
            );
        } catch (Exception ex) {
            log.warn("Failed to blacklist access token jti={}: {}", jti, ex.getMessage());
        }
    }

    /**
     * Check whether an access token jti has been explicitly revoked.
     */
    public boolean isAccessTokenRevoked(String jti) {
        if (jti == null || jti.isBlank()) {
            return false;
        }
        try {
            return Boolean.TRUE.equals(stringRedisTemplate.hasKey(ACCESS_BLACKLIST_PREFIX + jti));
        } catch (Exception ex) {
            log.warn("Failed to check access token revocation for jti={}: {}", jti, ex.getMessage());
            return false;
        }
    }

    /**
     * Register a newly issued refresh token family in Redis.
     */
    public void registerRefreshToken(String familyId, String jti, UUID userId, long ttlMs) {
        if (familyId == null || jti == null || ttlMs <= 0) {
            return;
        }
        try {
            String value = (userId != null ? userId.toString() : "") + ":" + jti;
            stringRedisTemplate.opsForValue().set(
                    REFRESH_FAMILY_PREFIX + familyId,
                    value,
                    Duration.ofMillis(ttlMs)
            );
        } catch (Exception ex) {
            log.warn("Failed to register refresh token family={}: {}", familyId, ex.getMessage());
        }
    }

    /**
     * Validate and rotate a refresh token within its family.
     * Detects refresh token reuse: if an already-rotated jti is presented again,
     * the entire family is immediately revoked.
     *
     * @return true if valid and rotated to nextJti; false if revoked or reused
     */
    public boolean consumeAndRotateRefreshToken(String familyId, String presentedJti, String nextJti, UUID userId, long ttlMs) {
        if (familyId == null || familyId.isBlank() || presentedJti == null || presentedJti.isBlank()) {
            return false;
        }
        String key = REFRESH_FAMILY_PREFIX + familyId;
        try {
            String current = stringRedisTemplate.opsForValue().get(key);
            if (current == null || current.isBlank()) {
                return false;
            }
            String expectedJti = current.contains(":") ? current.substring(current.indexOf(':') + 1) : current;
            if (!expectedJti.equals(presentedJti)) {
                log.warn("Refresh token reuse detected for userId={}, familyId={}. Revoking entire family.", userId, familyId);
                stringRedisTemplate.delete(key);
                return false;
            }
            String nextValue = (userId != null ? userId.toString() : "") + ":" + nextJti;
            stringRedisTemplate.opsForValue().set(key, nextValue, Duration.ofMillis(Math.max(ttlMs, 1000L)));
            return true;
        } catch (Exception ex) {
            log.warn("Failed to rotate refresh token family={}: {}", familyId, ex.getMessage());
            return false;
        }
    }

    /**
     * Revoke an entire refresh token family (e.g. on logout).
     */
    public void revokeRefreshFamily(String familyId) {
        if (familyId == null || familyId.isBlank()) {
            return;
        }
        try {
            stringRedisTemplate.delete(REFRESH_FAMILY_PREFIX + familyId);
        } catch (Exception ex) {
            log.warn("Failed to revoke refresh token family={}: {}", familyId, ex.getMessage());
        }
    }
}
