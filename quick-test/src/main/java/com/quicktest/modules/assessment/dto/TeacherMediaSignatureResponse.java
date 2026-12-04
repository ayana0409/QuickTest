package com.quicktest.modules.assessment.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

/**
 * Signed upload parameters returned to authorized teachers/admins for direct browser-to-Cloudinary uploads.
 */
@Data
@Builder
@NoArgsConstructor
@AllArgsConstructor
public class TeacherMediaSignatureResponse {
    private String cloudName;
    private String apiKey;
    private Long timestamp;
    private String signature;
    private String folder;
    private String allowedFormats;
    private String transformation;
}
