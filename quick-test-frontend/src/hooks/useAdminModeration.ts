import { useState, useEffect, useCallback } from 'react';
import toast from 'react-hot-toast';
import { adminService } from '@/services/admin.service';
import type {
  AdminModerationQuestion,
  AdminModerationStats,
  ModerationFilterParams,
  AiModerationJobStatusResponse,
} from '@/types/admin';
import type { QuestionType } from '@/types/exam';

export interface LightboxState {
  isOpen: boolean;
  imageUrl: string;
  title: string;
}

export interface DeleteModalState {
  isOpen: boolean;
  question: AdminModerationQuestion | null;
  isDeleting: boolean;
}

/**
 * Custom hook encapsulating question moderation list, stats, filters,
 * AI moderation polling, safety toggle, and delete modal state.
 */
export function useAdminModeration() {
  const [questions, setQuestions] = useState<AdminModerationQuestion[]>([]);
  const [stats, setStats] = useState<AdminModerationStats | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isStatsLoading, setIsStatsLoading] = useState<boolean>(true);

  const [currentPage, setCurrentPage] = useState<number>(0);
  const [totalPages, setTotalPages] = useState<number>(1);
  const [totalElements, setTotalElements] = useState<number>(0);
  const pageSize = 8;

  const [searchKeyword, setSearchKeyword] = useState<string>('');
  const [debouncedSearch, setDebouncedSearch] = useState<string>('');
  const [filterWithImagesOnly, setFilterWithImagesOnly] = useState<boolean>(false);
  const [filterSafetyStatus, setFilterSafetyStatus] = useState<'ALL' | 'UNSAFE' | 'SAFE'>('ALL');
  const [filterQuestionType, setFilterQuestionType] = useState<QuestionType | 'ALL'>('ALL');

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchKeyword);
      setCurrentPage(0);
    }, 350);
    return () => clearTimeout(timer);
  }, [searchKeyword]);

  const [lightbox, setLightbox] = useState<LightboxState>({
    isOpen: false,
    imageUrl: '',
    title: '',
  });

  const [deleteModal, setDeleteModal] = useState<DeleteModalState>({
    isOpen: false,
    question: null,
    isDeleting: false,
  });

  const [togglingId, setTogglingId] = useState<string | null>(null);

  const [aiJobStatus, setAiJobStatus] = useState<AiModerationJobStatusResponse | null>(null);
  const [isTriggeringAi, setIsTriggeringAi] = useState<boolean>(false);
  const [showResetCursorModal, setShowResetCursorModal] = useState<boolean>(false);
  const [isResettingCursor, setIsResettingCursor] = useState<boolean>(false);

  const loadStats = useCallback(async () => {
    try {
      setIsStatsLoading(true);
      const data = await adminService.getModerationStats();
      setStats(data);
    } catch {
      // Handled by global axios interceptor
    } finally {
      setIsStatsLoading(false);
    }
  }, []);

  const loadQuestions = useCallback(async () => {
    try {
      setIsLoading(true);
      const params: ModerationFilterParams = {
        page: currentPage,
        size: pageSize,
      };

      if (debouncedSearch.trim()) {
        params.search = debouncedSearch.trim();
      }

      if (filterWithImagesOnly) {
        params.hasImage = true;
      }

      if (filterSafetyStatus === 'UNSAFE') {
        params.isSafe = false;
      } else if (filterSafetyStatus === 'SAFE') {
        params.isSafe = true;
      }

      if (filterQuestionType !== 'ALL') {
        params.questionType = filterQuestionType;
      }

      const res = await adminService.getModerationQuestions(params);

      if ((!res.content || res.content.length === 0) && currentPage > 0 && (res.totalElements || 0) > 0) {
        setCurrentPage((prev) => Math.max(0, prev - 1));
        return;
      }

      setQuestions(res.content || []);
      setTotalPages(res.totalPages || 1);
      setTotalElements(res.totalElements || 0);
    } catch {
      // Handled by global axios interceptor
    } finally {
      setIsLoading(false);
    }
  }, [currentPage, debouncedSearch, filterWithImagesOnly, filterSafetyStatus, filterQuestionType]);

  useEffect(() => {
    loadStats();
  }, [loadStats]);

  useEffect(() => {
    loadQuestions();
  }, [loadQuestions]);

  const checkAiStatus = useCallback(async () => {
    try {
      const status = await adminService.getAiModerationStatus();
      setAiJobStatus(status);
      return status;
    } catch {
      return null;
    }
  }, []);

  useEffect(() => {
    checkAiStatus();
  }, [checkAiStatus]);

  useEffect(() => {
    if (!aiJobStatus?.running) return;

    let isMounted = true;
    const interval = setInterval(async () => {
      try {
        const status = await adminService.getAiModerationStatus();
        if (!isMounted) return;
        setAiJobStatus(status);
        if (!status.running) {
          clearInterval(interval);
          loadQuestions();
          loadStats();
          toast.success(
            `Kiểm duyệt AI hoàn tất: ${status.processedCount} câu hỏi (${status.safeCount} an toàn, ${status.unsafeCount} nghi vấn).`,
            { id: 'ai-moderation-complete' }
          );
        }
      } catch {
        // Silently continue polling
      }
    }, 2500);

    return () => {
      isMounted = false;
      clearInterval(interval);
    };
  }, [aiJobStatus?.running, loadQuestions, loadStats]);

  const handleTriggerAiModeration = async () => {
    try {
      setIsTriggeringAi(true);
      const res = await adminService.triggerAiModeration();
      setAiJobStatus(res);
      toast.success('Đã bắt đầu tiến trình kiểm tra AI tự động!');
    } catch {
      // Error handled by global axios interceptor
    } finally {
      setIsTriggeringAi(false);
    }
  };

  const handleConfirmResetCursor = async () => {
    try {
      setIsResettingCursor(true);
      await adminService.resetAiModerationCursor();
      setShowResetCursorModal(false);
      toast.success('Đã đặt lại con trỏ duyệt toàn bộ câu hỏi!');
      const updatedStatus = await adminService.getAiModerationStatus();
      setAiJobStatus(updatedStatus);
    } catch {
      // Error handled by global axios interceptor
    } finally {
      setIsResettingCursor(false);
    }
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setDebouncedSearch(searchKeyword);
    setCurrentPage(0);
  };

  const handleResetFilters = () => {
    setSearchKeyword('');
    setDebouncedSearch('');
    setFilterWithImagesOnly(false);
    setFilterSafetyStatus('ALL');
    setFilterQuestionType('ALL');
    setCurrentPage(0);
  };

  const handleToggleSafety = async (question: AdminModerationQuestion) => {
    const nextSafeStatus = !question.isSafe;
    try {
      setTogglingId(question.id);
      const updated = await adminService.updateQuestionSafety(question.id, nextSafeStatus);
      setQuestions((prev) => prev.map((q) => (q.id === question.id ? updated : q)));
      toast.success(nextSafeStatus ? 'Đã xác nhận an toàn!' : 'Đã gắn cờ cần duyệt!');
      loadStats();
    } catch {
      // Error toast handled by apiClient interceptor
    } finally {
      setTogglingId(null);
    }
  };

  const handleOpenDeleteModal = (question: AdminModerationQuestion) => {
    setDeleteModal({
      isOpen: true,
      question,
      isDeleting: false,
    });
  };

  const handleConfirmDelete = async () => {
    if (!deleteModal.question) return;
    try {
      setDeleteModal((prev) => ({ ...prev, isDeleting: true }));
      await adminService.deleteModerationQuestion(deleteModal.question.id);
      toast.success('Đã xóa câu hỏi thành công!');
      setDeleteModal({ isOpen: false, question: null, isDeleting: false });

      if (questions.length <= 1 && currentPage > 0) {
        setCurrentPage((prev) => Math.max(0, prev - 1));
      } else {
        loadQuestions();
      }
      loadStats();
    } catch {
      setDeleteModal((prev) => ({ ...prev, isDeleting: false }));
    }
  };

  const handleOpenLightbox = (imageUrl: string, title: string) => {
    setLightbox({
      isOpen: true,
      imageUrl,
      title,
    });
  };

  const isFiltered = Boolean(
    searchKeyword || filterWithImagesOnly || filterSafetyStatus !== 'ALL' || filterQuestionType !== 'ALL'
  );

  return {
    questions,
    stats,
    isLoading,
    isStatsLoading,
    currentPage,
    setCurrentPage,
    totalPages,
    totalElements,
    searchKeyword,
    setSearchKeyword,
    setDebouncedSearch,
    filterWithImagesOnly,
    setFilterWithImagesOnly,
    filterSafetyStatus,
    setFilterSafetyStatus,
    filterQuestionType,
    setFilterQuestionType,
    lightbox,
    setLightbox,
    deleteModal,
    setDeleteModal,
    togglingId,
    aiJobStatus,
    isTriggeringAi,
    showResetCursorModal,
    setShowResetCursorModal,
    isResettingCursor,
    isFiltered,
    loadStats,
    loadQuestions,
    checkAiStatus,
    handleTriggerAiModeration,
    handleConfirmResetCursor,
    handleSearchSubmit,
    handleResetFilters,
    handleToggleSafety,
    handleOpenDeleteModal,
    handleConfirmDelete,
    handleOpenLightbox,
  };
}
