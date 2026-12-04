'use client';

import { useEffect, useState, useCallback, useRef } from 'react';
import { useRouter } from 'next/navigation';
import toast from 'react-hot-toast';
import { useAuthStore } from '@/stores/authStore';
import { examService } from '@/services/exam.service';
import { connectWebSocket, subscribeTopic } from '@/lib/socket';
import { formatDateTimeForPayload } from '@/lib/utils';
import type { ExamSummaryResponse, ExamStatus, PageResponse } from '@/types/exam';

export interface TeacherExamStatusCounts {
  total: number;
  draft: number;
  published: number;
  closed: number;
}

/**
 * Custom hook managing teacher exam list fetching, KPI status counts,
 * debounced search, WebSocket clone notifications, and exam lifecycle actions.
 */
export function useTeacherExamsList() {
  const router = useRouter();
  const { isAuthenticated, user, token, isLoggedIn } = useAuthStore();

  const [exams, setExams] = useState<ExamSummaryResponse[]>([]);
  const [pageMeta, setPageMeta] = useState<PageResponse<ExamSummaryResponse> | null>(null);
  const [currentPage, setCurrentPage] = useState(0);
  const [pageSize] = useState(10);

  const [searchTerm, setSearchTerm] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | ExamStatus>('ALL');
  const [statusCounts, setStatusCounts] = useState<TeacherExamStatusCounts | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ExamSummaryResponse | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [actionInProgressId, setActionInProgressId] = useState<string | null>(null);

  const [republishTarget, setRepublishTarget] = useState<ExamSummaryResponse | null>(null);
  const [republishEndTime, setRepublishEndTime] = useState<string>('');
  const [republishStartTime, setRepublishStartTime] = useState<string>('');
  const [republishDuration, setRepublishDuration] = useState<number>(45);
  const [isRepublishing, setIsRepublishing] = useState(false);

  const [duplicateTarget, setDuplicateTarget] = useState<ExamSummaryResponse | null>(null);
  const [duplicateTitle, setDuplicateTitle] = useState<string>('');
  const [isDuplicating, setIsDuplicating] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchTerm.trim());
    }, 350);
    return () => clearTimeout(timer);
  }, [searchTerm]);

  const fetchStatusCounts = useCallback(async () => {
    try {
      const [allRes, draftRes, pubRes, closedRes] = await Promise.all([
        examService.getTeacherExams({ page: 0, size: 1, status: 'ALL' }),
        examService.getTeacherExams({ page: 0, size: 1, status: 'DRAFT' }),
        examService.getTeacherExams({ page: 0, size: 1, status: 'PUBLISHED' }),
        examService.getTeacherExams({ page: 0, size: 1, status: 'CLOSED' }),
      ]);
      setStatusCounts({
        total: allRes.totalElements,
        draft: draftRes.totalElements,
        published: pubRes.totalElements,
        closed: closedRes.totalElements,
      });
    } catch {
      // Non-critical, fail silently
    }
  }, []);

  const fetchExams = useCallback(
    async (
      pageIndex = 0,
      searchVal = debouncedSearch,
      statusVal = statusFilter
    ) => {
      setIsLoading(true);
      setLoadError(null);
      try {
        const res = await examService.getTeacherExams({
          page: pageIndex,
          size: pageSize,
          sort: 'createdAt,desc',
          search: searchVal || undefined,
          status: statusVal,
        });
        setExams(res.content || []);
        setPageMeta(res);
        setCurrentPage(pageIndex);
      } catch (err: any) {
        console.error('Failed to fetch exams from backend:', err);
        setLoadError(
          err?.response?.data?.message || 'Không thể kết nối đến máy chủ. Vui lòng thử lại.'
        );
      } finally {
        setIsLoading(false);
      }
    },
    [pageSize, debouncedSearch, statusFilter]
  );

  useEffect(() => {
    if (isAuthenticated || isLoggedIn()) {
      fetchExams(0, debouncedSearch, statusFilter);
      fetchStatusCounts();
    }
  }, [isAuthenticated, isLoggedIn, debouncedSearch, statusFilter, fetchExams, fetchStatusCounts]);

  const handleSearchKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      const trimmed = searchTerm.trim();
      setDebouncedSearch(trimmed);
      fetchExams(0, trimmed, statusFilter);
    }
  };

  const handleClearSearch = () => {
    setSearchTerm('');
    setDebouncedSearch('');
    fetchExams(0, '', statusFilter);
  };

  const handleCopyCode = (code: string) => {
    navigator.clipboard.writeText(code);
    setCopiedCode(code);
    toast.success(`Đã sao chép mã đề: ${code}`);
    setTimeout(() => setCopiedCode(null), 2500);
  };

  const handlePublishExam = async (exam: ExamSummaryResponse) => {
    if (exam.totalQuestions === 0) {
      toast.error('Bộ câu hỏi chưa có câu hỏi nào. Vui lòng vào Soạn thảo để thêm câu hỏi trước.');
      router.push(`/teacher/exams/${exam.id}/edit`);
      return;
    }

    setActionInProgressId(exam.id);
    try {
      await examService.publishExam(exam.id);
      fetchExams(currentPage);
      fetchStatusCounts();
    } catch {
      // Handled by Axios Interceptor
    } finally {
      setActionInProgressId(null);
    }
  };

  const handleCloseExam = async (exam: ExamSummaryResponse) => {
    setActionInProgressId(exam.id);
    try {
      await examService.closeExam(exam.id);
      fetchExams(currentPage);
      fetchStatusCounts();
    } catch {
      // Handled by Axios Interceptor
    } finally {
      setActionInProgressId(null);
    }
  };

  const handleOpenRepublishModal = (exam: ExamSummaryResponse) => {
    setRepublishTarget(exam);
    setRepublishDuration(exam.durationMinutes || 45);

    const tomorrow = new Date(Date.now() + 24 * 60 * 60 * 1000);
    const tzOffset = tomorrow.getTimezoneOffset() * 60000;
    const localISOTomorrow = new Date(tomorrow.getTime() - tzOffset).toISOString().slice(0, 16);
    setRepublishEndTime(localISOTomorrow);

    const now = new Date();
    const localISONow = new Date(now.getTime() - tzOffset).toISOString().slice(0, 16);
    setRepublishStartTime(localISONow);
  };

  const handleConfirmRepublish = async () => {
    if (!republishTarget) return;

    if (republishEndTime) {
      const endTimestamp = new Date(republishEndTime).getTime();
      if (endTimestamp <= Date.now()) {
        toast.error('Thời gian kết thúc phải sau thời điểm hiện tại.');
        return;
      }
    }

    setIsRepublishing(true);
    try {
      await examService.republishExam(republishTarget.id, {
        startTime: republishStartTime ? formatDateTimeForPayload(republishStartTime) : null,
        endTime: republishEndTime ? formatDateTimeForPayload(republishEndTime) : null,
        durationMinutes: Number(republishDuration) || undefined,
      });
      setRepublishTarget(null);
      fetchExams(currentPage);
      fetchStatusCounts();
    } catch {
      // Handled by Axios Interceptor
    } finally {
      setIsRepublishing(false);
    }
  };

  const handleOpenDuplicateModal = (exam: ExamSummaryResponse) => {
    setDuplicateTarget(exam);
    const titleBase = exam.title.replace(/^\[Bản sao\]\s*/, '');
    setDuplicateTitle(`[Bản sao] ${titleBase}`);
  };

  const handleConfirmDuplicate = async () => {
    if (!duplicateTarget) return;
    setIsDuplicating(true);
    try {
      await examService.duplicateExam(duplicateTarget.id, {
        title: duplicateTitle.trim() || undefined,
      });
      setDuplicateTarget(null);
      fetchExams(currentPage);
      fetchStatusCounts();
    } catch {
      // Handled by Axios Interceptor
    } finally {
      setIsDuplicating(false);
    }
  };

  const fetchExamsRef = useRef(fetchExams);
  useEffect(() => {
    fetchExamsRef.current = fetchExams;
  }, [fetchExams]);

  const currentPageRef = useRef(currentPage);
  useEffect(() => {
    currentPageRef.current = currentPage;
  }, [currentPage]);

  useEffect(() => {
    if (!isAuthenticated || !user?.id) return;

    let isMounted = true;
    let sub: any = null;

    connectWebSocket(token, () => {
      if (!isMounted) return;
      if (sub) {
        sub.unsubscribe();
        sub = null;
      }
      sub = subscribeTopic(`/topic/teachers/${user.id}/notifications`, (message) => {
        try {
          const payload = JSON.parse(message.body);
          if (payload.type === 'EXAM_CLONED') {
            const toastKey = payload.examId ? `exam-cloned-${payload.examId}` : 'exam-cloned';
            toast.success(payload.message || 'Bộ câu hỏi đã được nhân bản hoàn tất!', {
              id: toastKey,
            });
            fetchExamsRef.current(currentPageRef.current);
            fetchStatusCounts();
          }
        } catch (e) {
          console.error('Failed to parse teacher notification payload:', e);
        }
      });
    });

    return () => {
      isMounted = false;
      if (sub) {
        sub.unsubscribe();
        sub = null;
      }
    };
  }, [isAuthenticated, user?.id, token, fetchStatusCounts]);

  const handleDeleteConfirm = async () => {
    if (!deleteTarget) return;
    setIsDeleting(true);
    try {
      await examService.deleteExam(deleteTarget.id);
      setDeleteTarget(null);
      fetchExams(currentPage);
      fetchStatusCounts();
    } catch {
      // Handled by Axios Interceptor
    } finally {
      setIsDeleting(false);
    }
  };

  return {
    exams,
    pageMeta,
    currentPage,
    searchTerm,
    setSearchTerm,
    debouncedSearch,
    statusFilter,
    setStatusFilter,
    statusCounts,
    isLoading,
    loadError,
    copiedCode,
    deleteTarget,
    setDeleteTarget,
    isDeleting,
    actionInProgressId,
    republishTarget,
    setRepublishTarget,
    republishEndTime,
    setRepublishEndTime,
    republishStartTime,
    setRepublishStartTime,
    republishDuration,
    setRepublishDuration,
    isRepublishing,
    duplicateTarget,
    setDuplicateTarget,
    duplicateTitle,
    setDuplicateTitle,
    isDuplicating,
    fetchExams,
    fetchStatusCounts,
    handleSearchKeyDown,
    handleClearSearch,
    handleCopyCode,
    handlePublishExam,
    handleCloseExam,
    handleOpenRepublishModal,
    handleConfirmRepublish,
    handleOpenDuplicateModal,
    handleConfirmDuplicate,
    handleDeleteConfirm,
  };
}
