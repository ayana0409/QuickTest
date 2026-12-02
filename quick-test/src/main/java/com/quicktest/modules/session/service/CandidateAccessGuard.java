package com.quicktest.modules.session.service;

import com.quicktest.config.CloudinaryProperties;
import com.quicktest.core.exception.AppException;
import com.quicktest.modules.session.dto.AttemptMetadataDto;
import com.quicktest.modules.session.entity.ExamAttempt;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Component;

import java.util.UUID;
import java.util.regex.Pattern;

/**
 * Centralized guard verifying candidate ownership for exam attempts and
 * validating proctoring evidence URLs before persistence or caching.
 */
@Component
@RequiredArgsConstructor
public class CandidateAccessGuard {

    private static final int MAX_EVIDENCE_URL_LENGTH = 512;

    private final CloudinaryProperties cloudinaryProperties;

    /**
     * Verify that the caller (authenticated user or guest) owns the target exam attempt.
     * Rejects null/blank guest identifiers on guest attempts.
     */
    public void verifyAttemptOwnership(ExamAttempt attempt, UUID currentUserId, String guestIdentifier) {
        if (attempt == null) {
            throw new AccessDeniedException("Exam attempt not found");
        }
        UUID ownerUserId = attempt.getUser() != null ? attempt.getUser().getId() : null;
        verifyAttemptOwnership(ownerUserId, attempt.getGuestIdentifier(), currentUserId, guestIdentifier);
    }

    /**
     * Verify ownership against lightweight cached metadata without hitting PostgreSQL.
     */
    public void verifyAttemptOwnership(AttemptMetadataDto metadata, UUID currentUserId, String guestIdentifier) {
        if (metadata == null) {
            throw new AccessDeniedException("Exam attempt metadata not found");
        }
        verifyAttemptOwnership(metadata.getUserId(), metadata.getGuestIdentifier(), currentUserId, guestIdentifier);
    }

    /**
     * Core ownership verification for both registered users and anonymous guests.
     */
    public void verifyAttemptOwnership(UUID attemptUserId, String attemptGuestId, UUID currentUserId, String guestIdentifier) {
        if (attemptUserId != null) {
            if (currentUserId == null || !attemptUserId.equals(currentUserId)) {
                throw new AccessDeniedException("You do not have permission to access this exam attempt");
            }
        } else {
            if (guestIdentifier == null || guestIdentifier.isBlank()
                    || attemptGuestId == null || attemptGuestId.isBlank()
                    || !guestIdentifier.trim().equalsIgnoreCase(attemptGuestId.trim())) {
                throw new AccessDeniedException("Guest identifier is required and does not match this exam attempt");
            }
        }
    }

    /**
     * Validate that a proctoring evidence URL points strictly to the authorized
     * Cloudinary proctoring folder for the specified attempt.
     */
    public String validateEvidenceUrl(UUID attemptId, String evidenceUrl) {
        if (evidenceUrl == null || evidenceUrl.isBlank()) {
            return null;
        }
        String trimmed = evidenceUrl.trim();
        if (trimmed.length() > MAX_EVIDENCE_URL_LENGTH || trimmed.contains("..")) {
            throw new AppException("Invalid proctoring evidence URL", HttpStatus.BAD_REQUEST);
        }
        String cloudName = cloudinaryProperties.getCloudName();
        if (cloudName == null || cloudName.isBlank()) {
            throw new AppException("Cloudinary cloud name is not configured", HttpStatus.INTERNAL_SERVER_ERROR);
        }
        String regex = "^https://res\\.cloudinary\\.com/" + Pattern.quote(cloudName.trim())
                + "/image/upload/(v\\d+/)?quick-test/proctoring/" + Pattern.quote(attemptId.toString())
                + "/[a-zA-Z0-9._/-]+$";
        if (!trimmed.matches(regex)) {
            throw new AppException("Evidence URL must originate from the authorized proctoring folder", HttpStatus.BAD_REQUEST);
        }
        return trimmed;
    }
}
