package com.quicktest.modules.proctoring.service;

import com.quicktest.config.CacheEvictionService;
import com.quicktest.core.common.PageResponse;
import com.quicktest.core.exception.AppException;
import com.quicktest.core.exception.ResourceNotFoundException;
import com.quicktest.core.logging.AuditLog;
import com.quicktest.core.notify.QuickNotifyDispatcherService;
import com.quicktest.core.notify.QuickNotifyTokenService;
import com.quicktest.modules.assessment.entity.Exam;
import com.quicktest.modules.assessment.repository.ExamRepository;
import com.quicktest.modules.iam.entity.Role;
import com.quicktest.modules.iam.entity.User;
import com.quicktest.modules.proctoring.dto.*;
import com.quicktest.modules.proctoring.entity.ViolationLog;
import com.quicktest.modules.proctoring.entity.ViolationType;
import com.quicktest.modules.proctoring.repository.ViolationLogRepository;
import com.quicktest.modules.session.dto.SaveAnswerRequest;
import com.quicktest.modules.session.dto.SubmissionMessage;
import com.quicktest.modules.session.entity.AttemptStatus;
import com.quicktest.modules.session.entity.ExamAttempt;
import com.quicktest.modules.session.repository.ExamAttemptRepository;
import com.quicktest.modules.session.service.CandidateAccessGuard;
import com.quicktest.modules.session.service.ExamSubmissionProducer;
import com.quicktest.modules.session.service.RedisExamSessionService;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageImpl;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.redis.core.RedisOperations;
import org.springframework.data.redis.core.SessionCallback;
import org.springframework.data.redis.core.StringRedisTemplate;
import org.springframework.http.HttpStatus;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Duration;
import java.time.LocalDateTime;
import java.util.*;
import java.util.stream.Collectors;

/**
 * Service implementation managing real-time candidate proctoring, telemetry tracking,
 * atomic Redis counters, asynchronous violation logging, threshold auto-disqualification,
 * and teacher monitoring broadcasts.
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class ProctoringServiceImpl implements ProctoringService {

    private static final int DEFAULT_MAX_VIOLATIONS = 5;
    private static final Duration REDIS_KEY_TTL = Duration.ofHours(24);
    private static final Duration HEARTBEAT_TTL = Duration.ofSeconds(60);

    private static final String KEY_VIOLATIONS_COUNT = "quicktest:attempt:%s:violation_count";
    private static final String KEY_ATTEMPT_STATUS = "quicktest:attempt:%s:status";
    private static final String KEY_VIOLATIONS_TYPE = "proctoring:attempt:%s:type:%s";
    private static final String KEY_HEARTBEAT = "quicktest:attempt:%s:heartbeat";

    private final ExamRepository examRepository;
    private final ExamAttemptRepository examAttemptRepository;
    private final ViolationLogRepository violationLogRepository;
    private final StringRedisTemplate stringRedisTemplate;
    private final SimpMessagingTemplate messagingTemplate;
    private final QuickNotifyDispatcherService quickNotifyDispatcher;
    private final QuickNotifyTokenService quickNotifyTokenService;
    private final RedisExamSessionService redisExamSessionService;
    private final ExamSubmissionProducer examSubmissionProducer;
    private final ProctoringQueryService proctoringQueryService;
    private final CandidateAccessGuard candidateAccessGuard;

    @Autowired(required = false)
    private RedisProctoringService redisProctoringService;

    @Autowired(required = false)
    private CacheEvictionService cacheEvictionService;

    private void evictStudentDashboardCache(UUID userId) {
        if (cacheEvictionService != null) {
            cacheEvictionService.evictStudentDashboard(userId);
        }
    }

    @Override
    @Transactional
    public ViolationAlertMessage recordViolation(UUID attemptId, ViolationReportMessage report, UUID authenticatedUserId) {
        return recordViolation(attemptId, report, authenticatedUserId, null);
    }

    @Override
    @Transactional
    public ViolationAlertMessage recordViolation(
            UUID attemptId,
            ViolationReportMessage report,
            UUID authenticatedUserId,
            String guestIdentifier) {
        log.info("Recording proctoring violation for attemptId: {}, type: {}, userId: {}",
                attemptId, report.getViolationType(), authenticatedUserId);

        ExamAttempt attempt = examAttemptRepository.findByIdWithExamAndUser(attemptId)
                .orElseThrow(() -> new ResourceNotFoundException("ExamAttempt", "id", attemptId));

        // Strictly verify attempt ownership
        if (candidateAccessGuard != null) {
            candidateAccessGuard.verifyAttemptOwnership(attempt, authenticatedUserId, guestIdentifier);
        } else {
            if (attempt.getUser() != null) {
                if (authenticatedUserId == null || !attempt.getUser().getId().equals(authenticatedUserId)) {
                    throw new AccessDeniedException("You are not authorized to submit telemetry for this attempt");
                }
            } else if (guestIdentifier == null || guestIdentifier.isBlank()
                    || attempt.getGuestIdentifier() == null
                    || !guestIdentifier.trim().equalsIgnoreCase(attempt.getGuestIdentifier().trim())) {
                throw new AccessDeniedException("Guest identifier does not match this attempt");
            }
        }

        String safeEvidenceUrl = candidateAccessGuard != null
                ? candidateAccessGuard.validateEvidenceUrl(attemptId, report.getEvidenceUrl())
                : report.getEvidenceUrl();

        Exam exam = attempt.getExam();
        int maxAllowed = (exam.getMaxViolations() != null && exam.getMaxViolations() > 0)
                ? exam.getMaxViolations()
                : DEFAULT_MAX_VIOLATIONS;

        // If attempt is already DISQUALIFIED, return disqualified alert so client immediately locks screen
        if (attempt.getStatus() == AttemptStatus.DISQUALIFIED) {
            return ViolationAlertMessage.builder()
                    .attemptId(attemptId)
                    .violationType(report.getViolationType())
                    .violationCount(attempt.getViolationCount() != null ? attempt.getViolationCount() : maxAllowed)
                    .maxAllowed(maxAllowed)
                    .remainingAllowed(0)
                    .disqualified(true)
                    .message("Bài thi đã bị đình chỉ do vi phạm quy chế thi.")
                    .timestamp(LocalDateTime.now())
                    .build();
        }

        // Only record violations if attempt is actively in progress
        if (attempt.getStatus() != AttemptStatus.IN_PROGRESS) {
            log.warn("Attempt {} is not IN_PROGRESS (status: {}). Rejecting violation recording.",
                    attemptId, attempt.getStatus());
            throw new AppException("Cannot report violations for an exam attempt that is not IN_PROGRESS", HttpStatus.BAD_REQUEST);
        }

        boolean isProctoringEnabled = exam.getIsProctoringEnabled() != null && exam.getIsProctoringEnabled();

        // If proctoring is not enabled by the instructor, bypass violation recording
        if (!isProctoringEnabled) {
            log.info("Proctoring is disabled for exam {}. Ignoring violation for attempt {}.",
                    exam.getId(), attemptId);
            return ViolationAlertMessage.builder()
                    .attemptId(attemptId)
                    .violationType(report.getViolationType())
                    .violationCount(attempt.getViolationCount())
                    .maxAllowed(maxAllowed)
                    .remainingAllowed(maxAllowed)
                    .disqualified(false)
                    .message("Proctoring is disabled for this exam.")
                    .timestamp(LocalDateTime.now())
                    .build();
        }

        report.setAttemptId(attemptId);
        report.setEvidenceUrl(safeEvidenceUrl);

        if (redisProctoringService != null) {
            Duration remainingDuration = attempt.getExpireAt() != null
                    ? Duration.between(LocalDateTime.now(), attempt.getExpireAt())
                    : Duration.ofHours(4);
            if (remainingDuration.isNegative()) {
                remainingDuration = Duration.ofMinutes(5);
            }

            ViolationAlertMessage alert = redisProctoringService.recordViolationInMemory(
                    attemptId, exam.getId(), maxAllowed, remainingDuration, report);

            // Broadcast STOMP fallback to candidate & teacher monitoring room (QuickNotify already sent by RedisProctoringService)
            broadcastToCandidateStompOnly(attempt, alert);
            String desc = (report.getDescription() != null && !report.getDescription().isBlank())
                    ? report.getDescription().trim()
                    : "Detected rule violation: " + report.getViolationType().name();
            CandidateViolationEvent teacherEvent = CandidateViolationEvent.builder()
                    .attemptId(attemptId)
                    .examId(exam.getId())
                    .candidateName(resolveCandidateName(attempt))
                    .candidateIdentifier(resolveCandidateIdentifier(attempt))
                    .violationType(report.getViolationType())
                    .violationCount(alert.getViolationCount())
                    .description(desc)
                    .evidenceUrl(safeEvidenceUrl)
                    .disqualified(Boolean.TRUE.equals(alert.getDisqualified()))
                    .timestamp(LocalDateTime.now())
                    .build();
            broadcastToTeacher(exam.getId(), teacherEvent);

            if (Boolean.TRUE.equals(alert.getDisqualified())) {
                finalizeDisqualifiedAttempt(attempt, alert.getViolationCount(), maxAllowed);
            }
            return alert;
        }

        // Fallback path when RedisProctoringService is not wired (isolated unit tests)
        String countKey = String.format(KEY_VIOLATIONS_COUNT, attemptId);
        Long redisCount = stringRedisTemplate.opsForValue().increment(countKey);
        stringRedisTemplate.expire(countKey, REDIS_KEY_TTL);

        String typeKey = String.format(KEY_VIOLATIONS_TYPE, attemptId, report.getViolationType().name());
        stringRedisTemplate.opsForValue().increment(typeKey);
        stringRedisTemplate.expire(typeKey, REDIS_KEY_TTL);

        int currentTotal = redisCount != null ? redisCount.intValue() : (attempt.getViolationCount() + 1);

        ViolationLog logEntry = ViolationLog.builder()
                .examAttempt(attempt)
                .violationType(report.getViolationType())
                .description(report.getDescription() != null && !report.getDescription().isBlank()
                        ? report.getDescription().trim()
                        : "Detected rule violation: " + report.getViolationType().name())
                .evidenceUrl(safeEvidenceUrl)
                .build();
        violationLogRepository.save(logEntry);

        attempt.setViolationCount(currentTotal);

        boolean isDisqualified = currentTotal >= maxAllowed;
        if (isDisqualified) {
            log.warn("Attempt {} has exceeded violation threshold ({}/{}). Auto-disqualifying candidate.",
                    attemptId, currentTotal, maxAllowed);
            attempt.setStatus(AttemptStatus.DISQUALIFIED);
        }
        examAttemptRepository.save(attempt);

        int remaining = Math.max(0, maxAllowed - currentTotal);
        String alertText = isDisqualified
                ? String.format("Candidate disqualified! Violation limit exceeded (%d/%d).", currentTotal, maxAllowed)
                : String.format("Violation detected: %s. Total violations: %d/%d. Remaining warnings: %d.",
                        report.getViolationType().name(), currentTotal, maxAllowed, remaining);

        ViolationAlertMessage alertMessage = ViolationAlertMessage.builder()
                .attemptId(attemptId)
                .violationType(report.getViolationType())
                .violationCount(currentTotal)
                .maxAllowed(maxAllowed)
                .remainingAllowed(remaining)
                .evidenceUrl(safeEvidenceUrl)
                .disqualified(isDisqualified)
                .message(alertText)
                .timestamp(LocalDateTime.now())
                .build();

        broadcastToCandidate(attempt, alertMessage);

        CandidateViolationEvent teacherEvent = CandidateViolationEvent.builder()
                .attemptId(attemptId)
                .examId(exam.getId())
                .candidateName(resolveCandidateName(attempt))
                .candidateIdentifier(resolveCandidateIdentifier(attempt))
                .violationType(report.getViolationType())
                .violationCount(currentTotal)
                .description(logEntry.getDescription())
                .evidenceUrl(safeEvidenceUrl)
                .disqualified(isDisqualified)
                .timestamp(LocalDateTime.now())
                .build();

        broadcastToTeacher(exam.getId(), teacherEvent);

        return alertMessage;
    }

    private void finalizeDisqualifiedAttempt(ExamAttempt attempt, Integer violationCount, int maxAllowedViolations) {
        UUID attemptId = attempt.getId();
        Exam exam = attempt.getExam();
        log.warn("Attempt {} reached violation limit ({}/{}). Finalizing disqualified attempt.",
                attemptId, violationCount, maxAllowedViolations);
        attempt.setStatus(AttemptStatus.DISQUALIFIED);
        attempt.setViolationCount(violationCount);
        examAttemptRepository.save(attempt);
        if (attempt.getUser() != null) {
            evictStudentDashboardCache(attempt.getUser().getId());
        }

        boolean lockAcquired = redisExamSessionService.acquireSubmissionLock(attemptId, 300L);
        if (!lockAcquired) {
            log.info("Submission lock already active for disqualified attemptId: {}; skipping duplicate RabbitMQ publish.", attemptId);
            return;
        }
        try {
            Map<UUID, SaveAnswerRequest> draftAnswers = redisExamSessionService.getDraftAnswers(attemptId);
            boolean showResults = exam == null || !Boolean.FALSE.equals(exam.getShowResultsToStudents());
            SubmissionMessage message = SubmissionMessage.builder()
                    .attemptId(attemptId)
                    .examId(exam.getId())
                    .examTitle(exam.getTitle())
                    .userId(attempt.getUser() != null ? attempt.getUser().getId() : null)
                    .guestIdentifier(attempt.getGuestIdentifier())
                    .candidateName(resolveCandidateName(attempt))
                    .showResultsToStudents(showResults)
                    .submitTime(LocalDateTime.now())
                    .answers(draftAnswers)
                    .build();

            examSubmissionProducer.sendSubmissionMessage(message);
        } catch (Exception ex) {
            redisExamSessionService.releaseSubmissionLock(attemptId);
            log.error("Failed to enqueue submission message on auto-disqualification for attemptId: {}", attemptId, ex);
        }
    }

    @Override
    @Transactional(readOnly = true)
    public PageResponse<AttemptMonitorResponse> getExamMonitoring(
            UUID examId,
            AttemptStatus status,
            Boolean hasViolation,
            String search,
            Pageable pageable,
            User currentTeacher) {

        log.debug("Teacher {} querying proctoring monitoring for examId: {}, status: {}, hasViolation: {}",
                currentTeacher.getId(), examId, status, hasViolation);

        Exam exam = examRepository.findById(examId)
                .orElseThrow(() -> new ResourceNotFoundException("Exam", "id", examId));

        verifyExamOwnership(exam, currentTeacher);

        boolean hasSearch = search != null && !search.trim().isEmpty();
        boolean needsLiveHydrationFilterOrSort = hasViolation != null
                || (pageable != null && pageable.getSort().getOrderFor("violationCount") != null);

        if (needsLiveHydrationFilterOrSort) {
            List<ExamAttempt> allAttempts = hasSearch
                    ? examAttemptRepository.searchAttemptsByExamId(
                            examId, "%" + search.trim().toLowerCase() + "%", Pageable.unpaged()).getContent()
                    : examAttemptRepository.findByExamId(examId, Pageable.unpaged()).getContent();

            if (allAttempts.isEmpty()) {
                return PageResponse.from(new PageImpl<>(Collections.emptyList(), pageable, 0));
            }

            List<AttemptMonitorResponse> hydrated = hydrateMonitorResponses(examId, allAttempts);
            List<AttemptMonitorResponse> filtered = hydrated.stream()
                    .filter(item -> status == null || item.getStatus() == status)
                    .filter(item -> {
                        if (hasViolation == null)
                            return true;
                        int count = item.getViolationCount() != null ? item.getViolationCount() : 0;
                        return Boolean.TRUE.equals(hasViolation) ? count > 0 : count == 0;
                    })
                    .collect(Collectors.toList());

            if (pageable != null && pageable.getSort().getOrderFor("violationCount") != null) {
                Sort.Order order = pageable.getSort().getOrderFor("violationCount");
                Comparator<AttemptMonitorResponse> cmp = Comparator.comparingInt(
                        a -> a.getViolationCount() != null ? a.getViolationCount() : 0);
                if (order.isDescending()) {
                    cmp = cmp.reversed();
                }
                filtered.sort(cmp);
            }

            int start = pageable != null && pageable.isPaged() ? (int) pageable.getOffset() : 0;
            int end = pageable != null && pageable.isPaged()
                    ? Math.min(start + pageable.getPageSize(), filtered.size())
                    : filtered.size();
            List<AttemptMonitorResponse> pageSlice = start < filtered.size()
                    ? filtered.subList(start, end)
                    : Collections.emptyList();

            Page<AttemptMonitorResponse> responsePage = new PageImpl<>(
                    pageSlice,
                    pageable != null ? pageable : Pageable.unpaged(),
                    filtered.size());
            return PageResponse.from(responsePage);
        }

        Page<ExamAttempt> attemptsPage;
        if (hasSearch && status != null) {
            String pattern = "%" + search.trim().toLowerCase() + "%";
            attemptsPage = examAttemptRepository.searchAttemptsByExamIdAndStatus(examId, status, pattern, pageable);
        } else if (hasSearch) {
            String pattern = "%" + search.trim().toLowerCase() + "%";
            attemptsPage = examAttemptRepository.searchAttemptsByExamId(examId, pattern, pageable);
        } else if (status != null) {
            attemptsPage = examAttemptRepository.findByExamIdAndStatus(examId, status, pageable);
        } else {
            attemptsPage = examAttemptRepository.findByExamId(examId, pageable);
        }

        List<ExamAttempt> attempts = attemptsPage.getContent();
        if (attempts.isEmpty()) {
            return PageResponse.from(attemptsPage.map(ea -> null));
        }

        List<AttemptMonitorResponse> content = hydrateMonitorResponses(examId, attempts);
        Page<AttemptMonitorResponse> responsePage = new PageImpl<>(content, pageable, attemptsPage.getTotalElements());
        return PageResponse.from(responsePage);
    }

    private List<AttemptMonitorResponse> hydrateMonitorResponses(UUID examId, List<ExamAttempt> attempts) {

        // Pipelined Redis batch fetch: retrieve all violation counts and online heartbeats in a SINGLE network round-trip!
        final int n = attempts.size();
        List<Object> pipelinedResults = null;
        try {
            pipelinedResults = stringRedisTemplate.executePipelined(new SessionCallback<Object>() {
                @Override
                @SuppressWarnings("unchecked")
                public <K, V> Object execute(RedisOperations<K, V> operations) {
                    RedisOperations<String, String> ops = (RedisOperations<String, String>) operations;
                    // 1. Queue all violation count GETs [indices 0 .. n-1]
                    for (ExamAttempt ea : attempts) {
                        ops.opsForValue().get(String.format(KEY_VIOLATIONS_COUNT, ea.getId()));
                    }
                    // 2. Queue all attempt status GETs from Redis RAM buffer [indices n .. 2n-1]
                    for (ExamAttempt ea : attempts) {
                        ops.opsForValue().get(String.format(KEY_ATTEMPT_STATUS, ea.getId()));
                    }
                    // 3. Queue all heartbeat HASKEYs [indices 2n .. 3n-1]
                    for (ExamAttempt ea : attempts) {
                        ops.hasKey(String.format(KEY_HEARTBEAT, ea.getId()));
                    }
                    return null;
                }
            });
        } catch (Exception ex) {
            log.warn("Redis pipelining failed during proctoring monitoring fetch. Falling back to DB state. Error: {}", ex.getMessage());
        }

        // Map results back using index correlation without executing single-key Redis queries in a loop
        List<AttemptMonitorResponse> content = new ArrayList<>(n);
        for (int i = 0; i < n; i++) {
            ExamAttempt ea = attempts.get(i);

            // Extract violation count from pipelined batch
            int effectiveViolationCount = ea.getViolationCount() != null ? ea.getViolationCount() : 0;
            if (pipelinedResults != null && i < pipelinedResults.size()) {
                Object countObj = pipelinedResults.get(i);
                if (countObj != null) {
                    try {
                        effectiveViolationCount = Integer.parseInt(countObj.toString());
                    } catch (NumberFormatException ignored) {
                    }
                }
            }

            // Extract real-time attempt status from Redis in RAM (overrides DB if disqualified in RAM)
            AttemptStatus effectiveStatus = ea.getStatus();
            int statusIdx = n + i;
            if (pipelinedResults != null && statusIdx < pipelinedResults.size()) {
                Object statusObj = pipelinedResults.get(statusIdx);
                if (statusObj != null && "DISQUALIFIED".equalsIgnoreCase(statusObj.toString())) {
                    effectiveStatus = AttemptStatus.DISQUALIFIED;
                }
            }

            // Extract online status from pipelined batch
            boolean isOnline = false;
            int heartbeatIdx = 2 * n + i;
            if (pipelinedResults != null && heartbeatIdx < pipelinedResults.size()) {
                Object onlineObj = pipelinedResults.get(heartbeatIdx);
                if (onlineObj instanceof Boolean b) {
                    isOnline = b;
                } else if (onlineObj != null) {
                    isOnline = Boolean.parseBoolean(onlineObj.toString());
                }
            }

            content.add(AttemptMonitorResponse.builder()
                    .attemptId(ea.getId())
                    .examId(examId)
                    .userId(ea.getUser() != null ? ea.getUser().getId() : null)
                    .candidateName(resolveCandidateName(ea))
                    .candidateIdentifier(resolveCandidateIdentifier(ea))
                    .status(effectiveStatus)
                    .violationCount(effectiveViolationCount)
                    .isDisqualified(effectiveStatus == AttemptStatus.DISQUALIFIED)
                    .startTime(ea.getStartTime())
                    .expireAt(ea.getExpireAt())
                    .submitTime(ea.getSubmitTime())
                    .isOnline(isOnline)
                    .build());
        }

        return content;
    }

    @Override
    @Transactional(readOnly = true)
    public List<ViolationLogResponse> getAttemptViolations(UUID attemptId, User currentTeacher) {
        log.debug("Teacher {} querying violations for attemptId: {}", currentTeacher.getId(), attemptId);

        ExamAttempt attempt = examAttemptRepository.findByIdWithExam(attemptId)
                .orElseThrow(() -> new ResourceNotFoundException("ExamAttempt", "id", attemptId));

        verifyExamOwnership(attempt.getExam(), currentTeacher);

        List<ViolationLog> logs = violationLogRepository.findByExamAttemptIdOrderByTimestampAsc(attemptId);

        return logs.stream()
                .map(v -> ViolationLogResponse.builder()
                        .id(v.getId())
                        .attemptId(attemptId)
                        .violationType(v.getViolationType())
                        .description(v.getDescription())
                        .evidenceUrl(v.getEvidenceUrl())
                        .timestamp(v.getTimestamp())
                        .build())
                .collect(Collectors.toList());
    }

    @Override
    @Transactional(readOnly = true)
    public AttemptRealtimeStatusResponse getAttemptRealtimeStatus(UUID attemptId, User currentTeacher) {
        log.debug("Teacher {} querying realtime status for attemptId: {}", currentTeacher.getId(), attemptId);

        ExamAttempt attempt = examAttemptRepository.findByIdWithExamAndUser(attemptId)
                .orElseThrow(() -> new ResourceNotFoundException("ExamAttempt", "id", attemptId));

        verifyExamOwnership(attempt.getExam(), currentTeacher);

        int violationCount = getEffectiveViolationCount(attempt);
        boolean isOnline = isCandidateOnline(attemptId);

        // Aggregated breakdown of violation types & recent violations
        Map<ViolationType, Long> breakdown = new EnumMap<>(ViolationType.class);
        List<ViolationLogResponse> recentResponses;

        if (attempt.getStatus() == AttemptStatus.IN_PROGRESS) {
            // Live attempt: retrieve uncommitted violation events from Redis cache (newest 10 first)
            List<ViolationLogResponse> liveLogs = proctoringQueryService.getAttemptViolationLogs(attemptId, currentTeacher);
            for (ViolationLogResponse logItem : liveLogs) {
                if (logItem.getViolationType() != null) {
                    breakdown.put(logItem.getViolationType(), breakdown.getOrDefault(logItem.getViolationType(), 0L) + 1L);
                }
            }
            int logSize = liveLogs.size();
            int fromIndex = Math.max(0, logSize - 10);
            List<ViolationLogResponse> tailReversed = new ArrayList<>(liveLogs.subList(fromIndex, logSize));
            Collections.reverse(tailReversed);
            recentResponses = tailReversed;
        } else {
            // Finalized attempt: retrieve persisted violation entities from PostgreSQL
            List<Object[]> groupedCounts = violationLogRepository.countByViolationTypeGrouped(attemptId);
            for (Object[] row : groupedCounts) {
                ViolationType vType = (ViolationType) row[0];
                Long count = (Long) row[1];
                breakdown.put(vType, count);
            }

            List<ViolationLog> recentLogs = violationLogRepository.findByExamAttemptIdOrderByTimestampDesc(attemptId);
            recentResponses = recentLogs.stream()
                    .limit(10)
                    .map(v -> ViolationLogResponse.builder()
                            .id(v.getId())
                            .attemptId(attemptId)
                            .violationType(v.getViolationType())
                            .description(v.getDescription())
                            .evidenceUrl(v.getEvidenceUrl())
                            .timestamp(v.getTimestamp())
                            .build())
                    .collect(Collectors.toList());
        }

        LocalDateTime lastHeartbeat = null;
        if (isOnline) {
            java.util.Optional<Long> hbEpochMs = redisProctoringService != null
                    ? redisProctoringService.getLastHeartbeatEpochMs(attemptId)
                    : java.util.Optional.empty();
            if (hbEpochMs.isEmpty()) {
                String hbVal = stringRedisTemplate.opsForValue().get(String.format(KEY_HEARTBEAT, attemptId));
                if (hbVal != null && !hbVal.isBlank()) {
                    try {
                        hbEpochMs = java.util.Optional.of(Long.parseLong(hbVal.trim()));
                    } catch (NumberFormatException ignored) {
                    }
                }
            }
            if (hbEpochMs.isPresent()) {
                lastHeartbeat = java.time.Instant.ofEpochMilli(hbEpochMs.get())
                        .atZone(java.time.ZoneId.systemDefault())
                        .toLocalDateTime();
            }
        }

        return AttemptRealtimeStatusResponse.builder()
                .attemptId(attemptId)
                .examId(attempt.getExam().getId())
                .candidateName(resolveCandidateName(attempt))
                .candidateIdentifier(resolveCandidateIdentifier(attempt))
                .status(attempt.getStatus())
                .violationCount(violationCount)
                .isDisqualified(attempt.getStatus() == AttemptStatus.DISQUALIFIED)
                .isOnline(isOnline)
                .lastHeartbeat(lastHeartbeat)
                .violationBreakdown(breakdown)
                .recentViolations(recentResponses)
                .build();
    }

    @Override
    @Transactional
    @AuditLog(module = "PROCTORING", action = "DISQUALIFY_ATTEMPT")
    public void disqualifyAttempt(UUID attemptId, String reason, User currentTeacher) {
        ExamAttempt attempt = examAttemptRepository.findByIdWithExamAndUser(attemptId)
                .orElseThrow(() -> new ResourceNotFoundException("ExamAttempt", "id", attemptId));

        verifyExamOwnership(attempt.getExam(), currentTeacher);

        if (attempt.getStatus() == AttemptStatus.DISQUALIFIED) {
            throw new AppException("Exam attempt is already disqualified", HttpStatus.BAD_REQUEST);
        }

        AttemptStatus previousStatus = attempt.getStatus();
        attempt.setStatus(AttemptStatus.DISQUALIFIED);

        String desc = "[TEACHER DISQUALIFICATION] " + (reason != null && !reason.isBlank()
                ? reason.trim()
                : "Manually disqualified by proctoring teacher");

        ViolationLog disqualificationLog = ViolationLog.builder()
                .examAttempt(attempt)
                .violationType(ViolationType.TEACHER_DISQUALIFY)
                .description(desc)
                .build();
        violationLogRepository.save(disqualificationLog);

        examAttemptRepository.save(attempt);
        if (attempt.getUser() != null) {
            evictStudentDashboardCache(attempt.getUser().getId());
        }

        // Synchronize disqualification flag to Redis in RAM
        String statusKey = String.format(KEY_ATTEMPT_STATUS, attemptId);
        stringRedisTemplate.opsForValue().set(statusKey, "DISQUALIFIED", REDIS_KEY_TTL);

        int maxAllowed = (attempt.getExam().getMaxViolations() != null && attempt.getExam().getMaxViolations() > 0)
                ? attempt.getExam().getMaxViolations()
                : DEFAULT_MAX_VIOLATIONS;

        // Push alerts over WebSocket
        ViolationAlertMessage alert = ViolationAlertMessage.builder()
                .attemptId(attemptId)
                .violationType(ViolationType.TEACHER_DISQUALIFY)
                .violationCount(getEffectiveViolationCount(attempt))
                .maxAllowed(maxAllowed)
                .remainingAllowed(0)
                .disqualified(true)
                .message("You have been disqualified by the instructor: " + desc)
                .timestamp(LocalDateTime.now())
                .build();

        broadcastToCandidate(attempt, alert);

        CandidateViolationEvent teacherEvent = CandidateViolationEvent.builder()
                .attemptId(attemptId)
                .examId(attempt.getExam().getId())
                .candidateName(resolveCandidateName(attempt))
                .candidateIdentifier(resolveCandidateIdentifier(attempt))
                .violationType(ViolationType.TEACHER_DISQUALIFY)
                .violationCount(getEffectiveViolationCount(attempt))
                .description(desc)
                .disqualified(true)
                .timestamp(LocalDateTime.now())
                .build();

        broadcastToTeacher(attempt.getExam().getId(), teacherEvent);

        // Package and dispatch submission message to RabbitMQ only if the attempt was still IN_PROGRESS
        // (never overwrite already-SUBMITTED answers with empty Redis drafts)
        if (previousStatus == AttemptStatus.IN_PROGRESS) {
            boolean lockAcquired = redisExamSessionService.acquireSubmissionLock(attemptId, 300L);
            if (!lockAcquired) {
                log.info("Submission lock already active for attemptId: {}; skipping duplicate RabbitMQ publish on manual disqualify.", attemptId);
                return;
            }
            try {
                Map<UUID, SaveAnswerRequest> draftAnswers = redisExamSessionService.getDraftAnswers(attemptId);
                boolean showResults = attempt.getExam() == null
                        || !Boolean.FALSE.equals(attempt.getExam().getShowResultsToStudents());
                SubmissionMessage message = SubmissionMessage.builder()
                        .attemptId(attemptId)
                        .examId(attempt.getExam().getId())
                        .examTitle(attempt.getExam().getTitle())
                        .userId(attempt.getUser() != null ? attempt.getUser().getId() : null)
                        .guestIdentifier(attempt.getGuestIdentifier())
                        .candidateName(resolveCandidateName(attempt))
                        .showResultsToStudents(showResults)
                        .submitTime(LocalDateTime.now())
                        .answers(draftAnswers)
                        .build();

                examSubmissionProducer.sendSubmissionMessage(message);
            } catch (Exception ex) {
                redisExamSessionService.releaseSubmissionLock(attemptId);
                log.error("Failed to enqueue submission message on teacher disqualification for attemptId: {}", attemptId, ex);
            }
        }
    }

    @Override
    public void recordHeartbeat(UUID attemptId) {
        String key = String.format(KEY_HEARTBEAT, attemptId);
        stringRedisTemplate.opsForValue().set(key, String.valueOf(System.currentTimeMillis()), HEARTBEAT_TTL);
    }

    @Override
    public boolean isCandidateOnline(UUID attemptId) {
        String key = String.format(KEY_HEARTBEAT, attemptId);
        Boolean hasKey = stringRedisTemplate.hasKey(key);
        return Boolean.TRUE.equals(hasKey);
    }

    @Override
    public int getViolationCount(UUID attemptId) {
        String key = String.format(KEY_VIOLATIONS_COUNT, attemptId);
        String val = stringRedisTemplate.opsForValue().get(key);
        if (val != null) {
            try {
                return Integer.parseInt(val);
            } catch (NumberFormatException ignored) {
            }
        }
        return examAttemptRepository.findById(attemptId)
                .map(ExamAttempt::getViolationCount)
                .orElse(0);
    }

    private int getEffectiveViolationCount(ExamAttempt attempt) {
        String key = String.format(KEY_VIOLATIONS_COUNT, attempt.getId());
        String val = stringRedisTemplate.opsForValue().get(key);
        if (val != null) {
            try {
                return Integer.parseInt(val);
            } catch (NumberFormatException ignored) {
            }
        }
        return attempt.getViolationCount() != null ? attempt.getViolationCount() : 0;
    }

    private void broadcastToCandidate(ExamAttempt attempt, ViolationAlertMessage alertMessage) {
        // 1. Dispatch to QuickNotify Hub (Primary)
        if (quickNotifyDispatcher != null) {
            try {
                quickNotifyDispatcher.dispatchViolationAlert(
                        attempt.getId(),
                        attempt.getExam().getId(),
                        alertMessage);
            } catch (Exception ex) {
                log.warn("Failed to dispatch alert to QuickNotify for attempt: {}", attempt.getId(), ex);
            }
        }

        // 2. Dispatch to STOMP (Standby / Fallback)
        broadcastToCandidateStompOnly(attempt, alertMessage);
    }

    private void broadcastToCandidateStompOnly(ExamAttempt attempt, ViolationAlertMessage alertMessage) {
        try {
            messagingTemplate.convertAndSend("/topic/attempts/" + attempt.getId() + "/proctoring", alertMessage);
            if (attempt.getUser() != null && attempt.getUser().getUsername() != null) {
                messagingTemplate.convertAndSendToUser(
                        attempt.getUser().getUsername(),
                        "/queue/proctoring/alert",
                        alertMessage);
            }
        } catch (Exception ex) {
            log.error("Failed to dispatch WebSocket alert to candidate attempt: {}", attempt.getId(), ex);
        }
    }

    private void broadcastToTeacher(UUID examId, CandidateViolationEvent teacherEvent) {
        try {
            messagingTemplate.convertAndSend("/topic/exams/" + examId + "/proctoring", teacherEvent);
        } catch (Exception ex) {
            log.error("Failed to dispatch WebSocket event to teacher room for exam: {}", examId, ex);
        }
    }

    @Override
    @Transactional(readOnly = true)
    public Map<String, String> generateExamRealtimeToken(UUID examId, User currentTeacher) {
        Exam exam = examRepository.findById(examId)
                .orElseThrow(() -> new ResourceNotFoundException("Exam", "id", examId));

        verifyExamOwnership(exam, currentTeacher);

        String token = quickNotifyTokenService.generateTeacherToken(currentTeacher.getId(), examId);
        String wsUrl = quickNotifyTokenService.getQuickNotifyWsUrl();

        return Map.of(
                "realtimeToken", token,
                "realtimeWsUrl", wsUrl,
                "token", token,
                "wsUrl", wsUrl,
                "topic", "exam_monitor_" + examId);
    }

    private void verifyExamOwnership(Exam exam, User currentTeacher) {
        if (currentTeacher == null) {
            throw new AccessDeniedException("You are not authorized to access proctoring information for this exam");
        }
        if (currentTeacher.getRole() == Role.ADMIN) {
            return;
        }
        if (exam.getCreatedBy() == null || !exam.getCreatedBy().getId().equals(currentTeacher.getId())) {
            throw new AccessDeniedException("You are not authorized to access proctoring information for this exam");
        }
    }

    private String resolveCandidateName(ExamAttempt ea) {
        if (ea.getUser() != null && ea.getUser().getFullName() != null) {
            return ea.getUser().getFullName();
        }
        if (ea.getGuestName() != null && !ea.getGuestName().isBlank()) {
            return ea.getGuestName().trim();
        }
        return "Anonymous Candidate";
    }

    private String resolveCandidateIdentifier(ExamAttempt ea) {
        if (ea.getUser() != null && ea.getUser().getEmail() != null) {
            return ea.getUser().getEmail();
        }
        if (ea.getGuestIdentifier() != null && !ea.getGuestIdentifier().isBlank()) {
            return ea.getGuestIdentifier().trim();
        }
        return null;
    }
}
