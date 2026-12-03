package com.quicktest.modules.session.service;

import com.quicktest.core.common.PageResponse;
import com.quicktest.core.exception.AppException;
import com.quicktest.core.exception.ResourceNotFoundException;
import com.quicktest.modules.assessment.entity.AnswerOption;
import com.quicktest.modules.assessment.entity.Exam;
import com.quicktest.modules.assessment.entity.Question;
import com.quicktest.modules.proctoring.entity.ViolationLog;
import com.quicktest.modules.proctoring.repository.ViolationLogRepository;
import com.quicktest.modules.session.dto.StudentAttemptDetailResponse;
import com.quicktest.modules.session.dto.StudentAttemptSummaryDto;
import com.quicktest.modules.session.entity.CandidateAnswer;
import com.quicktest.modules.session.entity.ExamAttempt;
import com.quicktest.modules.session.repository.CandidateAnswerRepository;
import com.quicktest.modules.session.repository.ExamAttemptRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.quicktest.config.CacheConfig;
import com.quicktest.modules.admin.dto.RecentViolationResponse;
import com.quicktest.modules.assessment.entity.ExamStatus;
import com.quicktest.modules.assessment.repository.ExamRepository;
import com.quicktest.modules.assessment.repository.QuestionRepository;
import com.quicktest.modules.session.dto.StudentDashboardResponse;
import com.quicktest.modules.session.dto.StudentExamCardDto;
import com.quicktest.modules.session.entity.AttemptStatus;
import org.springframework.cache.annotation.CachePut;
import org.springframework.cache.annotation.Cacheable;

import java.time.Duration;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.*;
import java.util.stream.Collectors;

import static com.quicktest.core.util.NativeQueryResultUtils.*;

/**
 * Service implementation managing student attempt history queries and detailed
 * reviews.
 */
@Slf4j
@Service
@RequiredArgsConstructor
public class StudentAttemptServiceImpl implements StudentAttemptService {

        private static final int DASHBOARD_SERIES_DAYS = 7;
        private static final int RECENT_VIOLATION_LIMIT = 5;
        private static final DateTimeFormatter DASHBOARD_DAY_LABEL = DateTimeFormatter.ofPattern("dd/MM");

        private final ExamAttemptRepository examAttemptRepository;
        private final CandidateAnswerRepository candidateAnswerRepository;
        private final ViolationLogRepository violationLogRepository;
        private final ExamRepository examRepository;
        private final QuestionRepository questionRepository;

        @Override
        @Transactional(readOnly = true)
        public PageResponse<StudentAttemptSummaryDto> getStudentAttempts(UUID userId, Pageable pageable) {
                log.info("Fetching attempt history for student: {}, page: {}, size: {}",
                                userId, pageable.getPageNumber(), pageable.getPageSize());

                Page<StudentAttemptSummaryDto> pageResult = examAttemptRepository.findStudentAttemptSummaries(
                                userId,
                                PageRequest.of(pageable.getPageNumber(), pageable.getPageSize()));

                List<StudentAttemptSummaryDto> summaries = pageResult.getContent();
                if (!summaries.isEmpty()) {
                        List<UUID> examIds = summaries.stream()
                                        .map(StudentAttemptSummaryDto::getExamId)
                                        .filter(Objects::nonNull)
                                        .distinct()
                                        .collect(Collectors.toList());

                        if (!examIds.isEmpty()) {
                                List<Object[]> pointRows = questionRepository.countQuestionsAndPointsByExamIds(examIds);
                                Map<UUID, Double> maxScoreByExamId = new HashMap<>();
                                if (pointRows != null) {
                                        for (Object[] row : pointRows) {
                                                if (row != null && row.length >= 3 && row[0] instanceof UUID
                                                                && row[2] instanceof Number) {
                                                        double totalPoints = ((Number) row[2]).doubleValue();
                                                        if (totalPoints > 0) {
                                                                double rounded = Math.round(totalPoints * 100.0) / 100.0;
                                                                maxScoreByExamId.put((UUID) row[0], rounded);
                                                        }
                                                }
                                        }
                                }

                                for (StudentAttemptSummaryDto summary : summaries) {
                                        if (Boolean.FALSE.equals(summary.getShowResultsToStudents())) {
                                                summary.setAwardedScore(null);
                                                summary.setMaxScore(null);
                                        } else if (summary.getExamId() != null
                                                        && maxScoreByExamId.containsKey(summary.getExamId())) {
                                                summary.setMaxScore(maxScoreByExamId.get(summary.getExamId()));
                                        }
                                }
                        }
                }

                return PageResponse.from(pageResult);
        }

        @Override
        @Transactional(readOnly = true)
        public StudentAttemptDetailResponse getStudentAttemptDetail(UUID attemptId, UUID userId) {
                log.info("Fetching attempt detail for student: {}, attemptId: {}", userId, attemptId);

                ExamAttempt attempt = examAttemptRepository.findByIdWithExamAndUser(attemptId)
                                .orElseThrow(() -> new ResourceNotFoundException("ExamAttempt", "id", attemptId));

                // Ensure student can only view their own attempt
                if (attempt.getUser() == null || !attempt.getUser().getId().equals(userId)) {
                        throw new AppException("Access denied: You can only view your own exam attempts",
                                        HttpStatus.FORBIDDEN);
                }

                // Fetch candidate answers
                List<CandidateAnswer> candidateAnswers = candidateAnswerRepository
                                .findByExamAttemptIdWithQuestion(attemptId);

                // Fetch violation logs
                List<ViolationLog> violationLogs = violationLogRepository
                                .findByExamAttemptIdOrderByTimestampAsc(attemptId);

                List<StudentAttemptDetailResponse.ViolationItemDto> violationDtos = violationLogs.stream()
                                .map(vl -> StudentAttemptDetailResponse.ViolationItemDto.builder()
                                                .id(vl.getId())
                                                .violationType(vl.getViolationType())
                                                .description(vl.getDescription())
                                                .evidenceUrl(vl.getEvidenceUrl())
                                                .timestamp(vl.getTimestamp())
                                                .build())
                                .collect(Collectors.toList());

                Exam exam = attempt.getExam();
                boolean showResults = exam == null || exam.getShowResultsToStudents() == null
                                || exam.getShowResultsToStudents();

                // Calculate duration in seconds
                Long durationSeconds = null;
                if (attempt.getStartTime() != null && attempt.getSubmitTime() != null) {
                        durationSeconds = Duration.between(attempt.getStartTime(), attempt.getSubmitTime())
                                        .getSeconds();
                }

                // Build question details
                double maxTotalScore = 0.0;
                List<StudentAttemptDetailResponse.QuestionDetailDto> questionDtos = new ArrayList<>();

                for (CandidateAnswer ca : candidateAnswers) {
                        Question q = ca.getQuestion();
                        double points = q.getPoints() != null ? q.getPoints() : 1.0;
                        maxTotalScore += points;

                        Set<UUID> selectedIds = ca.getSelectedOptions() != null
                                        ? ca.getSelectedOptions().stream().map(AnswerOption::getId)
                                                        .collect(Collectors.toSet())
                                        : Collections.emptySet();

                        List<StudentAttemptDetailResponse.OptionDto> optionDtos = new ArrayList<>();
                        if (q.getOptions() != null) {
                                optionDtos = q.getOptions().stream()
                                                .sorted(Comparator.comparing(AnswerOption::getOrderIndex))
                                                .map(opt -> StudentAttemptDetailResponse.OptionDto.builder()
                                                                .id(opt.getId())
                                                                .content(opt.getContent())
                                                                .imageUrl(opt.getImageUrl())
                                                                .orderIndex(opt.getOrderIndex())
                                                                .isCorrect(showResults ? opt.getIsCorrect() : null)
                                                                .isSelected(selectedIds.contains(opt.getId()))
                                                                .build())
                                                .collect(Collectors.toList());
                        }

                        questionDtos.add(StudentAttemptDetailResponse.QuestionDetailDto.builder()
                                        .questionId(q.getId())
                                        .orderIndex(q.getOrderIndex())
                                        .content(q.getContent())
                                        .imageUrl(q.getImageUrl())
                                        .questionType(q.getQuestionType())
                                        .points(showResults ? points : null)
                                        .awardedScore(showResults ? ca.getAwardedScore() : null)
                                        .gradingStatus(showResults ? ca.getGradingStatus() : null)
                                        .textAnswer(ca.getTextAnswer())
                                        .sampleAnswer(showResults ? q.getSampleAnswer() : null)
                                        .teacherFeedback(showResults ? ca.getTeacherFeedback() : null)
                                        .selectedOptionIds(new ArrayList<>(selectedIds))
                                        .options(optionDtos)
                                        .build());
                }

                return StudentAttemptDetailResponse.builder()
                                .attemptId(attempt.getId())
                                .examId(exam != null ? exam.getId() : null)
                                .examTitle(exam != null ? exam.getTitle() : null)
                                .accessCode(exam != null ? exam.getAccessCode() : null)
                                .status(attempt.getStatus())
                                .awardedScore(showResults ? attempt.getTotalScore() : null)
                                .maxScore(showResults ? (maxTotalScore > 0 ? maxTotalScore : 10.0) : null)
                                .startTime(attempt.getStartTime())
                                .submitTime(attempt.getSubmitTime())
                                .durationSeconds(durationSeconds)
                                .violationCount(attempt.getViolationCount() != null ? attempt.getViolationCount()
                                                : violationDtos.size())
                                .violations(violationDtos)
                                .questions(questionDtos)
                                .showResultsToStudents(showResults)
                                .build();
        }

        @Override
        @Transactional(readOnly = true)
        @Cacheable(value = CacheConfig.CACHE_STUDENT_DASHBOARD, key = "#userId")
        public StudentDashboardResponse getStudentDashboard(UUID userId) {
                log.info("Fetching student dashboard for user: {}", userId);
                return computeStudentDashboard(userId);
        }

        @Override
        @Transactional(readOnly = true)
        @CachePut(value = CacheConfig.CACHE_STUDENT_DASHBOARD, key = "#userId")
        public StudentDashboardResponse refreshStudentDashboard(UUID userId) {
                log.info("Refreshing student dashboard cache for user: {}", userId);
                return computeStudentDashboard(userId);
        }

        private StudentDashboardResponse computeStudentDashboard(UUID userId) {
                LocalDate today = LocalDate.now();
                LocalDate startDate = today.minusDays(DASHBOARD_SERIES_DAYS - 1L);
                LocalDateTime sinceStartOfWindow = startDate.atStartOfDay();
                LocalDateTime now = LocalDateTime.now();

                // 0. Fetch aggregate attempt metrics and 7-day daily activity in single-pass DB queries
                Object[] metricsRow = unwrapSingleRow(examAttemptRepository.computeStudentAttemptMetrics(userId));
                List<StudentDashboardResponse.DailyActivityPoint> dailyActivities = buildDailyActivitySeries(
                                userId, startDate, sinceStartOfWindow);

                // 1. Fetch all candidate attempts with parent exam and creator (ordered by
                // startTime DESC)
                List<ExamAttempt> userAttempts = examAttemptRepository.findByUserIdWithExamAndCreator(userId);

                // Group attempts by Exam ID preserving insertion order (most recently attempted
                // exam first)
                Map<UUID, List<ExamAttempt>> attemptsByExam = new LinkedHashMap<>();
                Map<UUID, Exam> examMap = new HashMap<>();

                for (ExamAttempt attempt : userAttempts) {
                        Exam exam = attempt.getExam();
                        if (exam != null) {
                                attemptsByExam.computeIfAbsent(exam.getId(), k -> new ArrayList<>()).add(attempt);
                                examMap.putIfAbsent(exam.getId(), exam);
                        }
                }

                // 2. Fetch question counts for all attempted exams in a single batch query
                List<UUID> attemptedExamIds = new ArrayList<>(examMap.keySet());
                Map<UUID, Long> questionCounts = new HashMap<>();
                if (!attemptedExamIds.isEmpty()) {
                        List<Object[]> countRows = questionRepository.countQuestionsByExamIds(attemptedExamIds);
                        for (Object[] row : countRows) {
                                if (row != null && row.length >= 2 && row[0] instanceof UUID
                                                && row[1] instanceof Number) {
                                        questionCounts.put((UUID) row[0], ((Number) row[1]).longValue());
                                }
                        }
                }

                // 3. Build card DTOs for exams the student has attempted
                List<StudentExamCardDto> myExams = new ArrayList<>();
                int activeSessionsCount = 0;

                for (Map.Entry<UUID, List<ExamAttempt>> entry : attemptsByExam.entrySet()) {
                        UUID examId = entry.getKey();
                        Exam exam = examMap.get(examId);
                        List<ExamAttempt> examAttempts = entry.getValue();

                        int maxAttempts = exam.getMaxAttempts() != null ? exam.getMaxAttempts() : 1;
                        int attemptsUsed = examAttempts.size();
                        int remainingAttempts = Math.max(0, maxAttempts - attemptsUsed);

                        // Determine exam time window status
                        boolean isPublished = exam.getStatus() == ExamStatus.PUBLISHED;
                        boolean isEnded = exam.getEndTime() != null && now.isAfter(exam.getEndTime());
                        boolean isStarted = exam.getStartTime() == null || !now.isBefore(exam.getStartTime());

                        String timeStatus;
                        boolean isOpen;
                        if (!isPublished || isEnded) {
                                timeStatus = "CLOSED";
                                isOpen = false;
                        } else if (!isStarted) {
                                timeStatus = "UPCOMING";
                                isOpen = false;
                        } else {
                                timeStatus = "OPEN";
                                isOpen = true;
                        }

                        // Check if candidate currently has an active session (IN_PROGRESS and not
                        // expired)
                        ExamAttempt activeAttempt = null;
                        for (ExamAttempt ea : examAttempts) {
                                if (ea.getStatus() == AttemptStatus.IN_PROGRESS) {
                                        if (ea.getExpireAt() == null || ea.getExpireAt().isAfter(now)) {
                                                activeAttempt = ea;
                                                break;
                                        }
                                }
                        }

                        boolean hasActive = activeAttempt != null;
                        if (hasActive) {
                                activeSessionsCount++;
                        }

                        Long activeRemainingSeconds = null;
                        if (hasActive && activeAttempt.getExpireAt() != null) {
                                activeRemainingSeconds = Math.max(0,
                                                Duration.between(now, activeAttempt.getExpireAt()).getSeconds());
                        }

                        // Historical performance and scores across attempts (respecting showResultsToStudents)
                        boolean showResults = !Boolean.FALSE.equals(exam.getShowResultsToStudents());
                        ExamAttempt latestAttempt = examAttempts.get(0); // Recent first
                        Double highestScore = null;
                        if (showResults) {
                                for (ExamAttempt ea : examAttempts) {
                                        if (ea.getTotalScore() != null) {
                                                if (highestScore == null || ea.getTotalScore() > highestScore) {
                                                        highestScore = ea.getTotalScore();
                                                }
                                        }
                                }
                        }

                        String teacherName = exam.getCreatedBy() != null ? exam.getCreatedBy().getFullName() : null;
                        int qCount = questionCounts.getOrDefault(examId, 0L).intValue();

                        myExams.add(StudentExamCardDto.builder()
                                        .examId(exam.getId())
                                        .title(exam.getTitle())
                                        .accessCode(exam.getAccessCode())
                                        .description(exam.getDescription())
                                        .durationMinutes(exam.getDurationMinutes())
                                        .questionCount(qCount)
                                        .teacherName(teacherName)
                                        .examRawStatus(exam.getStatus())
                                        .examTimeStatus(timeStatus)
                                        .isOpen(isOpen)
                                        .isPrivate(exam.getIsPrivate() != null ? exam.getIsPrivate() : true)
                                        .startTime(exam.getStartTime())
                                        .endTime(exam.getEndTime())
                                        .maxAttempts(maxAttempts)
                                        .attemptsUsed(attemptsUsed)
                                        .remainingAttempts(remainingAttempts)
                                        .canTakeExam((isOpen && remainingAttempts > 0) || hasActive)
                                        .hasActiveSession(hasActive)
                                        .activeAttemptId(hasActive ? activeAttempt.getId() : null)
                                        .activeAttemptStartTime(hasActive ? activeAttempt.getStartTime() : null)
                                        .activeAttemptExpireAt(hasActive ? activeAttempt.getExpireAt() : null)
                                        .activeAttemptRemainingSeconds(activeRemainingSeconds)
                                        .latestAttemptId(latestAttempt.getId())
                                        .latestAttemptStatus(latestAttempt.getStatus())
                                        .latestScore(showResults ? latestAttempt.getTotalScore() : null)
                                        .highestScore(showResults ? highestScore : null)
                                        .latestSubmittedAt(latestAttempt.getSubmitTime())
                                        .lastAttemptedAt(latestAttempt.getStartTime())
                                        .build());
                }

                // 4. Fetch up to 10 random published, non-private exams for candidate exploration
                List<Exam> randomExploreExams = examRepository.findRandomExploreExams();
                List<StudentExamCardDto> exploreExams = new ArrayList<>();
                List<UUID> exploreExamIds = randomExploreExams.stream()
                                .map(Exam::getId)
                                .collect(Collectors.toList());

                Map<UUID, Long> exploreQuestionCounts = new HashMap<>();
                if (!exploreExamIds.isEmpty()) {
                        List<Object[]> exploreCounts = questionRepository.countQuestionsByExamIds(exploreExamIds);
                        for (Object[] row : exploreCounts) {
                                if (row != null && row.length >= 2 && row[0] instanceof UUID
                                                && row[1] instanceof Number) {
                                        exploreQuestionCounts.put((UUID) row[0], ((Number) row[1]).longValue());
                                }
                        }
                }

                for (Exam exam : randomExploreExams) {
                        boolean isEnded = exam.getEndTime() != null && now.isAfter(exam.getEndTime());
                        boolean isStarted = exam.getStartTime() == null || !now.isBefore(exam.getStartTime());
                        String timeStatus = isEnded ? "CLOSED" : (!isStarted ? "UPCOMING" : "OPEN");
                        boolean isOpen = "OPEN".equals(timeStatus);

                        int maxAttempts = exam.getMaxAttempts() != null ? exam.getMaxAttempts() : 1;
                        String teacherName = exam.getCreatedBy() != null ? exam.getCreatedBy().getFullName() : null;
                        int qCount = exploreQuestionCounts.getOrDefault(exam.getId(), 0L).intValue();

                        List<ExamAttempt> existingAttempts = attemptsByExam.getOrDefault(exam.getId(), Collections.emptyList());
                        int attemptsUsed = existingAttempts.size();
                        int remainingAttempts = Math.max(0, maxAttempts - attemptsUsed);

                        ExamAttempt activeAttempt = existingAttempts.stream()
                                        .filter(ea -> ea.getStatus() == AttemptStatus.IN_PROGRESS
                                                        && (ea.getExpireAt() == null || ea.getExpireAt().isAfter(now)))
                                        .findFirst()
                                        .orElse(null);

                        boolean hasActive = activeAttempt != null;

                        exploreExams.add(StudentExamCardDto.builder()
                                        .examId(exam.getId())
                                        .title(exam.getTitle())
                                        .accessCode(exam.getAccessCode())
                                        .description(exam.getDescription())
                                        .durationMinutes(exam.getDurationMinutes())
                                        .questionCount(qCount)
                                        .teacherName(teacherName)
                                        .examRawStatus(exam.getStatus())
                                        .examTimeStatus(timeStatus)
                                        .isOpen(isOpen)
                                        .isPrivate(false)
                                        .startTime(exam.getStartTime())
                                        .endTime(exam.getEndTime())
                                        .maxAttempts(maxAttempts)
                                        .attemptsUsed(attemptsUsed)
                                        .remainingAttempts(remainingAttempts)
                                        .canTakeExam((isOpen && remainingAttempts > 0) || hasActive)
                                        .hasActiveSession(hasActive)
                                        .activeAttemptId(hasActive ? activeAttempt.getId() : null)
                                        .build());
                }

                // 5. Extract single-pass DB metrics, proctoring summaries, and assemble response
                int openExamsCount = (int) myExams.stream().filter(StudentExamCardDto::getIsOpen).count();
                int totalAttemptsCount = toInt(metricsRow, 0);
                int inProgressAttemptsCount = toInt(metricsRow, 1);
                int submittedAttemptsCount = toInt(metricsRow, 2);
                int awaitingGradingCount = toInt(metricsRow, 3);
                int disqualifiedAttemptsCount = toInt(metricsRow, 4);
                Double avgScore = (metricsRow.length > 5 && metricsRow[5] != null)
                                ? roundTwoDecimals(toDouble(metricsRow, 5))
                                : null;
                Double bestScore = (metricsRow.length > 6 && metricsRow[6] != null)
                                ? roundTwoDecimals(toDouble(metricsRow, 6))
                                : null;
                int totalViolations = toInt(metricsRow, 7);
                int attemptsWithViolations = toInt(metricsRow, 8);

                Map<String, Long> violationByTypes = buildViolationBreakdown(userId);
                List<RecentViolationResponse> recentViolations = fetchRecentViolations(userId);

                return StudentDashboardResponse.builder()
                                .totalExamsAttempted(myExams.size())
                                .openExamsCount(openExamsCount)
                                .activeSessionsCount(activeSessionsCount)
                                .completedAttemptsCount(submittedAttemptsCount)
                                .totalAttemptsCount(totalAttemptsCount)
                                .submittedAttemptsCount(submittedAttemptsCount)
                                .inProgressAttemptsCount(inProgressAttemptsCount)
                                .awaitingGradingCount(awaitingGradingCount)
                                .disqualifiedAttemptsCount(disqualifiedAttemptsCount)
                                .averageScore(avgScore)
                                .bestScore(bestScore)
                                .totalViolations(totalViolations)
                                .attemptsWithViolations(attemptsWithViolations)
                                .violationByTypes(violationByTypes)
                                .recentViolations(recentViolations)
                                .dailyActivities(dailyActivities)
                                .myExams(myExams)
                                .exploreExams(exploreExams)
                                .build();
        }

        private Map<String, Long> buildViolationBreakdown(UUID userId) {
                Map<String, Long> breakdown = new HashMap<>();
                List<Object[]> rows = violationLogRepository.countStudentViolationsGroupedByType(userId);
                if (rows != null) {
                        for (Object[] row : rows) {
                                if (row != null && row.length >= 2 && row[0] != null) {
                                        breakdown.put(row[0].toString(), toLong(row, 1));
                                }
                        }
                }
                return breakdown;
        }

        private List<RecentViolationResponse> fetchRecentViolations(UUID userId) {
                List<ViolationLog> recentLogs = violationLogRepository.findRecentViolationsByStudentId(
                                userId, PageRequest.of(0, RECENT_VIOLATION_LIMIT));
                if (recentLogs == null || recentLogs.isEmpty()) {
                        return new ArrayList<>();
                }
                return recentLogs.stream()
                                .map(RecentViolationResponse::fromEntity)
                                .collect(Collectors.toCollection(ArrayList::new));
        }

        private List<StudentDashboardResponse.DailyActivityPoint> buildDailyActivitySeries(
                        UUID userId, LocalDate startDate, LocalDateTime sinceStartOfWindow) {
                Map<LocalDate, int[]> dailyMap = new HashMap<>();
                List<Object[]> rows = examAttemptRepository.countStudentDailyAttemptsSince(userId, sinceStartOfWindow);
                if (rows != null) {
                        for (Object[] row : rows) {
                                if (row == null || row.length < 3) {
                                        continue;
                                }
                                LocalDate date = toLocalDate(row[0]);
                                if (date != null) {
                                        dailyMap.put(date, new int[]{toInt(row, 1), toInt(row, 2)});
                                }
                        }
                }

                Map<LocalDate, Integer> dailyViolationsMap = new HashMap<>();
                List<Object[]> violationRows = violationLogRepository.countStudentDailyViolationsSince(
                                userId, sinceStartOfWindow);
                if (violationRows != null) {
                        for (Object[] row : violationRows) {
                                if (row == null || row.length < 2) {
                                        continue;
                                }
                                LocalDate date = toLocalDate(row[0]);
                                if (date != null) {
                                        dailyViolationsMap.put(date, toInt(row, 1));
                                }
                        }
                }

                List<StudentDashboardResponse.DailyActivityPoint> series = new ArrayList<>(DASHBOARD_SERIES_DAYS);
                for (int i = 0; i < DASHBOARD_SERIES_DAYS; i++) {
                        LocalDate day = startDate.plusDays(i);
                        int[] counts = dailyMap.getOrDefault(day, new int[]{0, 0});
                        int dayViolations = dailyViolationsMap.getOrDefault(day, 0);
                        series.add(StudentDashboardResponse.DailyActivityPoint.builder()
                                        .date(day.toString())
                                        .label(day.format(DASHBOARD_DAY_LABEL))
                                        .attemptsCount(counts[0])
                                        .submittedCount(counts[1])
                                        .violationsCount(dayViolations)
                                        .build());
                }
                return series;
        }

        private double roundTwoDecimals(double value) {
                return Math.round(value * 100.0) / 100.0;
        }
}
