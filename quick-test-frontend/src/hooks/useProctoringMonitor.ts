'use client';

import React, { useState, useEffect, useCallback, useMemo } from 'react';
import toast from 'react-hot-toast';
import { teacherProctoringService } from '@/services/teacherProctoring.service';
import { examService } from '@/services/exam.service';
import { gradingService, type ExamAttemptStatsDto } from '@/services/grading.service';
import { ProctoringRealtimeManager } from '@/lib/realtime/ProctoringRealtimeManager';
import type { ProctoringStats } from '@/components/proctoring';
import type {
  AttemptMonitorItem,
  CandidateViolationEvent,
  ProctoringEvent,
  RealtimeConnectionStatus,
} from '@/types/proctoring';
import type { ExamDetailResponse, AttemptStatus } from '@/types/exam';

function playViolationChime() {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(660, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(880, ctx.currentTime + 0.12);

    gain.gain.setValueAtTime(0.08, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.3);

    osc.connect(gain);
    gain.connect(ctx.destination);

    osc.start();
    osc.stop(ctx.currentTime + 0.3);
  } catch {
    // Ignore audio context autoplay policies
  }
}

/**
 * Custom hook encapsulating instructor live proctoring data fetching,
 * debounced search, pagination, WebSocket/STOMP realtime events, and candidate disqualification.
 */
export function useProctoringMonitor(
  examId: string,
  urlTab: string | null
) {
  const [activeSubTab, setActiveSubTab] = useState<'live' | 'attempts'>(
    urlTab === 'attempts' ? 'attempts' : 'live'
  );
  const [exam, setExam] = useState<ExamDetailResponse | null>(null);
  const [loadingExam, setLoadingExam] = useState<boolean>(true);
  const [copiedCode, setCopiedCode] = useState(false);

  // Synchronize active sub-tab with URL query parameter or exam status
  useEffect(() => {
    if (urlTab === 'attempts' || urlTab === 'live') {
      setActiveSubTab(urlTab);
    } else if (exam && !urlTab) {
      if (exam.status === 'CLOSED') {
        setActiveSubTab('attempts');
      } else {
        setActiveSubTab('live');
      }
    }
  }, [exam, urlTab]);

  const [candidates, setCandidates] = useState<AttemptMonitorItem[]>([]);
  const [loadingCandidates, setLoadingCandidates] = useState<boolean>(true);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [debouncedSearch, setDebouncedSearch] = useState<string>('');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [viewMode, setViewMode] = useState<'grid' | 'table'>('grid');

  const [examStats, setExamStats] = useState<ExamAttemptStatsDto | null>(null);

  const [currentPage, setCurrentPage] = useState<number>(0);
  const [pageSize, setPageSize] = useState<number>(24);
  const [totalPages, setTotalPages] = useState<number>(1);
  const [totalCandidates, setTotalCandidates] = useState<number>(0);
  const [sortOption, setSortOption] = useState<string>('violationCount,desc');

  useEffect(() => {
    const handler = setTimeout(() => {
      setDebouncedSearch(searchQuery.trim());
      setCurrentPage(0);
    }, 400);
    return () => clearTimeout(handler);
  }, [searchQuery]);

  const [connectionStatus, setConnectionStatus] =
    useState<RealtimeConnectionStatus>('CONNECTING');
  const [soundEnabled, setSoundEnabled] = useState<boolean>(true);
  const [violationEvents, setViolationEvents] = useState<CandidateViolationEvent[]>([]);

  const [inspectAttemptId, setInspectAttemptId] = useState<string | null>(null);
  const [disqualifyCandidate, setDisqualifyCandidate] =
    useState<AttemptMonitorItem | null>(null);
  const [isDisqualifying, setIsDisqualifying] = useState<boolean>(false);

  const fetchExamDetail = useCallback(async () => {
    if (!examId) return;
    try {
      setLoadingExam(true);
      const data = await examService.getExamDetail(examId);
      setExam(data);
    } catch (err) {
      console.error('Failed to load exam details:', err);
    } finally {
      setLoadingExam(false);
    }
  }, [examId]);

  const fetchExamStats = useCallback(async () => {
    if (!examId) return;
    try {
      const data = await gradingService.getExamAttemptStats(examId);
      setExamStats(data);
    } catch (err) {
      console.error('Failed to load exam attempt stats:', err);
    }
  }, [examId]);

  const fetchCandidates = useCallback(async () => {
    if (!examId) return;
    try {
      setLoadingCandidates(true);
      const isViolation = statusFilter === 'VIOLATION';
      const apiStatus =
        statusFilter !== 'ALL' &&
        statusFilter !== 'VIOLATION' &&
        statusFilter !== 'ONLINE'
          ? (statusFilter as AttemptStatus)
          : undefined;

      const response = await teacherProctoringService.getExamMonitoring(examId, {
        status: apiStatus,
        hasViolation: isViolation ? true : undefined,
        search: debouncedSearch || undefined,
        page: currentPage,
        size: pageSize,
        sort: sortOption,
      });

      setCandidates(response.content || []);
      setTotalPages(response.totalPages || 1);
      setTotalCandidates(response.totalElements || 0);
    } catch (err) {
      console.error('Failed to fetch exam monitoring data:', err);
    } finally {
      setLoadingCandidates(false);
    }
  }, [examId, statusFilter, debouncedSearch, currentPage, pageSize, sortOption]);

  const handleSwitchSubTab = useCallback(
    (newTab: 'live' | 'attempts') => {
      setActiveSubTab(newTab);
      const url = new URL(window.location.href);
      url.searchParams.set('tab', newTab);
      window.history.replaceState({}, '', url.toString());

      fetchExamStats();
      if (newTab === 'live') {
        fetchCandidates();
      }
    },
    [fetchExamStats, fetchCandidates]
  );

  useEffect(() => {
    fetchExamDetail();
    fetchExamStats();

    const statsTimer = setInterval(() => {
      fetchExamStats();
    }, 15000);

    return () => clearInterval(statsTimer);
  }, [fetchExamDetail, fetchExamStats]);

  useEffect(() => {
    fetchCandidates();
  }, [fetchCandidates]);

  const handleLiveViolationEvent = useCallback(
    (event: CandidateViolationEvent) => {
      setViolationEvents((prev) => [event, ...prev.slice(0, 49)]);

      if (soundEnabled && activeSubTab === 'live') {
        playViolationChime();
      }

      setCandidates((prev) =>
        prev.map((c) => {
          if (c.attemptId === event.attemptId) {
            return {
              ...c,
              violationCount: event.violationCount,
              status: event.disqualified ? 'DISQUALIFIED' : c.status,
              isDisqualified: event.disqualified || c.isDisqualified,
            };
          }
          return c;
        })
      );

      toast(
        () =>
          React.createElement(
            'div',
            { className: 'flex items-center gap-2 text-xs' },
            React.createElement('span', { className: 'font-bold text-rose-600' }, 'Violation:'),
            React.createElement('span', null, event.candidateName),
            React.createElement('span', { className: 'text-zinc-500' }, `(${event.violationType})`)
          ),
        {
          icon: '⚠️',
          duration: 4000,
        }
      );
    },
    [soundEnabled, activeSubTab]
  );

  useEffect(() => {
    if (!examId) return;

    let mounted = true;
    let manager: ProctoringRealtimeManager | null = null;

    const attachSubscription = (mgr: ProctoringRealtimeManager) => {
      mgr.subscribe((event: ProctoringEvent) => {
        if (event.eventType === 'CANDIDATE_VIOLATION') {
          const raw = event.data;
          const violationEvent: CandidateViolationEvent = {
            attemptId: raw.attemptId || event.attemptId || '',
            examId: raw.examId || examId,
            candidateName: raw.candidateName || 'Người làm bài',
            candidateIdentifier: raw.candidateIdentifier,
            violationType: raw.violationType || 'TAB_SWITCH',
            violationCount: raw.violationCount || 1,
            description: raw.description || raw.message || '',
            disqualified: Boolean(raw.disqualified),
            timestamp: raw.timestamp || event.timestamp || new Date().toISOString(),
          };
          handleLiveViolationEvent(violationEvent);
        }
      });
    };

    const setupConnection = async () => {
      try {
        const tokenRes = await teacherProctoringService.getRealtimeToken(examId);
        if (!mounted) return;

        manager = new ProctoringRealtimeManager({
          quickNotifyWsUrl:
            tokenRes.realtimeWsUrl ||
            tokenRes.wsUrl ||
            process.env.NEXT_PUBLIC_QUICKNOTIFY_WS_URL ||
            'ws://localhost:8080/ws',
          quickNotifyToken: tokenRes.realtimeToken || tokenRes.token || '',
          role: 'teacher',
          examId,
          onStatusChange: (status) => {
            if (mounted) setConnectionStatus(status);
          },
        });
        attachSubscription(manager);
        manager.connect();
      } catch (err) {
        console.warn(
          '[TeacherLiveProctoring] Failed to fetch realtime token, launching STOMP fallback directly:',
          err
        );
        if (!mounted) return;

        manager = new ProctoringRealtimeManager({
          quickNotifyWsUrl: '',
          quickNotifyToken: '',
          role: 'teacher',
          examId,
          onStatusChange: (status) => {
            if (mounted) setConnectionStatus(status);
          },
        });
        attachSubscription(manager);
        manager.connect();
      }
    };

    setupConnection();

    return () => {
      mounted = false;
      manager?.disconnect();
    };
  }, [examId, handleLiveViolationEvent]);

  const handleCopyCode = (code: string) => {
    navigator.clipboard.writeText(code);
    setCopiedCode(true);
    toast.success('Đã sao chép mã tham gia!');
    setTimeout(() => setCopiedCode(false), 2000);
  };

  const handleConfirmDisqualify = async (attemptId: string, reason?: string) => {
    try {
      setIsDisqualifying(true);
      await teacherProctoringService.disqualifyAttempt(attemptId, { reason });
      setDisqualifyCandidate(null);

      setCandidates((prev) =>
        prev.map((c) =>
          c.attemptId === attemptId
            ? { ...c, status: 'DISQUALIFIED', isDisqualified: true }
            : c
        )
      );

      fetchCandidates();
      fetchExamStats();
    } catch (err) {
      console.error('Failed to disqualify candidate:', err);
    } finally {
      setIsDisqualifying(false);
    }
  };

  const stats: ProctoringStats = useMemo(() => {
    const baseTotal = examStats?.totalAttempts ?? totalCandidates;
    const submitted = examStats?.completedAttempts ?? 0;
    const inProgress = Math.max(
      examStats?.inProgressAttempts ?? 0,
      statusFilter === 'IN_PROGRESS' ? totalCandidates : 0
    );
    const withViolations = Math.max(
      examStats?.attemptsWithViolations ?? 0,
      statusFilter === 'VIOLATION' ? totalCandidates : 0
    );
    const disqualified = Math.max(
      examStats?.disqualifiedAttempts ?? 0,
      statusFilter === 'DISQUALIFIED' ? totalCandidates : 0
    );
    const total = Math.max(baseTotal, inProgress + submitted + disqualified);

    let online = 0;
    candidates.forEach((c) => {
      if (c.isOnline) online++;
    });

    return { total, online, inProgress, withViolations, disqualified, submitted };
  }, [examStats, totalCandidates, candidates, statusFilter]);

  const filteredCandidates = useMemo(() => {
    if (statusFilter === 'ONLINE') {
      return candidates.filter((c) => c.isOnline);
    }
    return candidates;
  }, [candidates, statusFilter]);

  return {
    activeSubTab,
    exam,
    loadingExam,
    copiedCode,
    candidates,
    filteredCandidates,
    loadingCandidates,
    searchQuery,
    setSearchQuery,
    statusFilter,
    setStatusFilter,
    viewMode,
    setViewMode,
    currentPage,
    setCurrentPage,
    pageSize,
    setPageSize,
    totalPages,
    totalCandidates,
    sortOption,
    setSortOption,
    connectionStatus,
    soundEnabled,
    setSoundEnabled,
    violationEvents,
    setViolationEvents,
    inspectAttemptId,
    setInspectAttemptId,
    disqualifyCandidate,
    setDisqualifyCandidate,
    isDisqualifying,
    stats,
    fetchCandidates,
    fetchExamStats,
    handleSwitchSubTab,
    handleCopyCode,
    handleConfirmDisqualify,
  };
}
