package com.quicktest.modules.assessment.service;

import com.quicktest.config.CacheConfig;
import com.quicktest.config.RabbitMQConfig;
import com.quicktest.core.exception.AppException;
import com.quicktest.core.exception.ResourceNotFoundException;
import com.quicktest.core.logging.AuditLog;
import com.quicktest.modules.assessment.dto.ExamCloneTaskMessage;
import com.quicktest.modules.assessment.dto.ExamCloneTaskMessage.ImageCloneItem;
import com.quicktest.modules.assessment.dto.ExamCreateRequest;
import com.quicktest.modules.assessment.dto.ExamDetailResponse;
import com.quicktest.modules.assessment.dto.ExamDuplicateRequest;
import com.quicktest.modules.assessment.dto.ExamRepublishRequest;
import com.quicktest.modules.assessment.dto.ExamSummaryResponse;
import com.quicktest.modules.assessment.dto.ExamUpdateRequest;
import com.quicktest.modules.assessment.dto.QuestionResponse;
import com.quicktest.modules.assessment.entity.AnswerOption;
import com.quicktest.modules.assessment.entity.Exam;
import com.quicktest.modules.assessment.entity.ExamStatus;
import com.quicktest.modules.assessment.entity.Question;
import com.quicktest.modules.assessment.repository.AnswerOptionRepository;
import com.quicktest.modules.assessment.repository.ExamRepository;
import com.quicktest.modules.assessment.repository.QuestionRepository;
import com.quicktest.core.service.MediaDeleteProducer;
import com.quicktest.modules.iam.entity.User;
import com.quicktest.modules.session.service.ExamSessionService;
import com.quicktest.modules.session.service.RedisExamSessionService;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.amqp.rabbit.core.RabbitTemplate;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.cache.annotation.CacheEvict;
import org.springframework.cache.annotation.Cacheable;
import org.springframework.cache.annotation.Caching;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;

import java.security.SecureRandom;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.Collections;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.stream.Collectors;
import com.quicktest.modules.assessment.dto.PublicExamCardResponse;

/**
 * Service implementation managing exam authoring, access codes, lifecycle
 * transitions,
 * and teacher ownership checks.
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class ExamServiceImpl implements ExamService {

    private static final String ALPHANUMERIC_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
    private static final SecureRandom SECURE_RANDOM = new SecureRandom();

    @Autowired(required = false)
    private RedisExamSessionService redisExamSessionService;

    private void evictGradingKeySafely(UUID examId) {
        if (redisExamSessionService != null && examId != null) {
            redisExamSessionService.evictExamGradingKey(examId);
        }
    }

    private final ExamRepository examRepository;
    private final QuestionRepository questionRepository;
    private final AnswerOptionRepository answerOptionRepository;
    private final MediaDeleteProducer mediaDeleteProducer;
    private final ExamSessionService examSessionService;
    private final RabbitTemplate rabbitTemplate;

    @Override
    @Transactional
    // Evict teacher-exams, admin-exams and admin-dashboard: totalExams count and
    // exam list change
    @Caching(evict = {
            @CacheEvict(value = CacheConfig.CACHE_TEACHER_EXAMS, allEntries = true),
            @CacheEvict(value = CacheConfig.CACHE_ADMIN_EXAMS, allEntries = true),
            @CacheEvict(value = CacheConfig.CACHE_ADMIN_DASHBOARD, key = "'global'"),
            @CacheEvict(value = CacheConfig.CACHE_TEACHER_DASHBOARD, key = "#teacher.id", condition = "#teacher != null && #teacher.id != null")
    })
    @AuditLog(module = "EXAM", action = "CREATE_EXAM")
    public ExamDetailResponse createExam(ExamCreateRequest request, User teacher) {
        // 1. Validate start and end time constraints
        validateTimeWindow(request.getStartTime(), request.getEndTime());

        // 2. Resolve access code (custom provided or securely generated)
        String accessCode = resolveAccessCode(request.getAccessCode());

        boolean isProctoring = Boolean.TRUE.equals(request.getIsProctoringEnabled());
        boolean isCameraProctoring = isProctoring && Boolean.TRUE.equals(request.getIsCameraProctoringEnabled());

        // 3. Build and persist domain entity
        Exam exam = Exam.builder()
                .title(request.getTitle().trim())
                .accessCode(accessCode)
                .description(request.getDescription() != null ? request.getDescription().trim() : null)
                .status(ExamStatus.DRAFT)
                .durationMinutes(request.getDurationMinutes())
                .maxAttempts(request.getMaxAttempts() != null ? request.getMaxAttempts() : 1)
                .shuffleQuestions(request.getShuffleQuestions() != null ? request.getShuffleQuestions() : true)
                .shuffleOptions(request.getShuffleOptions() != null ? request.getShuffleOptions() : true)
                .isProctoringEnabled(isProctoring)
                .isCameraProctoringEnabled(isCameraProctoring)
                .showResultsToStudents(
                        request.getShowResultsToStudents() != null ? request.getShowResultsToStudents() : true)
                .maxViolations(request.getMaxViolations() != null ? request.getMaxViolations() : 5)
                .isPrivate(request.getIsPrivate() != null ? request.getIsPrivate() : true)
                .startTime(request.getStartTime())
                .endTime(request.getEndTime())
                .createdBy(teacher)
                .questions(new ArrayList<>())
                .build();

        Exam savedExam = examRepository.save(exam);
        return ExamDetailResponse.fromEntity(savedExam);
    }

    @Override
    @Transactional
    // Evict teacher-exams, admin-exams and admin-dashboard: totalExams count and
    // exam list change
    @Caching(evict = {
            @CacheEvict(value = CacheConfig.CACHE_TEACHER_EXAMS, allEntries = true),
            @CacheEvict(value = CacheConfig.CACHE_ADMIN_EXAMS, allEntries = true),
            @CacheEvict(value = CacheConfig.CACHE_ADMIN_DASHBOARD, key = "'global'"),
            @CacheEvict(value = CacheConfig.CACHE_TEACHER_DASHBOARD, key = "#teacher.id", condition = "#teacher != null && #teacher.id != null")
    })
    @AuditLog(module = "EXAM", action = "UPDATE_EXAM")
    public ExamDetailResponse updateExam(UUID examId, ExamUpdateRequest request, User teacher) {
        Exam exam = findExamWithCreatorOrThrow(examId);
        verifyOwnership(exam, teacher);

        // Validate time window
        validateTimeWindow(request.getStartTime(), request.getEndTime());

        // Update fields
        exam.setTitle(request.getTitle().trim());
        exam.setDescription(request.getDescription() != null ? request.getDescription().trim() : null);
        exam.setDurationMinutes(request.getDurationMinutes());
        if (request.getMaxAttempts() != null) {
            exam.setMaxAttempts(request.getMaxAttempts());
        }
        if (request.getShuffleQuestions() != null) {
            exam.setShuffleQuestions(request.getShuffleQuestions());
        }
        if (request.getShuffleOptions() != null) {
            exam.setShuffleOptions(request.getShuffleOptions());
        }
        if (request.getIsProctoringEnabled() != null) {
            exam.setIsProctoringEnabled(request.getIsProctoringEnabled());
            if (!Boolean.TRUE.equals(request.getIsProctoringEnabled())) {
                exam.setIsCameraProctoringEnabled(false);
            }
        }
        if (request.getIsCameraProctoringEnabled() != null) {
            exam.setIsCameraProctoringEnabled(Boolean.TRUE.equals(exam.getIsProctoringEnabled())
                    && Boolean.TRUE.equals(request.getIsCameraProctoringEnabled()));
        }
        if (request.getShowResultsToStudents() != null) {
            exam.setShowResultsToStudents(request.getShowResultsToStudents());
        }
        if (request.getMaxViolations() != null) {
            exam.setMaxViolations(request.getMaxViolations());
        }
        if (request.getIsPrivate() != null) {
            exam.setIsPrivate(request.getIsPrivate());
        }
        exam.setStartTime(request.getStartTime());
        exam.setEndTime(request.getEndTime());

        Exam updatedExam = examRepository.save(exam);
        evictGradingKeySafely(examId);
        List<QuestionResponse> questions = fetchQuestionsWithOptions(examId);
        return ExamDetailResponse.fromEntityWithQuestions(updatedExam, questions);
    }

    @Override
    @Transactional
    // Evict teacher-exams + admin-exams + admin-dashboard: exam count and list
    // change after deletion
    @Caching(evict = {
            @CacheEvict(value = CacheConfig.CACHE_TEACHER_EXAMS, allEntries = true),
            @CacheEvict(value = CacheConfig.CACHE_ADMIN_EXAMS, allEntries = true),
            @CacheEvict(value = CacheConfig.CACHE_ADMIN_DASHBOARD, key = "'global'"),
            @CacheEvict(value = CacheConfig.CACHE_TEACHER_DASHBOARD, key = "#teacher.id", condition = "#teacher != null && #teacher.id != null")
    })
    @AuditLog(module = "EXAM", action = "DELETE_EXAM")
    public void deleteExam(UUID examId, User teacher) {
        Exam exam = findExamWithCreatorOrThrow(examId);
        verifyOwnership(exam, teacher);

        // Only DRAFT exams can be deleted
        if (exam.getStatus() != ExamStatus.DRAFT) {
            throw new AppException(
                    "Cannot delete an exam that has been " + exam.getStatus() + ". Only DRAFT exams can be deleted.");
        }

        // 1. Gather all media identifiers (questions & answer options) in fast
        // lightweight queries
        List<String> mediaIdentifiers = new ArrayList<>();
        mediaIdentifiers.addAll(questionRepository.findImageIdentifiersByExamId(examId));
        mediaIdentifiers.addAll(answerOptionRepository.findImageIdentifiersByExamId(examId));

        // 2. Fast bulk deletion in DB: AnswerOptions -> Questions -> Exam
        answerOptionRepository.deleteByExamId(examId);
        questionRepository.deleteByExamId(examId);
        examRepository.deleteExamById(examId);
        evictGradingKeySafely(examId);

        // 3. Offload media deletions to RabbitMQ strictly AFTER transaction commits
        if (!mediaIdentifiers.isEmpty()) {
            if (TransactionSynchronizationManager.isActualTransactionActive()) {
                TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
                    @Override
                    public void afterCommit() {
                        log.info(
                                "Exam deletion transaction committed. Offloading {} media items to RabbitMQ for examId={}",
                                mediaIdentifiers.size(), examId);
                        mediaDeleteProducer.sendDeleteBatches(examId, mediaIdentifiers, "EXAM_DELETION");
                    }
                });
            } else {
                mediaDeleteProducer.sendDeleteBatches(examId, mediaIdentifiers, "EXAM_DELETION");
            }
        }
    }

    @Override
    @Transactional(readOnly = true)
    // Cache teacher exam list: single paginated query per teacher filtered by
    // status/search
    // Key includes teacher.id to prevent cross-teacher cache leaks
    @Cacheable(value = CacheConfig.CACHE_TEACHER_EXAMS, key = "#teacher.id + ':' + (#search != null ? #search.trim() : '') + ':' + (#status != null ? #status.name() : 'ALL') + ':' + #pageable.pageNumber + ':' + #pageable.pageSize")
    public Page<ExamSummaryResponse> getTeacherExams(User teacher, String search, ExamStatus status,
            Pageable pageable) {
        String pattern = (search != null && !search.trim().isBlank())
                ? "%" + search.trim().toLowerCase() + "%"
                : null;
        return examRepository.findSummariesByTeacherId(teacher.getId(), status, pattern, pageable);
    }

    @Override
    @Transactional(readOnly = true)
    public Page<ExamSummaryResponse> getTeacherExams(User teacher, Pageable pageable) {
        return getTeacherExams(teacher, null, null, pageable);
    }

    @Override
    @Transactional(readOnly = true)
    public ExamDetailResponse getExamDetail(UUID examId, User teacher) {
        Exam exam = findExamWithCreatorOrThrow(examId);
        verifyOwnership(exam, teacher);

        List<QuestionResponse> questions = fetchQuestionsWithOptions(examId);
        return ExamDetailResponse.fromEntityWithQuestions(exam, questions);
    }

    @Override
    @Transactional
    // Evict caches: exam status changes (DRAFT→PUBLISHED) affect list filters and
    // admin dashboard stats
    @Caching(evict = {
            @CacheEvict(value = CacheConfig.CACHE_TEACHER_EXAMS, allEntries = true),
            @CacheEvict(value = CacheConfig.CACHE_ADMIN_EXAMS, allEntries = true),
            @CacheEvict(value = CacheConfig.CACHE_ADMIN_DASHBOARD, key = "'global'"),
            @CacheEvict(value = CacheConfig.CACHE_TEACHER_DASHBOARD, key = "#teacher.id", condition = "#teacher != null && #teacher.id != null")
    })
    @AuditLog(module = "EXAM", action = "PUBLISH_EXAM")
    public ExamDetailResponse publishExam(UUID examId, User teacher) {
        Exam exam = findExamWithCreatorOrThrow(examId);
        verifyOwnership(exam, teacher);

        if (exam.getStatus() == ExamStatus.PUBLISHED) {
            throw new AppException("Exam is already published");
        }

        // Business rule: Must contain at least one question
        long questionCount = questionRepository.countByExamId(examId);
        if (questionCount == 0) {
            throw new AppException(
                    "Cannot publish an exam without any questions. Please add at least one question first.");
        }

        if (exam.getEndTime() != null && exam.getEndTime().isBefore(LocalDateTime.now())) {
            throw new AppException("Thời gian kết thúc của đề thi đã qua (" + exam.getEndTime()
                    + "). Vui lòng cập nhật thời gian kết thúc trước khi mở lại đề thi.");
        }

        exam.setStatus(ExamStatus.PUBLISHED);
        Exam publishedExam = examRepository.save(exam);
        evictGradingKeySafely(examId);
        if (redisExamSessionService != null) {
            redisExamSessionService.clearExamClosedFlag(examId);
        }

        List<QuestionResponse> questions = fetchQuestionsWithOptions(examId);
        return ExamDetailResponse.fromEntityWithQuestions(publishedExam, questions);
    }

    @Override
    @Transactional
    // Evict caches: exam status changes (PUBLISHED→CLOSED) affect list filters and
    // admin dashboard stats
    @Caching(evict = {
            @CacheEvict(value = CacheConfig.CACHE_TEACHER_EXAMS, allEntries = true),
            @CacheEvict(value = CacheConfig.CACHE_ADMIN_EXAMS, allEntries = true),
            @CacheEvict(value = CacheConfig.CACHE_ADMIN_DASHBOARD, key = "'global'"),
            @CacheEvict(value = CacheConfig.CACHE_TEACHER_DASHBOARD, key = "#teacher.id", condition = "#teacher != null && #teacher.id != null")
    })
    @AuditLog(module = "EXAM", action = "CLOSE_EXAM")
    public ExamDetailResponse closeExam(UUID examId, User teacher) {
        Exam exam = findExamWithCreatorOrThrow(examId);
        verifyOwnership(exam, teacher);

        if (exam.getStatus() == ExamStatus.CLOSED) {
            throw new AppException("Exam is already closed");
        }

        exam.setStatus(ExamStatus.CLOSED);
        Exam closedExam = examRepository.save(exam);
        evictGradingKeySafely(examId);

        // Automatically collect and submit all active in-progress attempts for this
        // closed exam
        examSessionService.autoSubmitActiveAttemptsForExam(examId, "Exam closed by teacher");

        List<QuestionResponse> questions = fetchQuestionsWithOptions(examId);
        return ExamDetailResponse.fromEntityWithQuestions(closedExam, questions);
    }

    @Override
    @Transactional
    // Evict caches: exam status changes (CLOSED→PUBLISHED) affect list filters and
    // admin dashboard stats
    @Caching(evict = {
            @CacheEvict(value = CacheConfig.CACHE_TEACHER_EXAMS, allEntries = true),
            @CacheEvict(value = CacheConfig.CACHE_ADMIN_EXAMS, allEntries = true),
            @CacheEvict(value = CacheConfig.CACHE_ADMIN_DASHBOARD, key = "'global'"),
            @CacheEvict(value = CacheConfig.CACHE_TEACHER_DASHBOARD, key = "#teacher.id", condition = "#teacher != null && #teacher.id != null")
    })
    public ExamDetailResponse republishExam(UUID examId, ExamRepublishRequest request, User teacher) {
        log.info("Republishing exam ID: {} by teacher ID: {}", examId, teacher.getId());

        Exam exam = findExamWithCreatorOrThrow(examId);
        verifyOwnership(exam, teacher);

        if (exam.getStatus() == ExamStatus.PUBLISHED) {
            throw new AppException("Exam is already published");
        }

        // Business rule: Must contain at least one question
        long questionCount = questionRepository.countByExamId(examId);
        if (questionCount == 0) {
            throw new AppException(
                    "Cannot publish an exam without any questions. Please add at least one question first.");
        }

        // Update optional schedule parameters
        if (request != null) {
            if (request.getStartTime() != null) {
                exam.setStartTime(request.getStartTime());
            }
            if (request.getEndTime() != null) {
                exam.setEndTime(request.getEndTime());
            }
            if (request.getDurationMinutes() != null) {
                exam.setDurationMinutes(request.getDurationMinutes());
            }
            if (request.getMaxAttempts() != null) {
                exam.setMaxAttempts(request.getMaxAttempts());
            }
        }

        validateTimeWindow(exam.getStartTime(), exam.getEndTime());

        if (exam.getEndTime() != null && exam.getEndTime().isBefore(LocalDateTime.now())) {
            throw new AppException(
                    "Thời gian kết thúc của đề thi phải sau thời điểm hiện tại (" + LocalDateTime.now() + ")");
        }

        exam.setStatus(ExamStatus.PUBLISHED);
        Exam republishedExam = examRepository.save(exam);
        evictGradingKeySafely(examId);
        if (redisExamSessionService != null) {
            redisExamSessionService.clearExamClosedFlag(examId);
        }
        log.info("Exam ID: {} successfully republished", examId);

        List<QuestionResponse> questions = fetchQuestionsWithOptions(examId);
        return ExamDetailResponse.fromEntityWithQuestions(republishedExam, questions);
    }

    @Override
    @Transactional
    // Evict teacher-exams + admin-exams + admin-dashboard: a new duplicate exam
    // appears in the list
    @Caching(evict = {
            @CacheEvict(value = CacheConfig.CACHE_TEACHER_EXAMS, allEntries = true),
            @CacheEvict(value = CacheConfig.CACHE_ADMIN_EXAMS, allEntries = true),
            @CacheEvict(value = CacheConfig.CACHE_ADMIN_DASHBOARD, key = "'global'"),
            @CacheEvict(value = CacheConfig.CACHE_TEACHER_DASHBOARD, key = "#teacher.id", condition = "#teacher != null && #teacher.id != null")
    })
    @AuditLog(module = "EXAM", action = "DUPLICATE_EXAM")
    public ExamDetailResponse duplicateExam(UUID examId, ExamDuplicateRequest request, User teacher) {

        Exam sourceExam = findExamWithCreatorOrThrow(examId);
        verifyOwnership(sourceExam, teacher);

        // 1. Determine title and generate new unique access code
        String newTitle = (request != null && request.getTitle() != null && !request.getTitle().isBlank())
                ? request.getTitle().trim()
                : "[Bản sao] " + sourceExam.getTitle();

        String newAccessCode = resolveAccessCode(null);

        // 2. Fetch all source questions with options
        List<Question> sourceQuestions = questionRepository.findByExamIdWithOptions(examId);

        // 3. Count images across questions and options
        boolean hasImages = false;
        for (Question sq : sourceQuestions) {
            if (sq.getImageUrl() != null && !sq.getImageUrl().isBlank()) {
                hasImages = true;
                break;
            }
            if (sq.getOptions() != null) {
                for (AnswerOption so : sq.getOptions()) {
                    if (so.getImageUrl() != null && !so.getImageUrl().isBlank()) {
                        hasImages = true;
                        break;
                    }
                }
                if (hasImages)
                    break;
            }
        }

        // 4. Create new Exam entity (CLONING if has images, DRAFT if no images)
        Exam newExam = Exam.builder()
                .title(newTitle)
                .accessCode(newAccessCode)
                .description(sourceExam.getDescription())
                .status(hasImages ? ExamStatus.CLONING : ExamStatus.DRAFT)
                .durationMinutes(sourceExam.getDurationMinutes())
                .maxAttempts(sourceExam.getMaxAttempts())
                .shuffleQuestions(sourceExam.getShuffleQuestions())
                .shuffleOptions(sourceExam.getShuffleOptions())
                .isProctoringEnabled(sourceExam.getIsProctoringEnabled())
                .isCameraProctoringEnabled(sourceExam.getIsCameraProctoringEnabled())
                .showResultsToStudents(
                        sourceExam.getShowResultsToStudents() != null ? sourceExam.getShowResultsToStudents() : true)
                .maxViolations(sourceExam.getMaxViolations())
                .startTime(null)
                .endTime(null)
                .createdBy(teacher)
                .questions(new ArrayList<>())
                .build();

        Exam savedNewExam = examRepository.save(newExam);

        // 5. Duplicate questions and options
        List<Question> newQuestions = new ArrayList<>();
        List<ImageCloneItem> actualTaskItems = new ArrayList<>();

        for (Question sq : sourceQuestions) {
            Question newQuestion = Question.builder()
                    .orderIndex(sq.getOrderIndex())
                    .content(sq.getContent())
                    .imageUrl(sq.getImageUrl())
                    .imagePublicId(sq.getImagePublicId())
                    .questionType(sq.getQuestionType())
                    .points(sq.getPoints())
                    .sampleAnswer(sq.getSampleAnswer())
                    .numericTolerance(sq.getNumericTolerance())
                    .gradingRubric(sq.getGradingRubric())
                    .exam(savedNewExam)
                    .options(new ArrayList<>())
                    .build();

            Question savedNewQuestion = questionRepository.save(newQuestion);

            if (sq.getImageUrl() != null && !sq.getImageUrl().isBlank()) {
                actualTaskItems.add(ImageCloneItem.builder()
                        .questionId(savedNewQuestion.getId())
                        .optionId(null)
                        .sourceUrl(sq.getImageUrl())
                        .sourcePublicId(sq.getImagePublicId())
                        .targetFolder("questions")
                        .build());
            }

            if (sq.getOptions() != null) {
                for (AnswerOption so : sq.getOptions()) {
                    AnswerOption newOption = AnswerOption.builder()
                            .orderIndex(so.getOrderIndex())
                            .content(so.getContent())
                            .imageUrl(so.getImageUrl())
                            .imagePublicId(so.getImagePublicId())
                            .isCorrect(so.getIsCorrect())
                            .question(savedNewQuestion)
                            .build();

                    AnswerOption savedNewOption = answerOptionRepository.save(newOption);

                    if (so.getImageUrl() != null && !so.getImageUrl().isBlank()) {
                        actualTaskItems.add(ImageCloneItem.builder()
                                .questionId(savedNewQuestion.getId())
                                .optionId(savedNewOption.getId())
                                .sourceUrl(so.getImageUrl())
                                .sourcePublicId(so.getImagePublicId())
                                .targetFolder("options")
                                .build());
                    }
                    newQuestion.getOptions().add(savedNewOption);
                }
            }
            newQuestions.add(savedNewQuestion);
        }

        savedNewExam.setQuestions(newQuestions);

        // 6. If hasImages, publish background task to RabbitMQ after commit
        if (hasImages) {
            UUID clonedExamId = savedNewExam.getId();
            UUID teacherId = teacher.getId();
            ExamCloneTaskMessage message = ExamCloneTaskMessage.builder()
                    .newExamId(clonedExamId)
                    .teacherId(teacherId)
                    .items(actualTaskItems)
                    .build();

            if (TransactionSynchronizationManager.isActualTransactionActive()) {
                TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
                    @Override
                    public void afterCommit() {
                        log.info("Publishing exam clone task message to RabbitMQ for new exam ID: {} with {} images",
                                clonedExamId, actualTaskItems.size());
                        rabbitTemplate.convertAndSend(RabbitMQConfig.EXAM_CLONE_EXCHANGE,
                                RabbitMQConfig.EXAM_CLONE_ROUTING_KEY, message);
                    }
                });
            } else {
                rabbitTemplate.convertAndSend(RabbitMQConfig.EXAM_CLONE_EXCHANGE,
                        RabbitMQConfig.EXAM_CLONE_ROUTING_KEY, message);
            }
        } else {
            log.info("Exam ID: {} duplicated successfully as DRAFT without images. New exam ID: {}",
                    examId, savedNewExam.getId());
        }

        List<QuestionResponse> questionResponses = newQuestions.stream()
                .map(QuestionResponse::fromEntity)
                .collect(Collectors.toList());

        return ExamDetailResponse.fromEntityWithQuestions(savedNewExam, questionResponses);
    }

    // ==========================================
    // Private Helper Methods
    // ==========================================

    private Exam findExamWithCreatorOrThrow(UUID examId) {
        return examRepository.findByIdWithCreatedBy(examId)
                .orElseThrow(() -> new ResourceNotFoundException("Exam", "id", examId));
    }

    private void verifyOwnership(Exam exam, User teacher) {
        if (!exam.getCreatedBy().getId().equals(teacher.getId())) {
            throw new AccessDeniedException("You do not have permission to modify this exam");
        }
    }

    private void validateTimeWindow(LocalDateTime startTime, LocalDateTime endTime) {
        if (startTime != null && endTime != null && endTime.isBefore(startTime)) {
            throw new AppException("Exam end time must be after start time");
        }
    }

    private String resolveAccessCode(String customCode) {
        if (customCode != null && !customCode.trim().isEmpty()) {
            String sanitizedCode = customCode.trim().toUpperCase();
            if (examRepository.existsByAccessCode(sanitizedCode)) {
                throw new AppException("Access code '" + sanitizedCode + "' is already in use");
            }
            return sanitizedCode;
        }
        return generateUniqueAccessCode();
    }

    /**
     * Generate unique random alphanumeric access code (6-8 chars) using
     * SecureRandom.
     */
    private String generateUniqueAccessCode() {
        // Attempt 6-character code generation
        for (int attempt = 0; attempt < 10; attempt++) {
            String code = generateRandomCode(6);
            if (!examRepository.existsByAccessCode(code)) {
                return code;
            }
        }
        // Fallback to 8-character code generation on collisions
        for (int attempt = 0; attempt < 10; attempt++) {
            String code = generateRandomCode(8);
            if (!examRepository.existsByAccessCode(code)) {
                return code;
            }
        }
        throw new AppException("Failed to generate a unique access code. Please specify a custom code.",
                HttpStatus.INTERNAL_SERVER_ERROR);
    }

    private String generateRandomCode(int length) {
        StringBuilder sb = new StringBuilder(length);
        for (int i = 0; i < length; i++) {
            int index = SECURE_RANDOM.nextInt(ALPHANUMERIC_CHARS.length());
            sb.append(ALPHANUMERIC_CHARS.charAt(index));
        }
        return sb.toString();
    }

    /**
     * Load questions along with options in a single SQL query via
     * QuestionRepository.
     */
    private List<QuestionResponse> fetchQuestionsWithOptions(UUID examId) {
        List<Question> questions = questionRepository.findByExamIdWithOptions(examId);
        return questions.stream()
                .map(QuestionResponse::fromEntity)
                .collect(Collectors.toList());
    }

    @Override
    @Transactional(readOnly = true)
    @Cacheable(value = CacheConfig.CACHE_PUBLIC_RANDOM_EXAMS, key = "'landing-9'")
    public List<PublicExamCardResponse> getRandomPublicExams() {
        log.debug("Fetching random public exams for landing page");
        List<Exam> rawExams = examRepository.findRandomExploreExams();
        if (rawExams == null || rawExams.isEmpty()) {
            return Collections.emptyList();
        }

        List<UUID> examIds = rawExams.stream()
                .map(Exam::getId)
                .collect(Collectors.toList());

        // Eagerly fetch exams with teacher details to eliminate lazy loading N+1
        // queries
        List<Exam> examsWithTeacher = examRepository.findByIdInWithCreatedBy(examIds);
        Map<UUID, Exam> examMap = examsWithTeacher.stream()
                .collect(Collectors.toMap(Exam::getId, e -> e, (existing, replacement) -> existing));

        // Batch count questions and total points
        List<Object[]> statsList = questionRepository.countQuestionsAndPointsByExamIds(examIds);
        Map<UUID, Long> questionCounts = new HashMap<>();
        Map<UUID, Double> totalPointsMap = new HashMap<>();
        for (Object[] row : statsList) {
            if (row != null && row.length >= 3 && row[0] instanceof UUID id) {
                if (row[1] instanceof Number qCount) {
                    questionCounts.put(id, qCount.longValue());
                }
                if (row[2] instanceof Number points) {
                    totalPointsMap.put(id, points.doubleValue());
                }
            }
        }

        LocalDateTime now = LocalDateTime.now();
        List<PublicExamCardResponse> result = new ArrayList<>();

        for (Exam raw : rawExams) {
            Exam exam = examMap.getOrDefault(raw.getId(), raw);
            boolean isEnded = exam.getEndTime() != null && now.isAfter(exam.getEndTime());
            boolean isStarted = exam.getStartTime() == null || !now.isBefore(exam.getStartTime());
            String timeStatus = isEnded ? "CLOSED" : (!isStarted ? "UPCOMING" : "OPEN");
            boolean isOpen = "OPEN".equals(timeStatus);

            String teacherName = exam.getCreatedBy() != null ? exam.getCreatedBy().getFullName() : null;
            long qCount = questionCounts.getOrDefault(exam.getId(), 0L);
            double points = totalPointsMap.getOrDefault(exam.getId(), 0.0);

            result.add(PublicExamCardResponse.builder()
                    .id(exam.getId())
                    .title(exam.getTitle())
                    .accessCode(exam.getAccessCode())
                    .description(exam.getDescription())
                    .status(exam.getStatus())
                    .durationMinutes(exam.getDurationMinutes())
                    .maxAttempts(exam.getMaxAttempts() != null ? exam.getMaxAttempts() : 1)
                    .questionCount(qCount)
                    .totalPoints(points)
                    .teacherName(teacherName)
                    .startTime(exam.getStartTime())
                    .endTime(exam.getEndTime())
                    .examTimeStatus(timeStatus)
                    .isOpen(isOpen)
                    .createdAt(exam.getCreatedAt())
                    .build());
        }

        return result;
    }
}
