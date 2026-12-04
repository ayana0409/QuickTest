package com.quicktest.modules.session.service;

import com.quicktest.config.CacheEvictionService;
import com.quicktest.core.exception.AppException;
import com.quicktest.core.exception.AttemptLimitExceededException;
import com.quicktest.core.exception.ExamClosedException;
import com.quicktest.core.exception.ResourceNotFoundException;
import com.quicktest.core.exception.SessionExpiredException;
import com.quicktest.core.notify.QuickNotifyDispatcherService;
import com.quicktest.core.notify.QuickNotifyTokenService;
import com.quicktest.modules.assessment.entity.AnswerOption;
import com.quicktest.modules.assessment.entity.Exam;
import com.quicktest.modules.assessment.entity.ExamStatus;
import com.quicktest.modules.assessment.entity.Question;
import com.quicktest.modules.assessment.repository.ExamRepository;
import com.quicktest.modules.assessment.repository.QuestionRepository;
import com.quicktest.modules.iam.entity.User;
import com.quicktest.modules.proctoring.service.RedisProctoringService;
import com.quicktest.modules.session.dto.*;
import com.quicktest.modules.session.entity.AttemptStatus;
import com.quicktest.modules.session.entity.ExamAttempt;
import com.quicktest.modules.session.repository.ExamAttemptRepository;
import jakarta.servlet.http.HttpServletRequest;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Duration;
import java.time.LocalDateTime;
import java.util.*;

/**
 * Service implementation orchestrating student and guest exam sessions,
 * countdown timers, Redis auto-save synchronization, and final auto-grading.
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class ExamSessionServiceImpl implements ExamSessionService {

    private static final int GRACE_PERIOD_SECONDS = 15;

    private final ExamRepository examRepository;
    private final QuestionRepository questionRepository;
    private final ExamAttemptRepository examAttemptRepository;
    private final RedisExamSessionService redisExamSessionService;
    private final RedisProctoringService redisProctoringService;
    private final ExamSubmissionProducer examSubmissionProducer;
    private final QuickNotifyTokenService quickNotifyTokenService;
    private final SimpMessagingTemplate messagingTemplate;
    private final CandidateAccessGuard candidateAccessGuard;

    @Autowired(required = false)
    private QuickNotifyDispatcherService quickNotifyDispatcherService;

    @Autowired(required = false)
    private CacheEvictionService cacheEvictionService;

    private void evictStudentDashboardCache(UUID userId) {
        if (cacheEvictionService != null) {
            cacheEvictionService.evictStudentDashboard(userId);
        }
    }

    @Override
    @Transactional
    public ExamPaperResponse startExam(StartExamRequest request, User currentUser, HttpServletRequest servletRequest) {
        String accessCode = request.getAccessCode().trim().toUpperCase();
        log.info("Attempting to start exam with accessCode: '{}', user: '{}', guest: '{}'",
                accessCode,
                currentUser != null ? currentUser.getEmail() : "ANONYMOUS",
                request.getGuestIdentifier());

        // 1. Validate exam exists and is published
        Exam exam = examRepository.findByAccessCode(accessCode)
                .orElseThrow(() -> new ResourceNotFoundException("Exam", "accessCode", accessCode));

        if (exam.getStatus() != ExamStatus.PUBLISHED) {
            throw new ExamClosedException("Exam is not available for testing. Current status: " + exam.getStatus());
        }

        // 2. Validate exam active time window
        LocalDateTime now = LocalDateTime.now();
        if (exam.getStartTime() != null && now.isBefore(exam.getStartTime())) {
            throw new ExamClosedException("Exam has not started yet. Starts at: " + exam.getStartTime());
        }
        if (exam.getEndTime() != null && now.isAfter(exam.getEndTime())) {
            throw new ExamClosedException("Exam has already closed at: " + exam.getEndTime());
        }

        // 3. Resolve candidate identity, acquire per-candidate start lock, and check attempt limits
        String candidateKey;
        if (currentUser != null) {
            candidateKey = "user:" + currentUser.getId();
        } else {
            if (request.getGuestName() == null || request.getGuestName().isBlank() ||
                    request.getGuestIdentifier() == null || request.getGuestIdentifier().isBlank()) {
                throw new AppException(
                        "Guest candidates must provide both full name and a unique identifier (student ID, email, or phone)");
            }
            candidateKey = "guest:" + request.getGuestIdentifier().trim().toLowerCase(Locale.ROOT);
        }

        boolean startLockAcquired = redisExamSessionService.acquireStartExamLock(exam.getId(), candidateKey, 10L);
        if (!startLockAcquired) {
            throw new AppException("Exam session is currently being initialized. Please retry.", HttpStatus.CONFLICT);
        }

        try {
            ExamAttempt attempt;
            if (currentUser != null) {
                // Authenticated candidate flow
                Optional<ExamAttempt> activeAttempt = examAttemptRepository.findFirstByUserIdAndExamIdAndStatus(
                        currentUser.getId(), exam.getId(), AttemptStatus.IN_PROGRESS);

                if (activeAttempt.isPresent() && !isExpired(activeAttempt.get())
                        && !redisExamSessionService.isSubmissionLocked(activeAttempt.get().getId())) {
                    log.info("Candidate has an active attempt in progress. Resuming attemptId: {}",
                            activeAttempt.get().getId());
                    bindSessionLockIfPresent(activeAttempt.get(), servletRequest);
                    return buildMaskedPaper(activeAttempt.get(), exam);
                }

                long completedAttempts = examAttemptRepository.countByUserIdAndExamId(currentUser.getId(), exam.getId());
                if (completedAttempts >= exam.getMaxAttempts()) {
                    throw new AttemptLimitExceededException("You have reached the maximum allowed attempts ("
                            + exam.getMaxAttempts() + ") for this exam.");
                }

                attempt = createNewAttempt(exam, currentUser, null, null, servletRequest);
            } else {
                // Guest candidate flow (normalized lowercase identifier)
                String guestName = request.getGuestName().trim();
                String guestIdentifier = request.getGuestIdentifier().trim().toLowerCase(Locale.ROOT);

                Optional<ExamAttempt> activeAttempt = examAttemptRepository.findFirstByExamIdAndGuestIdentifierIgnoreCaseAndStatus(
                        exam.getId(), guestIdentifier, AttemptStatus.IN_PROGRESS);

                if (activeAttempt.isPresent() && !isExpired(activeAttempt.get())
                        && !redisExamSessionService.isSubmissionLocked(activeAttempt.get().getId())) {
                    log.info("Guest has an active attempt in progress. Resuming attemptId: {}",
                            activeAttempt.get().getId());
                    bindSessionLockIfPresent(activeAttempt.get(), servletRequest);
                    return buildMaskedPaper(activeAttempt.get(), exam);
                }

                long completedAttempts = examAttemptRepository.countByGuestIdentifierIgnoreCaseAndExamId(
                        guestIdentifier, exam.getId());
                if (completedAttempts >= exam.getMaxAttempts()) {
                    throw new AttemptLimitExceededException("Maximum allowed attempts (" + exam.getMaxAttempts()
                            + ") reached for identifier: " + guestIdentifier);
                }

                attempt = createNewAttempt(exam, null, guestName, guestIdentifier, servletRequest);
            }

            ExamAttempt savedAttempt = examAttemptRepository.save(attempt);
            if (currentUser != null) {
                evictStudentDashboardCache(currentUser.getId());
            }
            long metaTtl = (exam.getDurationMinutes() != null ? exam.getDurationMinutes() : 120) + 120L;
            cacheAttemptMetadataSnapshot(savedAttempt, metaTtl);
            log.info("Successfully started exam attempt ID: {} for exam ID: {}", savedAttempt.getId(), exam.getId());
            bindSessionLockIfPresent(savedAttempt, servletRequest);

            return buildMaskedPaper(savedAttempt, exam);
        } finally {
            redisExamSessionService.releaseStartExamLock(exam.getId(), candidateKey);
        }
    }

    @Override
    public void saveDraft(UUID attemptId, SaveAnswerRequest request, User currentUser, String guestIdentifier) {
        saveDraft(attemptId, request, currentUser, guestIdentifier, null);
    }

    @Override
    public void saveDraft(UUID attemptId, SaveAnswerRequest request, User currentUser, String guestIdentifier,
            String sessionToken) {
        log.debug("Auto-saving draft answer for attemptId: {}, questionId: {}", attemptId, request.getQuestionId());

        if (redisProctoringService != null
                && !redisProctoringService.validateActiveSessionToken(attemptId, sessionToken)) {
            throw new AppException("SESSION_EVICTED: Phiên làm bài đã được chuyển sang thiết bị hoặc trình duyệt khác.",
                    HttpStatus.CONFLICT);
        }

        // Fast-path: validate against cached AttemptMetadataDto in Redis (0 DB queries)
        AttemptMetadataDto cachedMeta = redisExamSessionService.getAttemptMetadata(attemptId);
        if (cachedMeta != null) {
            UUID currentUserId = currentUser != null ? currentUser.getId() : null;
            candidateAccessGuard.verifyAttemptOwnership(
                    cachedMeta.getUserId(), cachedMeta.getGuestIdentifier(), currentUserId, guestIdentifier);

            if (cachedMeta.getStatus() != AttemptStatus.IN_PROGRESS
                    || redisExamSessionService.isSubmissionLocked(attemptId)) {
                throw new AppException(
                        "Exam attempt is already submitted or being graded (Status: " + cachedMeta.getStatus() + ")");
            }

            if (redisExamSessionService.isExamMarkedClosed(cachedMeta.getExamId())) {
                throw new ExamClosedException("Exam is closed. Answers can no longer be saved.");
            }

            if (cachedMeta.getExpireAt() != null
                    && LocalDateTime.now().isAfter(cachedMeta.getExpireAt().plusSeconds(GRACE_PERIOD_SECONDS))) {
                throw new SessionExpiredException("Exam duration has expired. Answers can no longer be saved.");
            }

            long ttlMinutes = (cachedMeta.getDurationMinutes() != null ? cachedMeta.getDurationMinutes() : 120) + 30L;
            redisExamSessionService.saveDraftAnswer(attemptId, request.getQuestionId(), request, ttlMinutes);
            return;
        }

        ExamAttempt attempt = examAttemptRepository.findByIdWithExam(attemptId)
                .orElseThrow(() -> new ResourceNotFoundException("ExamAttempt", "id", attemptId));

        verifyCandidateAccess(attempt, currentUser, guestIdentifier);

        if (attempt.getStatus() != AttemptStatus.IN_PROGRESS || redisExamSessionService.isSubmissionLocked(attemptId)) {
            throw new AppException(
                    "Exam attempt is already submitted or being graded (Status: " + attempt.getStatus() + ")");
        }

        if (attempt.getExam().getStatus() == ExamStatus.CLOSED) {
            throw new ExamClosedException("Exam is closed. Answers can no longer be saved.");
        }

        if (isExpiredWithGrace(attempt)) {
            throw new SessionExpiredException("Exam duration has expired. Answers can no longer be saved.");
        }

        long ttlMinutes = attempt.getExam().getDurationMinutes() + 30L;
        cacheAttemptMetadataSnapshot(attempt, ttlMinutes + 90L);
        redisExamSessionService.saveDraftAnswer(attemptId, request.getQuestionId(), request, ttlMinutes);
    }

    @Override
    @Transactional(readOnly = true)
    public ResumeExamResponse resumeExam(UUID attemptId, User currentUser, String guestIdentifier) {
        return resumeExam(attemptId, currentUser, guestIdentifier, null);
    }

    @Override
    @Transactional(readOnly = true)
    public ResumeExamResponse resumeExam(UUID attemptId, User currentUser, String guestIdentifier,
            HttpServletRequest servletRequest) {
        log.info("Resuming exam attempt ID: {}", attemptId);

        ExamAttempt attempt = examAttemptRepository.findByIdWithExam(attemptId)
                .orElseThrow(() -> new ResourceNotFoundException("ExamAttempt", "id", attemptId));

        verifyCandidateAccess(attempt, currentUser, guestIdentifier);

        if (attempt.getStatus() != AttemptStatus.IN_PROGRESS || redisExamSessionService.isSubmissionLocked(attemptId)) {
            throw new AppException(
                    "Exam attempt is already finalized or being graded with status: " + attempt.getStatus());
        }

        if (isExpiredWithGrace(attempt)) {
            throw new SessionExpiredException("Exam duration has expired. Cannot resume.");
        }

        bindSessionLockIfPresent(attempt, servletRequest);

        long metaTtl = (attempt.getExam() != null && attempt.getExam().getDurationMinutes() != null
                ? attempt.getExam().getDurationMinutes() : 120) + 120L;
        cacheAttemptMetadataSnapshot(attempt, metaTtl);

        ExamPaperResponse paper = buildMaskedPaper(attempt, attempt.getExam());
        Map<UUID, SaveAnswerRequest> draftAnswers = redisExamSessionService.getDraftAnswers(attemptId);

        return ResumeExamResponse.builder()
                .paper(paper)
                .savedAnswers(draftAnswers)
                .build();
    }

    @Override
    public SubmitAcceptedResponse submitExam(UUID attemptId, SubmitExamRequest request, User currentUser,
            String guestIdentifier) {
        return submitExam(attemptId, request, currentUser, guestIdentifier, null);
    }

    @Override
    public SubmitAcceptedResponse submitExam(UUID attemptId, SubmitExamRequest request, User currentUser,
            String guestIdentifier, String sessionToken) {
        log.info("Ingesting asynchronous exam submission for attempt ID: {}", attemptId);

        if (redisProctoringService != null
                && !redisProctoringService.validateActiveSessionToken(attemptId, sessionToken)) {
            throw new AppException("SESSION_EVICTED: Phiên làm bài đã được chuyển sang thiết bị hoặc trình duyệt khác.",
                    HttpStatus.CONFLICT);
        }

        // 1. Validate attempt existence and candidate access BEFORE acquiring submission lock
        ExamAttempt attempt = examAttemptRepository.findByIdWithExam(attemptId)
                .orElseThrow(() -> new ResourceNotFoundException("ExamAttempt", "id", attemptId));

        verifyCandidateAccess(attempt, currentUser, guestIdentifier);

        // 2. Acquire atomic submission lock on Redis to prevent concurrent/duplicate submissions
        boolean lockAcquired = redisExamSessionService.acquireSubmissionLock(attemptId, 300L);
        if (!lockAcquired) {
            throw new AppException("Exam attempt is already being submitted or finalized", HttpStatus.CONFLICT);
        }

        try {

            if (attempt.getStatus() != AttemptStatus.IN_PROGRESS) {
                log.info("Exam attempt ID {} is already submitted or finalized (status: {})", attemptId,
                        attempt.getStatus());
                redisExamSessionService.releaseSubmissionLock(attemptId);
                return SubmitAcceptedResponse.builder()
                        .attemptId(attemptId)
                        .status("PROCESSING")
                        .submitTime(attempt.getSubmitTime() != null ? attempt.getSubmitTime() : LocalDateTime.now())
                        .message("Exam attempt has already been submitted or finalized")
                        .build();
            }

            // Note: If expired or exam is closed, we still gracefully accept the submission
            // (auto-submit on expiration/close)
            if (isExpiredWithGrace(attempt)) {
                log.info("Accepting expired/late submission for attempt ID: {}", attemptId);
            }

            // 3. Gather candidate answers (Redis drafts overwritten by latest SubmitExamRequest payload)
            Map<UUID, SaveAnswerRequest> answersMap = new HashMap<>(redisExamSessionService.getDraftAnswers(attemptId));
            if (request != null && request.getAnswers() != null) {
                for (SaveAnswerRequest ans : request.getAnswers()) {
                    if (ans.getQuestionId() != null) {
                        answersMap.put(ans.getQuestionId(), ans);
                    }
                }
            }

            // 4. Package submission message and dispatch to RabbitMQ queue (< 5ms)
            LocalDateTime submitTime = LocalDateTime.now();
            String candidateName = currentUser != null
                    ? currentUser.getFullName()
                    : (attempt.getGuestName() != null ? attempt.getGuestName() : attempt.getGuestIdentifier());
            boolean showResults = attempt.getExam() == null || attempt.getExam().getShowResultsToStudents() == null
                    || attempt.getExam().getShowResultsToStudents();

            SubmissionMessage message = SubmissionMessage.builder()
                    .attemptId(attemptId)
                    .examId(attempt.getExam().getId())
                    .examTitle(attempt.getExam().getTitle())
                    .userId(currentUser != null ? currentUser.getId()
                            : (attempt.getUser() != null ? attempt.getUser().getId() : null))
                    .guestIdentifier(guestIdentifier != null ? guestIdentifier : attempt.getGuestIdentifier())
                    .candidateName(candidateName)
                    .showResultsToStudents(showResults)
                    .submitTime(submitTime)
                    .answers(answersMap)
                    .build();

            examSubmissionProducer.sendSubmissionMessage(message);
            evictStudentDashboardCache(attempt.getUser() != null ? attempt.getUser().getId() : null);

            // 5. Return immediate HTTP 202 Accepted response without holding DB connections
            return SubmitAcceptedResponse.builder()
                    .attemptId(attemptId)
                    .status("PROCESSING")
                    .submitTime(submitTime)
                    .message("Exam submission accepted and queued for background grading")
                    .build();

        } catch (Exception ex) {
            redisExamSessionService.releaseSubmissionLock(attemptId);
            throw ex;
        }
    }

    @Override
    @Transactional(readOnly = true)
    public SubmitResultResponse getSubmissionResult(UUID attemptId, User currentUser, String guestIdentifier) {
        log.debug("Polling submission result for attempt ID: {}", attemptId);

        UUID currentUserId = currentUser != null ? currentUser.getId() : null;

        // 1. Check Redis Cache first, but ALWAYS enforce ownership via cached metadata (0 DB query)
        SubmitResultResponse cachedResult = redisExamSessionService.getCachedSubmissionResult(attemptId);
        if (cachedResult != null) {
            AttemptMetadataDto cachedMeta = redisExamSessionService.getAttemptMetadata(attemptId);
            if (cachedMeta != null) {
                verifyCandidateAccess(cachedMeta.getUserId(), cachedMeta.getGuestIdentifier(), currentUserId, guestIdentifier);
                return cachedResult;
            }
            // Fallback to PostgreSQL for ownership check if metadata cache missed, then backfill metadata
            ExamAttempt attemptForAuth = examAttemptRepository.findByIdWithExam(attemptId)
                    .orElseThrow(() -> new ResourceNotFoundException("ExamAttempt", "id", attemptId));
            verifyCandidateAccess(attemptForAuth, currentUser, guestIdentifier);
            cacheAttemptMetadataSnapshot(attemptForAuth, 60L);
            return cachedResult;
        }

        // 2. Fallback to PostgreSQL if cache miss
        ExamAttempt attempt = examAttemptRepository.findByIdWithExam(attemptId)
                .orElseThrow(() -> new ResourceNotFoundException("ExamAttempt", "id", attemptId));

        verifyCandidateAccess(attempt, currentUser, guestIdentifier);
        cacheAttemptMetadataSnapshot(attempt, 60L);

        boolean isGuest = attempt.getUser() == null;
        String candidateName = isGuest
                ? (attempt.getGuestName() != null ? attempt.getGuestName() : "Khách dự thi")
                : (attempt.getUser().getFullName() != null ? attempt.getUser().getFullName()
                        : attempt.getUser().getEmail());

        if (attempt.getStatus() == AttemptStatus.IN_PROGRESS) {
            return SubmitResultResponse.builder()
                    .attemptId(attemptId)
                    .examTitle(attempt.getExam().getTitle())
                    .status(AttemptStatus.IN_PROGRESS)
                    .submitTime(attempt.getSubmitTime())
                    .message("Bài thi đang được hệ thống xử lý và chấm điểm...")
                    .isGuest(isGuest)
                    .candidateName(candidateName)
                    .build();
        }

        boolean showResults = attempt.getExam() == null || attempt.getExam().getShowResultsToStudents() == null
                || attempt.getExam().getShowResultsToStudents();

        String message;
        if (!showResults) {
            message = "Bài thi đã được nộp thành công. Điểm số và đáp án chi tiết không được giáo viên công bố.";
        } else if (attempt.getStatus() == AttemptStatus.AWAITING_MANUAL_GRADING) {
            message = "Bài thi đã nộp thành công và đang chờ giáo viên chấm phần câu hỏi tự luận.";
        } else {
            message = "Bài thi đã được nộp và hoàn tất chấm điểm tự động.";
        }

        double maxScore = questionRepository.findByExamIdWithOptions(attempt.getExam().getId())
                .stream()
                .mapToDouble(q -> q.getPoints() != null ? q.getPoints() : 0.0)
                .sum();
        if (maxScore <= 0.0) {
            maxScore = 10.0;
        }

        return SubmitResultResponse.builder()
                .attemptId(attemptId)
                .examTitle(attempt.getExam().getTitle())
                .status(attempt.getStatus())
                .totalScore(showResults ? attempt.getTotalScore() : null)
                .maxScore(showResults ? maxScore : null)
                .showResultsToStudents(showResults)
                .submitTime(attempt.getSubmitTime())
                .message(message)
                .isGuest(isGuest)
                .candidateName(candidateName)
                .build();
    }

    @Override
    public void autoSubmitActiveAttemptsForExam(UUID examId, String reason) {
        log.info("Auto-submitting all active in-progress attempts for examId: {}, reason: {}", examId, reason);
        redisExamSessionService.markExamClosed(examId, 240L);

        // 1. Broadcast single exam-level closed event via WebSocket immediately before
        // processing attempts!
        // All active candidates subscribed to /topic/exams/{examId}/proctoring will
        // receive this in ~1ms
        try {
            ExamLifecycleMessage examMessage = ExamLifecycleMessage.builder()
                    .eventType("EXAM_CLOSED")
                    .action("AUTO_SUBMIT")
                    .examId(examId)
                    .reason(reason)
                    .message("Đề thi đã kết thúc. Toàn bộ bài làm đang được hệ thống tự động thu.")
                    .build();
            messagingTemplate.convertAndSend("/topic/exams/" + examId + "/lifecycle", examMessage);
            messagingTemplate.convertAndSend("/topic/exams/" + examId + "/proctoring", examMessage);
        } catch (Exception ex) {
            log.warn("Failed to dispatch WebSocket exam-level event for examId: {}", examId, ex);
        }

        // 2. Fetch all in-progress attempts with 1 single JOIN FETCH query (avoids LazyInitializationException in parallelStream)
        List<ExamAttempt> inProgressAttempts = examAttemptRepository.findByExamIdAndStatusWithExamAndUser(
                examId, AttemptStatus.IN_PROGRESS);

        if (inProgressAttempts.isEmpty()) {
            log.info("No active in-progress attempts found for examId: {}", examId);
            return;
        }

        // Dispatch QuickNotify lifecycle event directly to each active candidate channel (att_{attemptId})
        if (quickNotifyDispatcherService != null) {
            try {
                List<UUID> attemptIds = inProgressAttempts.stream()
                        .map(ExamAttempt::getId)
                        .toList();
                quickNotifyDispatcherService.dispatchExamLifecycleEvent(
                        examId,
                        attemptIds,
                        "EXAM_CLOSED",
                        "AUTO_SUBMIT",
                        reason,
                        "Đề thi đã kết thúc. Toàn bộ bài làm đang được hệ thống tự động thu.");
            } catch (Exception ex) {
                log.warn("Failed to dispatch QuickNotify lifecycle event for examId: {}", examId, ex);
            }
        }

        log.info("Found {} in-progress attempt(s) to auto-submit for examId: {}. Submitting in parallel...",
                inProgressAttempts.size(), examId);

        // 3. Package and dispatch to RabbitMQ queue in PARALLEL without intermediate DB
        // updates
        // sendIndividualWs = false because we already dispatched a single broadcast to
        // /topic/exams/{examId}/proctoring
        inProgressAttempts.parallelStream().forEach(attempt -> {
            autoSubmitSingleAttempt(attempt, reason, false);
        });

        log.info("Successfully queued {} attempt(s) in parallel for examId: {}", inProgressAttempts.size(), examId);
    }

    @Override
    public void autoSubmitExpiredAttempt(UUID attemptId, String reason) {
        examAttemptRepository.findByIdWithExam(attemptId).ifPresent(attempt -> {
            if (attempt.getStatus() == AttemptStatus.IN_PROGRESS) {
                autoSubmitSingleAttempt(attempt, reason, true);
            }
        });
    }

    private void autoSubmitSingleAttempt(ExamAttempt attempt, String reason, boolean sendIndividualWs) {
        UUID attemptId = attempt.getId();
        log.info("Auto-submitting single attemptId: {}, reason: {}", attemptId, reason);

        // 1. Acquire submission lock to prevent duplicate submissions and disallow
        // resuming
        boolean lockAcquired = redisExamSessionService.acquireSubmissionLock(attemptId, 300L);
        if (!lockAcquired) {
            log.info("Submission lock already acquired for attemptId: {}, skipping duplicate auto-submit", attemptId);
            return;
        }

        try {
            // 2. Dispatch individual WebSocket event first if requested (for individual
            // attempt expiration)
            if (sendIndividualWs) {
                try {
                    ExamLifecycleMessage alert = ExamLifecycleMessage.builder()
                            .eventType("EXAM_CLOSED")
                            .action("AUTO_SUBMIT")
                            .examId(attempt.getExam().getId())
                            .attemptId(attemptId)
                            .reason(reason)
                            .message("Hết thời gian làm bài. Hệ thống đã tự động thu bài của bạn.")
                            .build();
                    messagingTemplate.convertAndSend("/topic/attempts/" + attemptId + "/proctoring", alert);
                } catch (Exception wsEx) {
                    log.warn("Failed to dispatch WebSocket alert for attemptId: {}", attemptId, wsEx);
                }
            }

            // 3. Package answers from Redis drafts and dispatch to RabbitMQ for background
            // grading
            Map<UUID, SaveAnswerRequest> draftAnswers = redisExamSessionService.getDraftAnswers(attemptId);
            LocalDateTime submitTime = LocalDateTime.now();

            String candidateName = attempt.getUser() != null
                    ? attempt.getUser().getFullName()
                    : (attempt.getGuestName() != null ? attempt.getGuestName() : attempt.getGuestIdentifier());
            boolean showResults = attempt.getExam() == null || attempt.getExam().getShowResultsToStudents() == null
                    || attempt.getExam().getShowResultsToStudents();

            SubmissionMessage message = SubmissionMessage.builder()
                    .attemptId(attemptId)
                    .examId(attempt.getExam().getId())
                    .examTitle(attempt.getExam().getTitle())
                    .userId(attempt.getUser() != null ? attempt.getUser().getId() : null)
                    .guestIdentifier(attempt.getGuestIdentifier())
                    .candidateName(candidateName)
                    .showResultsToStudents(showResults)
                    .submitTime(submitTime)
                    .answers(draftAnswers)
                    .build();

            examSubmissionProducer.sendSubmissionMessage(message);
            evictStudentDashboardCache(attempt.getUser() != null ? attempt.getUser().getId() : null);

        } catch (Exception ex) {
            log.error("Failed to auto-submit attemptId: {}", attemptId, ex);
            redisExamSessionService.releaseSubmissionLock(attemptId);
        }
    }

    // ==========================================
    // Private Helper Methods
    // ==========================================

    private ExamAttempt createNewAttempt(
            Exam exam,
            User user,
            String guestName,
            String guestIdentifier,
            HttpServletRequest request) {

        LocalDateTime startTime = LocalDateTime.now();
        LocalDateTime calculatedExpireAt = startTime.plusMinutes(exam.getDurationMinutes());

        // Cap expireAt with exam endTime if configured
        if (exam.getEndTime() != null && exam.getEndTime().isBefore(calculatedExpireAt)) {
            calculatedExpireAt = exam.getEndTime();
        }

        return ExamAttempt.builder()
                .exam(exam)
                .user(user)
                .guestName(guestName)
                .guestIdentifier(guestIdentifier)
                .startTime(startTime)
                .expireAt(calculatedExpireAt)
                .status(AttemptStatus.IN_PROGRESS)
                .ipAddress(extractIp(request))
                .userAgent(request != null ? request.getHeader("User-Agent") : null)
                .totalScore(0.0)
                .violationCount(0)
                .build();
    }

    /**
     * Build candidate-facing exam paper with data masking (strictly hides
     * isCorrect, sampleAnswer, rubric).
     */
    private ExamPaperResponse buildMaskedPaper(ExamAttempt attempt, Exam exam) {
        List<Question> questions = questionRepository.findByExamIdWithOptions(exam.getId());

        // Deterministic question & option shuffling seeded by attemptId so F5/resume preserves exact order
        long baseSeed = attempt.getId().getMostSignificantBits() ^ attempt.getId().getLeastSignificantBits();
        List<Question> processedQuestions = new ArrayList<>(questions);
        if (Boolean.TRUE.equals(exam.getShuffleQuestions())) {
            Collections.shuffle(processedQuestions, new Random(baseSeed));
        }

        List<QuestionInPaperDto> maskedQuestions = new ArrayList<>();
        int questionIndex = 1;

        for (Question q : processedQuestions) {
            List<OptionInPaperDto> maskedOptions = new ArrayList<>();

            if (q.getOptions() != null && !q.getOptions().isEmpty()) {
                List<AnswerOption> optionsCopy = new ArrayList<>(q.getOptions());
                optionsCopy.sort(Comparator.comparing(AnswerOption::getOrderIndex, Comparator.nullsLast(Integer::compareTo))
                        .thenComparing(AnswerOption::getId, Comparator.nullsLast(UUID::compareTo)));
                if (Boolean.TRUE.equals(exam.getShuffleOptions())) {
                    long optionSeed = baseSeed ^ q.getId().getMostSignificantBits() ^ q.getId().getLeastSignificantBits();
                    Collections.shuffle(optionsCopy, new Random(optionSeed));
                }

                int optionIndex = 1;
                for (AnswerOption opt : optionsCopy) {
                    maskedOptions.add(OptionInPaperDto.builder()
                            .id(opt.getId())
                            .orderIndex(optionIndex++)
                            .content(opt.getContent())
                            .imageUrl(opt.getImageUrl())
                            .build());
                }
            }

            maskedQuestions.add(QuestionInPaperDto.builder()
                    .id(q.getId())
                    .orderIndex(questionIndex++)
                    .content(q.getContent())
                    .imageUrl(q.getImageUrl())
                    .questionType(q.getQuestionType())
                    .points(q.getPoints())
                    .options(maskedOptions)
                    .build());
        }

        LocalDateTime now = LocalDateTime.now();
        long remainingSeconds = Math.max(0, Duration.between(now, attempt.getExpireAt()).getSeconds());

        Duration remainingDuration = (attempt.getExpireAt() != null)
                ? Duration.between(now, attempt.getExpireAt())
                : Duration.ofMinutes(exam.getDurationMinutes());
        String realtimeToken = quickNotifyTokenService.generateCandidateToken(attempt.getId(), remainingDuration);
        String realtimeWsUrl = quickNotifyTokenService.getQuickNotifyWsUrl();

        String candidateName = attempt.getUser() != null ? attempt.getUser().getFullName() : attempt.getGuestName();
        String candidateIdentifier = attempt.getUser() != null ? attempt.getUser().getEmail()
                : attempt.getGuestIdentifier();

        return ExamPaperResponse.builder()
                .attemptId(attempt.getId())
                .examId(exam.getId())
                .examTitle(exam.getTitle())
                .examDescription(exam.getDescription())
                .durationMinutes(exam.getDurationMinutes())
                .totalQuestions(maskedQuestions.size())
                .isProctoringEnabled(exam.getIsProctoringEnabled())
                .isCameraProctoringEnabled(Boolean.TRUE.equals(exam.getIsProctoringEnabled()) && Boolean.TRUE.equals(exam.getIsCameraProctoringEnabled()))
                .maxViolations(exam.getMaxViolations())
                .startTime(attempt.getStartTime())
                .expireAt(attempt.getExpireAt())
                .serverTime(now)
                .remainingSeconds(remainingSeconds)
                .candidateName(candidateName)
                .candidateIdentifier(candidateIdentifier)
                .realtimeToken(realtimeToken)
                .realtimeWsUrl(realtimeWsUrl)
                .questions(maskedQuestions)
                .build();
    }

    private void verifyCandidateAccess(ExamAttempt attempt, User currentUser, String guestIdentifier) {
        UUID currentUserId = currentUser != null ? currentUser.getId() : null;
        UUID attemptUserId = attempt.getUser() != null ? attempt.getUser().getId() : null;
        verifyCandidateAccess(attemptUserId, attempt.getGuestIdentifier(), currentUserId, guestIdentifier);
    }

    private void verifyCandidateAccess(UUID attemptUserId, String attemptGuestId, UUID currentUserId, String guestIdentifier) {
        if (candidateAccessGuard != null) {
            candidateAccessGuard.verifyAttemptOwnership(attemptUserId, attemptGuestId, currentUserId, guestIdentifier);
            return;
        }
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

    private void cacheAttemptMetadataSnapshot(ExamAttempt attempt, long ttlMinutes) {
        if (attempt == null || attempt.getId() == null) {
            return;
        }
        try {
            AttemptMetadataDto metadata = AttemptMetadataDto.builder()
                    .attemptId(attempt.getId())
                    .examId(attempt.getExam() != null ? attempt.getExam().getId() : null)
                    .userId(attempt.getUser() != null ? attempt.getUser().getId() : null)
                    .guestIdentifier(attempt.getGuestIdentifier())
                    .expireAt(attempt.getExpireAt())
                    .status(attempt.getStatus())
                    .durationMinutes(attempt.getExam() != null ? attempt.getExam().getDurationMinutes() : null)
                    .build();
            redisExamSessionService.cacheAttemptMetadata(attempt.getId(), metadata, ttlMinutes);
        } catch (Exception ex) {
            log.debug("Failed to cache attempt metadata for attemptId={}: {}", attempt.getId(), ex.getMessage());
        }
    }

    private boolean isExpired(ExamAttempt attempt) {
        return LocalDateTime.now().isAfter(attempt.getExpireAt());
    }

    private boolean isExpiredWithGrace(ExamAttempt attempt) {
        return LocalDateTime.now().isAfter(attempt.getExpireAt().plusSeconds(GRACE_PERIOD_SECONDS));
    }

    private void bindSessionLockIfPresent(ExamAttempt attempt, HttpServletRequest request) {
        if (redisProctoringService == null || request == null || attempt == null || attempt.getId() == null) {
            return;
        }
        String sessionToken = request.getHeader("X-Exam-Session-Token");
        if (sessionToken == null || sessionToken.isBlank()) {
            return;
        }
        String deviceFingerprint = request.getHeader("X-Device-Fingerprint");
        String ipAddress = extractIp(request);
        String userAgent = request.getHeader("User-Agent");
        Duration remainingDuration = attempt.getExpireAt() != null
                ? Duration.between(LocalDateTime.now(), attempt.getExpireAt())
                : Duration.ofMinutes(attempt.getExam() != null ? attempt.getExam().getDurationMinutes() : 60);

        UUID examId = attempt.getExam() != null ? attempt.getExam().getId() : null;
        redisProctoringService.acquireOrReplaceSessionLock(
                attempt.getId(),
                examId,
                sessionToken,
                deviceFingerprint,
                ipAddress,
                userAgent,
                remainingDuration);
    }

    private String extractIp(HttpServletRequest request) {
        return com.quicktest.core.ratelimit.util.ClientIpResolver.getClientIp(request);
    }
}
