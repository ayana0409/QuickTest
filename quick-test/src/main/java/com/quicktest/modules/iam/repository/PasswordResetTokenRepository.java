package com.quicktest.modules.iam.repository;

import com.quicktest.modules.iam.entity.PasswordResetToken;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.time.LocalDateTime;
import java.util.Optional;
import java.util.UUID;

/**
 * Repository for managing hashed one-time password reset tokens with atomic single-use guarantees.
 */
@Repository
public interface PasswordResetTokenRepository extends JpaRepository<PasswordResetToken, UUID> {

    Optional<PasswordResetToken> findByTokenHash(String tokenHash);

    /**
     * Atomically mark an unused, unexpired token as used to prevent race conditions and replay attacks.
     *
     * @return number of rows updated (1 if valid and claimed, 0 if invalid, expired, or already used).
     */
    @Modifying
    @Query("UPDATE PasswordResetToken t SET t.usedAt = :now " +
           "WHERE t.tokenHash = :tokenHash AND t.usedAt IS NULL AND t.expiresAt > :now")
    int markTokenAsUsedIfValid(@Param("tokenHash") String tokenHash, @Param("now") LocalDateTime now);

    /**
     * Invalidate any remaining unused reset tokens for the user after a successful password reset.
     */
    @Modifying
    @Query("UPDATE PasswordResetToken t SET t.usedAt = :now WHERE t.userId = :userId AND t.usedAt IS NULL")
    int invalidateAllUnusedTokensForUser(@Param("userId") UUID userId, @Param("now") LocalDateTime now);

    /**
     * Purge expired reset token records older than the retention cutoff.
     */
    @Modifying
    @Query("DELETE FROM PasswordResetToken t WHERE t.expiresAt < :cutoff")
    int deleteExpiredTokensBefore(@Param("cutoff") LocalDateTime cutoff);
}
