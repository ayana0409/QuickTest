package com.quicktest.modules.session.service;

import com.quicktest.core.exception.GeminiAllSlotsExhaustedException;
import com.quicktest.core.service.AiMetricsRedisService;
import com.quicktest.core.service.GeminiGradingService;
import com.quicktest.core.service.GeminiRotationService;
import com.quicktest.core.service.UserAiTaskConcurrencyLimiter;
import com.quicktest.core.util.GeminiTokenEstimator;
import com.quicktest.modules.assessment.entity.Question;
import com.quicktest.modules.assessment.repository.QuestionRepository;
import com.quicktest.modules.session.dto.AiBatchGradingResultDto;
import com.quicktest.modules.session.dto.AiSingleGradeDto;
import com.quicktest.modules.session.dto.AttemptMetadataDto;
import com.quicktest.modules.session.dto.SubmitResultResponse;
import com.quicktest.modules.session.entity.AttemptStatus;
import com.quicktest.modules.session.entity.CandidateAnswer;
import com.quicktest.modules.session.entity.ExamAttempt;
import com.quicktest.modules.session.entity.GradingStatus;
import com.quicktest.modules.session.repository.CandidateAnswerRepository;
import com.quicktest.modules.session.repository.ExamAttemptRepository;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Component;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionTemplate;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

/**
 * Dedicated asynchronous worker for AI-powered essay grading.
 * Separated into an independent Spring component to ensure Spring AOP proxying
 * correctly offloads execution to background thread pools (@Async).
 * Commits evaluations batch-by-batch to database immediately without holding long transactions.
 */
@Slf4j
@Component
public class QuestionGradingAsyncWorker {

    private final QuestionRepository questionRepository;
    private final CandidateAnswerRepository candidateAnswerRepository;
    private final ExamAttemptRepository examAttemptRepository;
    private final RedisExamSessionService redisExamSessionService;
    private final GeminiGradingService geminiGradingService;
    private final GeminiRotationService geminiRotationService;
    private final AiMetricsRedisService aiMetricsRedisService;
    private final TransactionTemplate transactionTemplate;
    private final StringRedisTemplate stringRedisTemplate;
    private final com.quicktest.modules.assessment.ai.service.TeacherAiTaskService teacherAiTaskService;
    private final UserAiTaskConcurrencyLimiter concurrencyLimiter;

    public QuestionGradingAsyncWorker(
            QuestionRepository questionRepository,
            CandidateAnswerRepository candidateAnswerRepository,
            ExamAttemptRepository examAttemptRepository,
            RedisExamSessionService redisExamSessionService,
            GeminiGradingService geminiGradingService,
            GeminiRotationService geminiRotationService,
            AiMetricsRedisService aiMetricsRedisService,
            PlatformTransactionManager transactionManager,
            StringRedisTemplate stringRedisTemplate,
            com.quicktest.modules.assessment.ai.service.TeacherAiTaskService teacherAiTaskService,
            UserAiTaskConcurrencyLimiter concurrencyLimiter) {
        this.questionRepository = questionRepository;
        this.candidateAnswerRepository = candidateAnswerRepository;
        this.examAttemptRepository = examAttemptRepository;
        this.redisExamSessionService = redisExamSessionService;
        this.geminiGradingService = geminiGradingService;
        this.geminiRotationService = geminiRotationService;
        this.aiMetricsRedisService = aiMetricsRedisService;
        this.transactionTemplate = new TransactionTemplate(transactionManager);
        this.stringRedisTemplate = stringRedisTemplate;
        this.teacherAiTaskService = teacherAiTaskService;
        this.concurrencyLimiter = concurrencyLimiter;
    }

    /**
     * Executes AI evaluation for questions and candidate answers sequentially in the background.
     * Uses dedicated single-thread 'aiGradingExecutor' to focus 100% API quota on one exam at a time.
     * Additional requests are automatically queued (FIFO) in the executor's blocking queue.
     */
    @Async("aiGradingExecutor")
    public void executeAiGradingAsync(String jobId, UUID examId, Map<UUID, List<UUID>> questionToAnswerIdsMap, int batchSize) {
        executeAiGradingAsync(jobId, examId, null, questionToAnswerIdsMap, batchSize);
    }

    @org.springframework.beans.factory.annotation.Autowired(required = false)
    private org.springframework.cache.CacheManager cacheManager;

    /**
     * Executes AI evaluation for questions and candidate answers sequentially in the background.
     * Releases both exam-level lock and user-level lock upon completion or error.
     */
    @Async("aiGradingExecutor")
    public void executeAiGradingAsync(String jobId, UUID examId, UUID teacherId, Map<UUID, List<UUID>> questionToAnswerIdsMap, int batchSize) {
        // Transition job status from QUEUED to PROCESSING in Redis metrics dashboard
        aiMetricsRedisService.updateJobStatus(jobId, "PROCESSING", Thread.currentThread().getName());
        log.info("[BACKGROUND WORKER] Started processing AI grading job [{}] for exam [{}] on thread [{}] (teacher: {})",
                jobId, examId, Thread.currentThread().getName(), teacherId);

        int totalAnswers = questionToAnswerIdsMap.values().stream().mapToInt(List::size).sum();

        try {
            Set<UUID> affectedAttemptIds = new HashSet<>();
            int processedAnswersTotal = 0;
            boolean cancelled = false;
            boolean abortedByError = false;

            outerLoop:
            for (Map.Entry<UUID, List<UUID>> entry : questionToAnswerIdsMap.entrySet()) {
                if (teacherAiTaskService != null && teacherAiTaskService.isTaskCancelled(jobId)) {
                    cancelled = true;
                    break;
                }

                UUID questionId = entry.getKey();
                List<UUID> answerIds = entry.getValue();

                Question question = questionRepository.findByIdWithOptionsAndExam(questionId).orElse(null);
                if (question == null) continue;

                // Fetch all candidate answers for this question
                List<CandidateAnswer> allAnswers = candidateAnswerRepository.findAllById(answerIds);
                if (allAnswers.isEmpty()) continue;

                int cursor = 0;
                while (cursor < allAnswers.size()) {
                    if (teacherAiTaskService != null && teacherAiTaskService.isTaskCancelled(jobId)) {
                        cancelled = true;
                        break outerLoop;
                    }

                    // Dynamic Token-Aware Batch Packing: evaluate active slot budget and pack submissions greedily
                    int tokenBudget = geminiRotationService.getOptimalBatchTokenBudget();
                    int maxCandidatesAllowed = geminiRotationService.getMaxBatchCandidateCount();
                    int maxBatchLimit = (batchSize > 0) ? Math.min(batchSize, maxCandidatesAllowed) : maxCandidatesAllowed;

                    int basePromptTokens = GeminiTokenEstimator.estimateQuestionBaseTokens(question);
                    List<CandidateAnswer> batchAnswers = new ArrayList<>();
                    List<UUID> batchIds = new ArrayList<>();
                    int accumulatedTokens = basePromptTokens;

                    while (cursor < allAnswers.size() && batchAnswers.size() < maxBatchLimit) {
                        CandidateAnswer nextCandidate = allAnswers.get(cursor);
                        int candidateTokens = GeminiTokenEstimator.estimateSubmissionTokens(nextCandidate)
                                + GeminiTokenEstimator.ESTIMATED_OUTPUT_TOKENS_PER_ANSWER;

                        // If adding this candidate exceeds budget AND we already have at least 1 candidate, finalize this batch
                        if (!batchAnswers.isEmpty() && (accumulatedTokens + candidateTokens) > tokenBudget) {
                            break;
                        }

                        batchAnswers.add(nextCandidate);
                        batchIds.add(nextCandidate.getId());
                        accumulatedTokens += candidateTokens;
                        cursor++;
                    }

                    // Safety guard: ensure at least one submission moves forward
                    if (batchAnswers.isEmpty() && cursor < allAnswers.size()) {
                        CandidateAnswer singleAns = allAnswers.get(cursor++);
                        batchAnswers.add(singleAns);
                        batchIds.add(singleAns.getId());
                    }

                    log.info("[BACKGROUND WORKER] Dispatched dynamic batch: {} submission(s) (~{} estimated tokens, budget: {}) for question {}",
                            batchAnswers.size(), accumulatedTokens, tokenBudget, questionId);

                    AiBatchGradingResultDto resultDto = null;

                    try {
                        // Call Gemini AI outside DB transaction
                        resultDto = geminiGradingService.gradeBatch(question, batchAnswers);

                    } catch (GeminiAllSlotsExhaustedException ex) {
                        log.warn("[BACKGROUND WORKER] All Gemini slots exhausted for question ID {}: {}. Sleeping 62s before retrying this batch...",
                                questionId, ex.getMessage());
                        try {
                            Thread.sleep(62_000);
                            if (teacherAiTaskService != null && teacherAiTaskService.isTaskCancelled(jobId)) {
                                cancelled = true;
                                break outerLoop;
                            }
                            // Retry this batch once after cooldown
                            resultDto = geminiGradingService.gradeBatch(question, batchAnswers);
                        } catch (InterruptedException ie) {
                            Thread.currentThread().interrupt();
                            log.warn("[BACKGROUND WORKER] Sleep interrupted during rate limit cooldown for question ID {}. Stopping worker.", questionId);
                            abortedByError = true;
                            break outerLoop;
                        } catch (Exception retryEx) {
                            log.error("[BACKGROUND WORKER] Retry after 62s cooldown also failed for question ID {}: {}. Retaining remaining answers as PENDING_MANUAL.",
                                    questionId, retryEx.getMessage(), retryEx);
                            abortedByError = true;
                            break outerLoop;
                        }

                    } catch (Exception e) {
                        log.error("[BACKGROUND WORKER] AI grading stopped due to Google Gemini service error for question ID {}: {}. Retaining remaining answers as PENDING_MANUAL.",
                                questionId, e.getMessage(), e);
                        abortedByError = true;
                        break outerLoop;
                    }

                    // If evaluations received, persist and commit this batch to DB immediately!
                    if (resultDto != null && resultDto.getResults() != null && !resultDto.getResults().isEmpty()) {
                        final AiBatchGradingResultDto finalResultDto = resultDto;
                        Set<UUID> batchAttemptIds = new HashSet<>();

                        transactionTemplate.executeWithoutResult(status -> {
                            List<CandidateAnswer> freshAnswers = candidateAnswerRepository.findAllById(batchIds);
                            List<CandidateAnswer> targetAnswers = (freshAnswers != null && !freshAnswers.isEmpty()) ? freshAnswers : batchAnswers;
                            processBatchResults(finalResultDto, targetAnswers, batchAttemptIds);
                            candidateAnswerRepository.saveAllAndFlush(targetAnswers);
                        });

                        affectedAttemptIds.addAll(batchAttemptIds);
                        processedAnswersTotal += batchAnswers.size();
                        aiMetricsRedisService.updateJobProgress(jobId, processedAnswersTotal);

                        int pct = totalAnswers > 0 ? Math.min(99, (processedAnswersTotal * 100) / totalAnswers) : 0;
                        teacherAiTaskService.updateTaskProgress(jobId, pct, processedAnswersTotal,
                                String.format("Đã chấm %d/%d bài làm tự luận.", processedAnswersTotal, totalAnswers));

                        log.info("[BACKGROUND WORKER] COMMITTED dynamic AI batch to DB for question {}: {} answers graded and saved (Progress: {}/{}).",
                                questionId, batchAnswers.size(), processedAnswersTotal, totalAnswers);

                        // Immediately update attempt scores and sync with Redis
                        transactionTemplate.executeWithoutResult(status -> {
                            finalizeAffectedAttempts(batchAttemptIds);
                        });
                    }
                }
            }

            // Final sync pass for all affected attempts
            if (!affectedAttemptIds.isEmpty()) {
                transactionTemplate.executeWithoutResult(status -> {
                    int finalizedCount = finalizeAffectedAttempts(affectedAttemptIds);
                    log.info("[BACKGROUND WORKER] Completed async AI grading. Finalized {} exam attempt(s).", finalizedCount);
                });
                evictDashboardCachesAfterGrading(teacherId, affectedAttemptIds);
            }

            if (cancelled) {
                log.info("[BACKGROUND WORKER] AI grading job [{}] stopped early due to teacher cancellation.", jobId);
            } else if (abortedByError) {
                teacherAiTaskService.failTask(jobId, "AI grading stopped prematurely due to Gemini service error or exhaustion.");
            } else {
                // Mark task completed in TeacherAiTaskService
                teacherAiTaskService.completeGradingTask(jobId);
            }

        } catch (Exception e) {
            log.error("[BACKGROUND WORKER] Fatal error in async AI grading job {}: {}", jobId, e.getMessage(), e);
            teacherAiTaskService.failTask(jobId, e.getMessage());
        } finally {
            aiMetricsRedisService.removeActiveJob(jobId);
            if (examId != null) {
                stringRedisTemplate.delete("ai:grading:lock:exam:" + examId);
                log.info("[BACKGROUND WORKER] AI grading job [{}] completed. Released Redis lock for exam ID {}", jobId, examId);
            }
            if (teacherId != null) {
                concurrencyLimiter.releaseSlot(teacherId, jobId);
                log.info("[BACKGROUND WORKER] AI grading job [{}] completed. Released Redis slot for teacher ID {}", jobId, teacherId);
            }
        }
    }

    /**
     * Maps evaluation scores and feedback from Gemini to candidate answers and saves updates.
     */
    private void processBatchResults(AiBatchGradingResultDto resultDto,
                                    List<CandidateAnswer> batchAnswers,
                                    Set<UUID> affectedAttemptIds) {
        Map<String, AiSingleGradeDto> resultMap = new HashMap<>();
        if (resultDto.getResults() != null) {
            for (AiSingleGradeDto item : resultDto.getResults()) {
                if (item.getCandidateAnswerId() != null) {
                    resultMap.put(item.getCandidateAnswerId().toLowerCase(), item);
                }
            }
        }

        for (CandidateAnswer ans : batchAnswers) {
            AiSingleGradeDto singleRes = resultMap.get(ans.getId().toString().toLowerCase());
            if (singleRes == null) {
                log.warn("[BACKGROUND WORKER] Candidate answer ID {} was not evaluated by Gemini. Retaining PENDING_MANUAL.", ans.getId());
                continue;
            }
            double awarded = singleRes.getAwardedScore() != null ? singleRes.getAwardedScore() : 0.0;
            String feedback = singleRes.getFeedback() != null ? singleRes.getFeedback() : "AI Evaluated response.";

            ans.setAwardedScore(awarded);
            ans.setTeacherFeedback(feedback);
            ans.setAiGradingExplanation(feedback);
            ans.setGradingStatus(GradingStatus.GRADED);
            candidateAnswerRepository.save(ans);

            affectedAttemptIds.add(ans.getExamAttempt().getId());
        }
    }

    /**
     * Synchronizes affected exam attempts: calculates total score and transitions status
     * to SUBMITTED if no pending essay questions remain.
     */
    @Transactional
    public int finalizeAffectedAttempts(Set<UUID> attemptIds) {
        int finalizedCount = 0;

        for (UUID attemptId : attemptIds) {
            ExamAttempt attempt = examAttemptRepository.findByIdWithExamAndUser(attemptId).orElse(null);
            if (attempt == null) continue;

            // Preserve DISQUALIFIED status and score; never restore a disqualified attempt to SUBMITTED
            if (attempt.getStatus() == AttemptStatus.DISQUALIFIED) {
                log.info("Skipping finalization for disqualified attempt ID {}", attemptId);
                continue;
            }

            long remainingPending = candidateAnswerRepository.countByExamAttemptIdAndGradingStatus(
                    attemptId, GradingStatus.PENDING_MANUAL);
            Double totalScore = candidateAnswerRepository.sumAwardedScoreByAttemptId(attemptId);

            if (remainingPending == 0) {
                attempt.setStatus(AttemptStatus.SUBMITTED);
                attempt.setTotalScore(totalScore != null ? Math.round(totalScore * 100.0) / 100.0 : 0.0);
                finalizedCount++;
                log.info("Attempt ID {} finalized with status SUBMITTED, totalScore={}", attemptId, attempt.getTotalScore());
            } else {
                attempt.setStatus(AttemptStatus.AWAITING_MANUAL_GRADING);
                attempt.setTotalScore(null);
            }

            examAttemptRepository.save(attempt);

            // Update Redis cache for real-time student result view, respecting showResultsToStudents
            try {
                boolean showResults = attempt.getExam() == null
                        || !Boolean.FALSE.equals(attempt.getExam().getShowResultsToStudents());
                Double rawMaxScore = (attempt.getExam() != null && questionRepository != null)
                        ? questionRepository.sumPointsByExamId(attempt.getExam().getId())
                        : null;
                double resolvedMaxScore = (rawMaxScore != null && rawMaxScore > 0.0) ? rawMaxScore : 10.0;
                boolean isGuest = attempt.getUser() == null;
                String candidateName = !isGuest
                        ? attempt.getUser().getFullName()
                        : (attempt.getGuestName() != null && !attempt.getGuestName().isBlank()
                                ? attempt.getGuestName().trim() : "Guest Candidate");

                String message;
                if (!showResults) {
                    message = "Bài thi đã được nộp thành công. Điểm số được ẩn theo cấu hình của giáo viên.";
                } else {
                    message = remainingPending == 0
                            ? "Bài thi đã được nộp và hoàn tất chấm điểm tự động."
                            : "Bài thi đã nộp thành công và đang chờ giáo viên chấm phần tự luận.";
                }

                SubmitResultResponse cachedResult = SubmitResultResponse.builder()
                        .attemptId(attempt.getId())
                        .examTitle(attempt.getExam() != null ? attempt.getExam().getTitle() : null)
                        .status(attempt.getStatus())
                        .totalScore(showResults ? attempt.getTotalScore() : null)
                        .maxScore(showResults ? resolvedMaxScore : null)
                        .showResultsToStudents(showResults)
                        .isGuest(isGuest)
                        .candidateName(candidateName)
                        .submitTime(attempt.getSubmitTime())
                        .message(message)
                        .build();
                redisExamSessionService.cacheSubmissionResult(attempt.getId(), cachedResult, 1440L);
                redisExamSessionService.cacheAttemptMetadata(attempt.getId(), AttemptMetadataDto.builder()
                        .attemptId(attempt.getId())
                        .examId(attempt.getExam() != null ? attempt.getExam().getId() : null)
                        .userId(attempt.getUser() != null ? attempt.getUser().getId() : null)
                        .guestIdentifier(attempt.getGuestIdentifier())
                        .expireAt(attempt.getExpireAt())
                        .status(attempt.getStatus())
                        .build(), 1440L);
            } catch (Exception e) {
                log.warn("Could not synchronize attempt {} to Redis cache: {}", attemptId, e.getMessage());
            }
        }

        return finalizedCount;
    }

    private void evictDashboardCachesAfterGrading(UUID teacherId, Set<UUID> attemptIds) {
        if (cacheManager == null) {
            return;
        }
        try {
            org.springframework.cache.Cache gradingStats = cacheManager.getCache(com.quicktest.config.CacheConfig.CACHE_GRADING_STATS);
            if (gradingStats != null) {
                gradingStats.clear();
            }
            org.springframework.cache.Cache adminDash = cacheManager.getCache(com.quicktest.config.CacheConfig.CACHE_ADMIN_DASHBOARD);
            if (adminDash != null) {
                adminDash.evict("global");
            }
            if (teacherId != null) {
                org.springframework.cache.Cache teacherDash = cacheManager.getCache(com.quicktest.config.CacheConfig.CACHE_TEACHER_DASHBOARD);
                if (teacherDash != null) {
                    teacherDash.evict(teacherId);
                }
            }
            org.springframework.cache.Cache studentDash = cacheManager.getCache(com.quicktest.config.CacheConfig.CACHE_STUDENT_DASHBOARD);
            if (studentDash != null && attemptIds != null) {
                for (UUID attemptId : attemptIds) {
                    examAttemptRepository.findByIdWithExamAndUser(attemptId)
                            .map(ExamAttempt::getUser)
                            .map(com.quicktest.modules.iam.entity.User::getId)
                            .ifPresent(studentDash::evict);
                }
            }
        } catch (Exception ex) {
            log.warn("[BACKGROUND WORKER] Failed to evict dashboard caches after grading: {}", ex.getMessage());
        }
    }
}
