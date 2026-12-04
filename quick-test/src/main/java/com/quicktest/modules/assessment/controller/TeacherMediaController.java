package com.quicktest.modules.assessment.controller;

import com.cloudinary.Cloudinary;
import com.quicktest.config.CloudinaryProperties;
import com.quicktest.core.common.ApiResponse;
import com.quicktest.core.exception.AppException;
import com.quicktest.core.service.CloudinaryStorageService;
import com.quicktest.core.service.MediaBatchUploadService;
import com.quicktest.modules.assessment.dto.BatchUploadStatusResponse;
import com.quicktest.modules.assessment.dto.MediaUploadResponse;
import com.quicktest.modules.assessment.dto.TeacherMediaSignatureResponse;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.util.HashMap;
import java.util.List;
import java.util.Map;

/**
 * REST controller providing signed direct upload signatures and legacy
 * synchronous/asynchronous media upload capabilities for teachers.
 */
@Slf4j
@RestController
@RequestMapping("/api/teacher/media")
@PreAuthorize("hasRole('TEACHER')")
@RequiredArgsConstructor
public class TeacherMediaController {

    private static final String DEFAULT_ALLOWED_FORMATS = "jpg,jpeg,png,webp,gif";
    private static final String DEFAULT_TRANSFORMATION = "c_limit,w_1920,h_1920,q_auto";

    private final CloudinaryStorageService cloudinaryStorageService;
    private final MediaBatchUploadService mediaBatchUploadService;
    private final Cloudinary cloudinary;
    private final CloudinaryProperties cloudinaryProperties;

    /**
     * Generates a signed Cloudinary upload signature so the browser uploads images
     * directly to Cloudinary without buffering bytes inside JVM heap or RabbitMQ.
     */
    @PostMapping("/upload-signature")
    @PreAuthorize("hasAnyRole('TEACHER', 'ADMIN')")
    public ResponseEntity<ApiResponse<TeacherMediaSignatureResponse>> getUploadSignature(
            @RequestParam(value = "folderType", defaultValue = "questions") String folderType) {
        if (cloudinaryProperties.getCloudName() == null || cloudinaryProperties.getCloudName().isBlank()
                || cloudinaryProperties.getApiKey() == null || cloudinaryProperties.getApiKey().isBlank()
                || cloudinaryProperties.getApiSecret() == null || cloudinaryProperties.getApiSecret().isBlank()) {
            throw new AppException("Cloudinary credentials are not configured", HttpStatus.SERVICE_UNAVAILABLE);
        }

        String folder = "options".equalsIgnoreCase(folderType)
                ? cloudinaryProperties.getStorage().getOptionFolder()
                : cloudinaryProperties.getStorage().getQuestionFolder();

        long timestamp = System.currentTimeMillis() / 1000L;
        Map<String, Object> paramsToSign = new HashMap<>();
        paramsToSign.put("timestamp", timestamp);
        paramsToSign.put("folder", folder);
        paramsToSign.put("allowed_formats", DEFAULT_ALLOWED_FORMATS);
        paramsToSign.put("transformation", DEFAULT_TRANSFORMATION);

        String signature = cloudinary.apiSignRequest(paramsToSign, cloudinaryProperties.getApiSecret());

        TeacherMediaSignatureResponse response = TeacherMediaSignatureResponse.builder()
                .cloudName(cloudinaryProperties.getCloudName())
                .apiKey(cloudinaryProperties.getApiKey())
                .timestamp(timestamp)
                .signature(signature)
                .folder(folder)
                .allowedFormats(DEFAULT_ALLOWED_FORMATS)
                .transformation(DEFAULT_TRANSFORMATION)
                .build();

        return ResponseEntity.ok(ApiResponse.success(response, "Upload signature generated"));
    }

    /**
     * Single synchronous image upload to Cloudinary.
     *
     * @deprecated Prefer {@code POST /api/teacher/media/upload-signature} with direct browser upload.
     */
    @Deprecated
    @PostMapping("/upload")
    public ResponseEntity<ApiResponse<MediaUploadResponse>> uploadSingle(
            @RequestParam(value = "file", required = false) MultipartFile file,
            @RequestParam(value = "folderType", defaultValue = "questions") String folderType) {
        log.info("Received single media upload request: file={}, folderType={}",
                file != null ? file.getOriginalFilename() : "null", folderType);
        if (file == null || file.isEmpty()) {
            throw new AppException("Uploaded file must not be empty", HttpStatus.BAD_REQUEST);
        }
        MediaUploadResponse response = cloudinaryStorageService.uploadSingle(file, folderType);
        return ResponseEntity.ok(ApiResponse.success(response, "Media uploaded successfully"));
    }

    /**
     * Asynchronous batch image upload via RabbitMQ and Redis.
     *
     * @deprecated Prefer {@code POST /api/teacher/media/upload-signature} with direct browser upload.
     */
    @Deprecated
    @PostMapping("/batch-upload")
    public ResponseEntity<ApiResponse<Map<String, String>>> uploadBatch(
            @RequestParam(value = "files", required = false) List<MultipartFile> files,
            @RequestParam(value = "folderType", defaultValue = "questions") String folderType) {
        log.info("Received batch media upload request: count={}, folderType={}",
                files != null ? files.size() : 0, folderType);
        if (files == null || files.isEmpty()) {
            throw new AppException("No files provided for batch upload", HttpStatus.BAD_REQUEST);
        }
        String batchId = mediaBatchUploadService.initBatchUpload(files, folderType);
        return ResponseEntity
                .status(HttpStatus.ACCEPTED)
                .body(ApiResponse.success(Map.of("batchId", batchId), "Batch upload accepted and processing"));
    }

    /**
     * Check asynchronous batch upload progress and retrieve uploaded URLs.
     */
    @GetMapping("/batch/{batchId}/status")
    public ResponseEntity<ApiResponse<BatchUploadStatusResponse>> getBatchStatus(
            @PathVariable("batchId") String batchId) {
        BatchUploadStatusResponse response = mediaBatchUploadService.getBatchStatus(batchId);
        return ResponseEntity.ok(ApiResponse.success(response, "Batch status retrieved"));
    }
}
