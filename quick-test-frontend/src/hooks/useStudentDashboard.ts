'use client';

import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import { useRouter } from 'next/navigation';
import toast from 'react-hot-toast';
import {
  type BreakdownSlice,
  type DashboardDailyActivityPoint,
  formatDashboardNumber,
  subscribeNoop,
} from '@/components/dashboard/DashboardPrimitives';
import { formatViolationType } from '@/lib/formatters/statusFormatter';
import { useAuthStore } from '@/stores/authStore';
import { studentService } from '@/services/student.service';
import { candidateSessionService } from '@/services/candidateSession.service';
import type { StudentDashboardResponse, StudentExamCardDto } from '@/types/exam';

export type StudentBreakdownMode = 'attempts' | 'exams' | 'violations';
export type ExamStatusFilter = 'ALL' | 'OPEN' | 'CLOSED' | 'ACTIVE_SESSION';

const VIOLATION_SLICE_COLORS = ['#e11d48', '#f59e0b', '#4f46e5', '#0284c7', '#64748b'];

interface RawBreakdownItem {
  key: string;
  label: string;
  value: number;
  color: string;
}

function normalizeBreakdownSlices(items: RawBreakdownItem[]): { total: number; slices: BreakdownSlice[] } {
  const total = items.reduce((sum, item) => sum + item.value, 0);
  if (total <= 0) {
    return {
      total: 0,
      slices: items.map((item) => ({ ...item, percent: 0 })),
    };
  }

  const exactParts = items.map((item) => {
    const exact = (item.value / total) * 100;
    const floorVal = Math.floor(exact);
    return {
      ...item,
      floorVal,
      remainder: exact - floorVal,
    };
  });

  const remainderPoints = 100 - exactParts.reduce((sum, part) => sum + part.floorVal, 0);
  const orderedIndices = exactParts
    .map((part, index) => ({ index, remainder: part.remainder, value: part.value }))
    .filter((entry) => entry.value > 0)
    .sort((a, b) => b.remainder - a.remainder);

  const percents = exactParts.map((part) => part.floorVal);
  for (let i = 0; i < remainderPoints && orderedIndices.length > 0; i++) {
    const target = orderedIndices[i % orderedIndices.length];
    percents[target.index] += 1;
  }

  return {
    total,
    slices: items.map((item, index) => ({
      ...item,
      percent: percents[index],
    })),
  };
}

export function formatScoreValue(score?: number | null): string {
  if (score == null || Number.isNaN(score)) {
    return '—';
  }
  return Number.isInteger(score) ? String(score) : Number(score.toFixed(2)).toString();
}

export function formatRemainingDuration(seconds?: number | null): string | null {
  if (seconds == null || seconds <= 0) {
    return null;
  }
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  if (mins >= 60) {
    const hours = Math.floor(mins / 60);
    const remMins = mins % 60;
    return `Còn ${hours} giờ ${remMins} phút`;
  }
  if (mins > 0) {
    return `Còn ${mins} phút ${secs} giây`;
  }
  return `Còn ${secs} giây`;
}

/**
 * Custom hook managing Student Dashboard data loading, access code entry,
 * analytics breakdown calculations, and exam list filtering.
 */
export function useStudentDashboard() {
  const router = useRouter();
  const { user, isAuthenticated, isInitialized, isLoggedIn } = useAuthStore();

  const hasMounted = useSyncExternalStore(subscribeNoop, () => true, () => false);

  const [dashboardData, setDashboardData] = useState<StudentDashboardResponse | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [lastUpdatedAt, setLastUpdatedAt] = useState<Date | null>(null);

  const [accessCode, setAccessCode] = useState('');
  const [isSubmittingCode, setIsSubmittingCode] = useState(false);
  const [startingExamCode, setStartingExamCode] = useState<string | null>(null);

  const [breakdownMode, setBreakdownMode] = useState<StudentBreakdownMode>('attempts');
  const [activeTab, setActiveTab] = useState<'MY_EXAMS' | 'EXPLORE'>('MY_EXAMS');
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<ExamStatusFilter>('ALL');

  useEffect(() => {
    if (!isInitialized) {
      return;
    }

    if (!isAuthenticated && !isLoggedIn) {
      router.replace('/login');
      return;
    }

    let isActive = true;

    async function loadInitialDashboard() {
      try {
        const data = await studentService.getStudentDashboard(false);
        if (!isActive) return;
        setDashboardData(data);
        setErrorMessage(null);
        setLastUpdatedAt(new Date());
      } catch {
        if (!isActive) return;
        setErrorMessage('Chưa thể tải bảng tổng hợp học tập lúc này. Bạn hãy thử lại sau ít phút nhé.');
      } finally {
        if (isActive) {
          setIsLoading(false);
        }
      }
    }

    void loadInitialDashboard();

    return () => {
      isActive = false;
    };
  }, [isInitialized, isAuthenticated, isLoggedIn, router]);

  const handleRefresh = useCallback(async () => {
    setIsRefreshing(true);
    try {
      const freshData = await studentService.getStudentDashboard(true);
      setDashboardData(freshData);
      setErrorMessage(null);
      setLastUpdatedAt(new Date());
    } catch {
      setErrorMessage('Chưa thể làm mới số liệu lúc này. Thông tin bên dưới giữ nguyên ở lần tải trước.');
    } finally {
      setIsRefreshing(false);
    }
  }, []);

  const handleJoinByCode = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanCode = accessCode.trim().toUpperCase();

    if (!cleanCode) {
      toast.error('Vui lòng nhập mã tham gia để vào làm bài');
      return;
    }

    setIsSubmittingCode(true);
    try {
      const paper = await candidateSessionService.startExam({ accessCode: cleanCode });
      if (paper && paper.attemptId) {
        router.push(`/exam/${paper.attemptId}`);
      } else {
        router.push(`/exam/${cleanCode.toLowerCase()}`);
      }
    } catch {
      // Axios interceptor handles API error notifications
    } finally {
      setIsSubmittingCode(false);
    }
  };

  const handleStartExam = async (card: StudentExamCardDto) => {
    if (card.hasActiveSession && card.activeAttemptId) {
      router.push(`/exam/${card.activeAttemptId}`);
      return;
    }

    setStartingExamCode(card.accessCode);
    try {
      const paper = await candidateSessionService.startExam({ accessCode: card.accessCode });
      if (paper && paper.attemptId) {
        router.push(`/exam/${paper.attemptId}`);
      } else {
        router.push(`/exam/${card.accessCode.toLowerCase()}`);
      }
    } catch {
      // Axios interceptor handles API error notifications
    } finally {
      setStartingExamCode(null);
    }
  };

  const activeSpotlightExam = useMemo(() => {
    return dashboardData?.myExams?.find((exam) => exam.hasActiveSession && exam.activeAttemptId);
  }, [dashboardData]);

  const totalAttempts = dashboardData?.totalAttemptsCount ?? dashboardData?.completedAttemptsCount ?? 0;
  const submittedAttempts = dashboardData?.submittedAttemptsCount ?? dashboardData?.completedAttemptsCount ?? 0;
  const inProgressAttempts = dashboardData?.inProgressAttemptsCount ?? dashboardData?.activeSessionsCount ?? 0;
  const awaitingGrading = dashboardData?.awaitingGradingCount ?? 0;
  const disqualifiedAttempts = dashboardData?.disqualifiedAttemptsCount ?? 0;
  const totalViolations = dashboardData?.totalViolations ?? 0;
  const attemptsWithViolations = dashboardData?.attemptsWithViolations ?? 0;
  const recentViolations = dashboardData?.recentViolations ?? [];

  const activitySeries: DashboardDailyActivityPoint[] = useMemo(() => {
    return (dashboardData?.dailyActivities ?? []).map((point) => ({
      date: point.date,
      label: point.label,
      attemptsCount: point.attemptsCount,
      submittedCount: point.submittedCount,
      violationsCount: point.violationsCount ?? 0,
    }));
  }, [dashboardData?.dailyActivities]);

  const breakdownData = useMemo(() => {
    if (!dashboardData) {
      return {
        total: 0,
        centerLabel: 'Lượt làm bài',
        insight: 'Chưa ghi nhận lượt làm bài nào.',
        emptyMessage: 'Bạn chưa có dữ liệu làm bài nào.',
        slices: [] as BreakdownSlice[],
      };
    }

    if (breakdownMode === 'attempts') {
      const { total, slices } = normalizeBreakdownSlices([
        { key: 'submitted', label: 'Đã hoàn thành', value: submittedAttempts, color: '#10b981' },
        { key: 'inProgress', label: 'Đang làm dở', value: inProgressAttempts, color: '#f59e0b' },
        { key: 'awaiting', label: 'Chờ chấm điểm', value: awaitingGrading, color: '#8b5cf6' },
        { key: 'disqualified', label: 'Bị đình chỉ', value: disqualifiedAttempts, color: '#e11d48' },
      ]);
      const completionRate = total > 0 ? Math.round((submittedAttempts / total) * 100) : 0;
      return {
        total,
        centerLabel: 'Tổng lượt làm',
        insight:
          total > 0
            ? `${completionRate}% lượt làm bài của bạn đã hoàn tất nộp bài.`
            : 'Bạn chưa có lượt làm bài nào.',
        emptyMessage: 'Hãy nhập mã tham gia hoặc chọn bộ câu hỏi mở để bắt đầu lượt làm bài đầu tiên.',
        slices,
      };
    }

    if (breakdownMode === 'violations') {
      const sortedEntries = Object.entries(dashboardData.violationByTypes ?? {})
        .filter(([, count]) => count > 0)
        .sort(([, a], [, b]) => b - a);

      const rawViolationItems: RawBreakdownItem[] = [];
      if (sortedEntries.length <= 5) {
        sortedEntries.forEach(([type, count], index) => {
          rawViolationItems.push({
            key: type,
            label: formatViolationType(type).shortLabel,
            value: count,
            color: VIOLATION_SLICE_COLORS[index % VIOLATION_SLICE_COLORS.length],
          });
        });
      } else {
        sortedEntries.slice(0, 4).forEach(([type, count], index) => {
          rawViolationItems.push({
            key: type,
            label: formatViolationType(type).shortLabel,
            value: count,
            color: VIOLATION_SLICE_COLORS[index],
          });
        });
        const otherTotal = sortedEntries.slice(4).reduce((sum, [, count]) => sum + count, 0);
        rawViolationItems.push({
          key: 'other',
          label: 'Lưu ý khác',
          value: otherTotal,
          color: VIOLATION_SLICE_COLORS[4],
        });
      }

      const { total, slices } = normalizeBreakdownSlices(rawViolationItems);
      const topSlice = slices[0];
      return {
        total,
        centerLabel: 'Tổng lưu ý',
        insight:
          total > 0 && topSlice
            ? `Phổ biến nhất là ${topSlice.label.toLowerCase()} (${topSlice.percent}%).`
            : 'Bạn chưa ghi nhận lưu ý gián đoạn nào khi làm bài.',
        emptyMessage: 'Tuyệt vời! Bạn chưa có lưu ý gián đoạn nào.',
        slices,
      };
    }

    const totalExams = dashboardData.totalExamsAttempted ?? 0;
    const openCount = dashboardData.openExamsCount ?? 0;
    const closedCount = Math.max(0, totalExams - openCount);
    const { total, slices } = normalizeBreakdownSlices([
      { key: 'open', label: 'Đang mở', value: openCount, color: '#4f46e5' },
      { key: 'closed', label: 'Đã đóng', value: closedCount, color: '#94a3b8' },
    ]);
    return {
      total,
      centerLabel: 'Bộ đã tham gia',
      insight:
        total > 0
          ? `${formatDashboardNumber(openCount)} bộ câu hỏi vẫn đang mở để bạn làm tiếp hoặc xem lại.`
          : 'Bạn chưa tham gia bộ câu hỏi nào.',
      emptyMessage: 'Danh sách bộ câu hỏi bạn đã tham gia hiện đang trống.',
      slices,
    };
  }, [dashboardData, breakdownMode, submittedAttempts, inProgressAttempts, awaitingGrading, disqualifiedAttempts]);

  const currentList = useMemo(() => {
    if (!dashboardData) return [];
    const sourceList = activeTab === 'MY_EXAMS' ? (dashboardData.myExams || []) : (dashboardData.exploreExams || []);

    return sourceList.filter((card) => {
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const matchesTitle = card.title?.toLowerCase().includes(q);
        const matchesCode = card.accessCode?.toLowerCase().includes(q);
        const matchesTeacher = card.teacherName?.toLowerCase().includes(q);
        if (!matchesTitle && !matchesCode && !matchesTeacher) return false;
      }

      if (statusFilter === 'OPEN') return card.isOpen;
      if (statusFilter === 'CLOSED') return !card.isOpen;
      if (statusFilter === 'ACTIVE_SESSION') return card.hasActiveSession;
      return true;
    });
  }, [dashboardData, activeTab, searchQuery, statusFilter]);

  const studentName = user?.fullName || user?.username || 'bạn';

  const heroSubtitle = useMemo(() => {
    if (!dashboardData) {
      return 'Nhập mã tham gia để vào làm bài ngay hoặc theo dõi tiến độ học tập của bạn tại một nơi.';
    }
    if (dashboardData.activeSessionsCount > 0) {
      return `Bạn đang có ${formatDashboardNumber(dashboardData.activeSessionsCount)} bài làm dở chưa nộp. Hãy tiếp tục để không mất tiến độ nhé.`;
    }
    if (dashboardData.openExamsCount > 0) {
      return `Hiện có ${formatDashboardNumber(dashboardData.openExamsCount)} bộ câu hỏi vẫn đang mở để bạn tiếp tục hoặc ôn luyện.`;
    }
    return 'Sẵn sàng chinh phục bộ câu hỏi mới hoặc khám phá các nội dung ôn tập.';
  }, [dashboardData]);

  const averageScoreBadge = useMemo(() => {
    const avg = dashboardData?.averageScore;
    if (avg == null) {
      return { text: 'Chưa có bài chấm điểm', tone: 'neutral' as const };
    }
    if (avg >= 8) {
      return { text: 'Phong độ rất tốt', tone: 'positive' as const };
    }
    if (avg >= 6.5) {
      return { text: 'Kết quả ổn định', tone: 'info' as const };
    }
    return { text: 'Đang tích lũy tiến bộ', tone: 'neutral' as const };
  }, [dashboardData?.averageScore]);

  return {
    router,
    isInitialized,
    hasMounted,
    dashboardData,
    isLoading,
    isRefreshing,
    errorMessage,
    lastUpdatedAt,
    accessCode,
    setAccessCode,
    isSubmittingCode,
    startingExamCode,
    breakdownMode,
    setBreakdownMode,
    activeTab,
    setActiveTab,
    searchQuery,
    setSearchQuery,
    statusFilter,
    setStatusFilter,
    handleRefresh,
    handleJoinByCode,
    handleStartExam,
    activeSpotlightExam,
    totalAttempts,
    submittedAttempts,
    awaitingGrading,
    disqualifiedAttempts,
    totalViolations,
    attemptsWithViolations,
    recentViolations,
    activitySeries,
    breakdownData,
    currentList,
    studentName,
    heroSubtitle,
    averageScoreBadge,
  };
}
