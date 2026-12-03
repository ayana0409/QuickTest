package com.quicktest.modules.session.repository;

import com.quicktest.modules.session.dto.StudentAttemptSummaryDto;
import com.quicktest.modules.session.entity.AttemptStatus;
import com.quicktest.modules.session.entity.ExamAttempt;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

/**
 * Spring Data JPA repository for ExamAttempt entity.
 */
@Repository
public interface ExamAttemptRepository extends JpaRepository<ExamAttempt, UUID> {

    List<ExamAttempt> findByUserId(UUID userId);

    /**
     * Eagerly fetch all attempts for a student with their parent Exam and Creator,
     * sorted by startTime DESC to evaluate recent attempt history and active sessions.
     */
    @Query("SELECT ea FROM ExamAttempt ea " +
           "JOIN FETCH ea.exam e " +
           "LEFT JOIN FETCH e.createdBy " +
           "WHERE ea.user.id = :userId " +
           "ORDER BY ea.startTime DESC")
    List<ExamAttempt> findByUserIdWithExamAndCreator(@Param("userId") UUID userId);

    List<ExamAttempt> findByExamId(UUID examId);

    List<ExamAttempt> findByExamIdAndStatus(UUID examId, AttemptStatus status);

    @Query("SELECT ea FROM ExamAttempt ea JOIN FETCH ea.exam e LEFT JOIN FETCH ea.user u WHERE ea.exam.id = :examId AND ea.status = :status")
    List<ExamAttempt> findByExamIdAndStatusWithExamAndUser(@Param("examId") UUID examId, @Param("status") AttemptStatus status);

    List<ExamAttempt> findByStatusAndExpireAtBefore(AttemptStatus status, java.time.LocalDateTime dateTime);

    List<ExamAttempt> findByGuestIdentifierAndExamId(String guestIdentifier, UUID examId);

    long countByUserIdAndExamId(UUID userId, UUID examId);

    long countByGuestIdentifierAndExamId(String guestIdentifier, UUID examId);

    long countByGuestIdentifierIgnoreCaseAndExamId(String guestIdentifier, UUID examId);

    long countByExamId(UUID examId);

    long countByStatus(AttemptStatus status);

    long countByExamIdAndStatus(UUID examId, AttemptStatus status);

    /**
     * Batch count attempts grouped by exam ID to prevent N+1 queries.
     */
    @Query("SELECT ea.exam.id, COUNT(ea.id) FROM ExamAttempt ea WHERE ea.exam.id IN :examIds GROUP BY ea.exam.id")
    List<Object[]> countAttemptsByExamIds(@Param("examIds") List<UUID> examIds);

    Optional<ExamAttempt> findFirstByExamIdAndGuestIdentifierAndStatus(UUID examId, String guestIdentifier, AttemptStatus status);

    Optional<ExamAttempt> findFirstByExamIdAndGuestIdentifierIgnoreCaseAndStatus(UUID examId, String guestIdentifier, AttemptStatus status);

    Optional<ExamAttempt> findFirstByUserIdAndExamIdAndStatus(UUID userId, UUID examId, AttemptStatus status);

    /**
     * Eagerly fetch ExamAttempt along with Exam configuration to avoid lazy initialization issues.
     */
    @Query("SELECT ea FROM ExamAttempt ea JOIN FETCH ea.exam e LEFT JOIN FETCH ea.user u WHERE ea.id = :id")
    Optional<ExamAttempt> findByIdWithExam(@Param("id") UUID id);

    /**
     * Eagerly fetch ExamAttempt with Exam and CandidateAnswers.
     */
    @Query("SELECT DISTINCT ea FROM ExamAttempt ea JOIN FETCH ea.exam e LEFT JOIN FETCH ea.answers a WHERE ea.id = :id")
    Optional<ExamAttempt> findByIdWithExamAndAnswers(@Param("id") UUID id);

    /**
     * Eagerly fetch ExamAttempt with Exam and User for teacher grading access checks.
     */
    @Query("SELECT ea FROM ExamAttempt ea JOIN FETCH ea.exam e LEFT JOIN FETCH ea.user u WHERE ea.id = :id")
    Optional<ExamAttempt> findByIdWithExamAndUser(@Param("id") UUID id);

    /**
     * Eagerly fetch ExamAttempt with User to eliminate N+1 queries during monitoring list view.
     */
    @EntityGraph(attributePaths = {"user"})
    Page<ExamAttempt> findByExamId(UUID examId, Pageable pageable);

    /**
     * Eagerly fetch ExamAttempt with User for status-filtered monitoring list view.
     */
    @EntityGraph(attributePaths = {"user"})
    Page<ExamAttempt> findByExamIdAndStatus(UUID examId, AttemptStatus status, Pageable pageable);

    /**
     * Eagerly fetch ExamAttempt with User having violations greater than threshold.
     */
    @EntityGraph(attributePaths = {"user"})
    Page<ExamAttempt> findByExamIdAndViolationCountGreaterThan(UUID examId, Integer minViolations, Pageable pageable);

    /**
     * Search exam attempts by candidate keyword with violations filter.
     */
    @EntityGraph(attributePaths = {"user"})
    @Query("SELECT ea FROM ExamAttempt ea " +
           "LEFT JOIN ea.user u " +
           "WHERE ea.exam.id = :examId " +
           "AND ea.violationCount > :minViolations " +
           "AND (LOWER(ea.guestName) LIKE :pattern " +
           "     OR LOWER(ea.guestIdentifier) LIKE :pattern " +
           "     OR LOWER(u.fullName) LIKE :pattern " +
           "     OR LOWER(u.email) LIKE :pattern)")
    Page<ExamAttempt> searchAttemptsByExamIdAndViolations(
            @Param("examId") UUID examId,
            @Param("minViolations") Integer minViolations,
            @Param("pattern") String pattern,
            Pageable pageable);

    /**
     * Search exam attempts by candidate keyword without status filter.
     * Uses @EntityGraph to eagerly fetch user and prevent N+1 queries.
     */
    @EntityGraph(attributePaths = {"user"})
    @Query("SELECT ea FROM ExamAttempt ea " +
           "LEFT JOIN ea.user u " +
           "WHERE ea.exam.id = :examId " +
           "AND (LOWER(ea.guestName) LIKE :pattern " +
           "     OR LOWER(ea.guestIdentifier) LIKE :pattern " +
           "     OR LOWER(u.fullName) LIKE :pattern " +
           "     OR LOWER(u.email) LIKE :pattern)")
    Page<ExamAttempt> searchAttemptsByExamId(
            @Param("examId") UUID examId,
            @Param("pattern") String pattern,
            Pageable pageable);

    /**
     * Search exam attempts by candidate keyword and specific attempt status.
     * Uses @EntityGraph to eagerly fetch user and prevent N+1 queries.
     */
    @EntityGraph(attributePaths = {"user"})
    @Query("SELECT ea FROM ExamAttempt ea " +
           "LEFT JOIN ea.user u " +
           "WHERE ea.exam.id = :examId " +
           "AND ea.status = :status " +
           "AND (LOWER(ea.guestName) LIKE :pattern " +
           "     OR LOWER(ea.guestIdentifier) LIKE :pattern " +
           "     OR LOWER(u.fullName) LIKE :pattern " +
           "     OR LOWER(u.email) LIKE :pattern)")
    Page<ExamAttempt> searchAttemptsByExamIdAndStatus(
            @Param("examId") UUID examId,
            @Param("status") AttemptStatus status,
            @Param("pattern") String pattern,
            Pageable pageable);

    /**
     * Retrieve all candidate attempts for Excel export with optional status and search filters.
     * Eagerly fetches exam and user to prevent N+1 query overhead.
     */
    @Query("SELECT ea FROM ExamAttempt ea " +
           "JOIN FETCH ea.exam e " +
           "LEFT JOIN FETCH ea.user u " +
           "WHERE ea.exam.id = :examId " +
           "AND (:status IS NULL OR ea.status = :status) " +
           "AND (:pattern IS NULL OR (" +
           "     LOWER(ea.guestName) LIKE :pattern " +
           "     OR LOWER(ea.guestIdentifier) LIKE :pattern " +
           "     OR LOWER(u.fullName) LIKE :pattern " +
           "     OR LOWER(u.email) LIKE :pattern))")
    List<ExamAttempt> findAttemptsForExport(
            @Param("examId") UUID examId,
            @Param("status") AttemptStatus status,
            @Param("pattern") String pattern,
            Sort sort);

    /**
     * Compute all key statistics for an exam's attempts in a single database round-trip.
     * Uses PostgreSQL native query for robust duration calculation via EXTRACT(EPOCH FROM (submit_time - start_time)).
     * Returns one row with aggregated values; uses CASE expressions to segment counts by status.
     *
     * Result object array layout (index → meaning):
     *  [0]  totalAttempts          (Long)
     *  [1]  completedAttempts      (Long)
     *  [2]  pendingAttempts        (Long)
     *  [3]  inProgressAttempts     (Long)
     *  [4]  disqualifiedAttempts   (Long)
     *  [5]  avgScore               (Double)
     *  [6]  maxScore               (Double)
     *  [7]  minScore               (Double)
     *  [8]  gradedCount            (Long)
     *  [9]  totalViolations        (Long)
     *  [10] maxViolations          (Integer)
     *  [11] attemptsWithViolations (Long)
     *  [12] avgDurationSeconds     (Double)   — AVG of EPOCH diff for SUBMITTED
     *  [13] maxDurationSeconds     (Long)     — MAX of EPOCH diff for SUBMITTED
     *  [14] minDurationSeconds     (Long)     — MIN of EPOCH diff for SUBMITTED
     */
    @Query(value = """
            SELECT
              COUNT(id),
              COALESCE(SUM(CASE WHEN status = 'SUBMITTED' THEN 1 ELSE 0 END), 0),
              COALESCE(SUM(CASE WHEN status = 'AWAITING_MANUAL_GRADING' THEN 1 ELSE 0 END), 0),
              COALESCE(SUM(CASE WHEN status = 'IN_PROGRESS' THEN 1 ELSE 0 END), 0),
              COALESCE(SUM(CASE WHEN status = 'DISQUALIFIED' THEN 1 ELSE 0 END), 0),
              AVG(CASE WHEN status = 'SUBMITTED' AND total_score IS NOT NULL THEN total_score ELSE NULL END),
              MAX(CASE WHEN status = 'SUBMITTED' AND total_score IS NOT NULL THEN total_score ELSE NULL END),
              MIN(CASE WHEN status = 'SUBMITTED' AND total_score IS NOT NULL THEN total_score ELSE NULL END),
              COALESCE(SUM(CASE WHEN status = 'SUBMITTED' AND total_score IS NOT NULL THEN 1 ELSE 0 END), 0),
              COALESCE(SUM(violation_count), 0),
              MAX(violation_count),
              COALESCE(SUM(CASE WHEN violation_count > 0 THEN 1 ELSE 0 END), 0),
              AVG(CASE WHEN status = 'SUBMITTED' AND submit_time IS NOT NULL AND start_time IS NOT NULL
                       THEN EXTRACT(EPOCH FROM (submit_time - start_time)) ELSE NULL END),
              MAX(CASE WHEN status = 'SUBMITTED' AND submit_time IS NOT NULL AND start_time IS NOT NULL
                       THEN EXTRACT(EPOCH FROM (submit_time - start_time)) ELSE NULL END),
              MIN(CASE WHEN status = 'SUBMITTED' AND submit_time IS NOT NULL AND start_time IS NOT NULL
                       THEN EXTRACT(EPOCH FROM (submit_time - start_time)) ELSE NULL END)
            FROM exam_attempts
            WHERE exam_id = :examId
            """, nativeQuery = true)
    Object[] computeAttemptStats(@Param("examId") UUID examId);

    /**
     * Retrieve paginated attempt summaries for a student, joining with Exam to retrieve title
     * and counting total recorded proctoring violations without causing N+1 queries.
     */
    @Query(value = """
            SELECT new com.quicktest.modules.session.dto.StudentAttemptSummaryDto(
                ea.id,
                e.id,
                e.title,
                ea.startTime,
                ea.submitTime,
                ea.status,
                ea.totalScore,
                COUNT(vl.id),
                e.showResultsToStudents
            )
            FROM ExamAttempt ea
            JOIN ea.exam e
            LEFT JOIN com.quicktest.modules.proctoring.entity.ViolationLog vl ON vl.examAttempt = ea
            WHERE ea.user.id = :userId
            GROUP BY ea.id, e.id, e.title, ea.startTime, ea.submitTime, ea.status, ea.totalScore, e.showResultsToStudents
            ORDER BY ea.startTime DESC
            """,
            countQuery = """
            SELECT COUNT(ea.id)
            FROM ExamAttempt ea
            WHERE ea.user.id = :userId
            """)
    Page<StudentAttemptSummaryDto> findStudentAttemptSummaries(
            @Param("userId") UUID userId,
            Pageable pageable);

    /**
     * Compute global attempt counters and average submitted score in a single table scan.
     * Columns: [0]=total, [1]=inProgress, [2]=submitted, [3]=awaitingGrading, [4]=disqualified, [5]=avgScore.
     */
    @Query(value = """
            SELECT COUNT(*),
                   COALESCE(SUM(CASE WHEN a.status = 'IN_PROGRESS' THEN 1 ELSE 0 END), 0),
                   COALESCE(SUM(CASE WHEN a.status = 'SUBMITTED' THEN 1 ELSE 0 END), 0),
                   COALESCE(SUM(CASE WHEN a.status = 'AWAITING_MANUAL_GRADING' THEN 1 ELSE 0 END), 0),
                   COALESCE(SUM(CASE WHEN a.status = 'DISQUALIFIED' THEN 1 ELSE 0 END), 0),
                   COALESCE(AVG(CASE WHEN a.status = 'SUBMITTED' AND a.total_score IS NOT NULL THEN a.total_score END), 0.0)
            FROM exam_attempts a
            """, nativeQuery = true)
    Object[] computeGlobalAttemptMetrics();

    /**
     * Group daily exam attempt counts and completed submissions starting from the given timestamp.
     * Columns: [0]=activityDate (DATE), [1]=attemptsCount, [2]=submittedCount.
     */
    @Query(value = """
            SELECT CAST(a.start_time AS DATE) AS activity_date,
                   COUNT(*),
                   COALESCE(SUM(CASE WHEN a.status = 'SUBMITTED' THEN 1 ELSE 0 END), 0)
            FROM exam_attempts a
            WHERE a.start_time >= :since
            GROUP BY CAST(a.start_time AS DATE)
            ORDER BY activity_date ASC
            """, nativeQuery = true)
    List<Object[]> countDailyAttemptsSince(@Param("since") java.time.LocalDateTime since);

    /**
     * Compute attempt counters, average submitted score, and recorded violation totals
     * across all non-cloning exams owned by a specific teacher in a single scan.
     * Columns: [0]=totalAttempts, [1]=inProgress, [2]=submitted, [3]=awaitingGrading,
     *          [4]=disqualified, [5]=avgScore, [6]=totalViolations.
     */
    @Query(value = """
            SELECT COUNT(a.id),
                   COALESCE(SUM(CASE WHEN a.status = 'IN_PROGRESS' THEN 1 ELSE 0 END), 0),
                   COALESCE(SUM(CASE WHEN a.status = 'SUBMITTED' THEN 1 ELSE 0 END), 0),
                   COALESCE(SUM(CASE WHEN a.status = 'AWAITING_MANUAL_GRADING' THEN 1 ELSE 0 END), 0),
                   COALESCE(SUM(CASE WHEN a.status = 'DISQUALIFIED' THEN 1 ELSE 0 END), 0),
                   COALESCE(AVG(CASE WHEN a.status = 'SUBMITTED' AND a.total_score IS NOT NULL THEN a.total_score END), 0.0),
                   COALESCE(SUM(COALESCE(a.violation_count, 0)), 0)
            FROM exam_attempts a
            JOIN exams e ON e.id = a.exam_id
            WHERE e.created_by = :teacherId
              AND e.status <> 'CLONING'
            """, nativeQuery = true)
    Object[] computeTeacherAttemptMetrics(@Param("teacherId") UUID teacherId);

    /**
     * Group daily attempt counts and completed submissions starting from the given timestamp
     * across all non-cloning exams owned by a specific teacher.
     * Columns: [0]=activityDate (DATE), [1]=attemptsCount, [2]=submittedCount.
     */
    @Query(value = """
            SELECT CAST(a.start_time AS DATE) AS activity_date,
                   COUNT(a.id),
                   COALESCE(SUM(CASE WHEN a.status = 'SUBMITTED' THEN 1 ELSE 0 END), 0)
            FROM exam_attempts a
            JOIN exams e ON e.id = a.exam_id
            WHERE e.created_by = :teacherId
              AND e.status <> 'CLONING'
              AND a.start_time >= :since
            GROUP BY CAST(a.start_time AS DATE)
            ORDER BY activity_date ASC
            """, nativeQuery = true)
    List<Object[]> countTeacherDailyAttemptsSince(
            @Param("teacherId") UUID teacherId,
            @Param("since") java.time.LocalDateTime since);

    /**
     * Compute attempt counters, average submitted score, best submitted score,
     * and violation totals for a specific authenticated student in a single table scan.
     * Columns: [0]=totalAttempts, [1]=inProgress, [2]=submitted, [3]=awaitingGrading,
     *          [4]=disqualified, [5]=avgScore, [6]=bestScore,
     *          [7]=totalViolations, [8]=attemptsWithViolations.
     */
    @Query(value = """
            SELECT COUNT(a.id),
                   COALESCE(SUM(CASE WHEN a.status = 'IN_PROGRESS' THEN 1 ELSE 0 END), 0),
                   COALESCE(SUM(CASE WHEN a.status = 'SUBMITTED' THEN 1 ELSE 0 END), 0),
                   COALESCE(SUM(CASE WHEN a.status = 'AWAITING_MANUAL_GRADING' THEN 1 ELSE 0 END), 0),
                   COALESCE(SUM(CASE WHEN a.status = 'DISQUALIFIED' THEN 1 ELSE 0 END), 0),
                   AVG(CASE WHEN a.status = 'SUBMITTED' AND a.total_score IS NOT NULL AND COALESCE(e.show_results_to_students, true) = true THEN a.total_score END),
                   MAX(CASE WHEN a.status = 'SUBMITTED' AND a.total_score IS NOT NULL AND COALESCE(e.show_results_to_students, true) = true THEN a.total_score END),
                   COALESCE(SUM(COALESCE(a.violation_count, 0)), 0),
                   COALESCE(SUM(CASE WHEN COALESCE(a.violation_count, 0) > 0 THEN 1 ELSE 0 END), 0)
            FROM exam_attempts a
            JOIN exams e ON e.id = a.exam_id
            WHERE a.user_id = :userId
            """, nativeQuery = true)
    Object[] computeStudentAttemptMetrics(@Param("userId") UUID userId);

    /**
     * Group daily attempt counts and completed submissions for a specific student
     * starting from the given timestamp.
     * Columns: [0]=activityDate (DATE), [1]=attemptsCount, [2]=submittedCount.
     */
    @Query(value = """
            SELECT CAST(a.start_time AS DATE) AS activity_date,
                   COUNT(a.id),
                   COALESCE(SUM(CASE WHEN a.status = 'SUBMITTED' THEN 1 ELSE 0 END), 0)
            FROM exam_attempts a
            WHERE a.user_id = :userId
              AND a.start_time >= :since
            GROUP BY CAST(a.start_time AS DATE)
            ORDER BY activity_date ASC
            """, nativeQuery = true)
    List<Object[]> countStudentDailyAttemptsSince(
            @Param("userId") UUID userId,
            @Param("since") java.time.LocalDateTime since);
}
