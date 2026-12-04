import { useState, useEffect, useCallback, useMemo } from 'react';
import toast from 'react-hot-toast';
import { adminProctoringMediaService } from '@/services/adminProctoringMediaService';
import type {
  AdminProctoringMedia,
  AdminProctoringMediaStats,
  ProctoringMediaCleanupStatus,
  ProctoringViolationType,
} from '@/types/proctoringMedia';

/** Format relative time in Vietnamese. */
export function formatRelativeTime(timestampStr: string): string {
  try {
    const date = new Date(timestampStr);
    const diffMs = Date.now() - date.getTime();
    const diffMinutes = Math.floor(diffMs / 60000);
    const diffHours = Math.floor(diffMinutes / 60);
    const diffDays = Math.floor(diffHours / 24);

    if (diffMinutes < 1) return 'Vừa xong';
    if (diffMinutes < 60) return `${diffMinutes} phút trước`;
    if (diffHours < 24) return `${diffHours} giờ trước`;
    if (diffDays < 30) return `${diffDays} ngày trước`;
    return date.toLocaleDateString('vi-VN');
  } catch {
    return '';
  }
}

/** Map violation enum to human-readable Vietnamese label. */
export function getViolationFriendlyName(type: ProctoringViolationType): string {
  switch (type) {
    case 'NO_FACE_DETECTED':
      return 'Không thấy mặt người làm bài';
    case 'MULTIPLE_FACES':
      return 'Nhiều người trong khung hình';
    case 'TAB_SWITCH':
      return 'Chuyển tab trình duyệt';
    case 'WINDOW_BLUR':
      return 'Rời cửa sổ làm bài';
    case 'EXIT_FULLSCREEN':
      return 'Thoát toàn màn hình';
    case 'MULTI_SCREEN':
      return 'Dùng nhiều màn hình';
    default:
      return 'Nhắc nhở làm bài';
  }
}

/**
 * Custom hook encapsulating state, pagination, filters, batch selection,
 * background cleanup polling, and delete handlers for Admin Proctoring Media page.
 */
export function useAdminMedia() {
  // Main Data States
  const [mediaList, setMediaList] = useState<AdminProctoringMedia[]>([]);
  const [stats, setStats] = useState<AdminProctoringMediaStats | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isStatsLoading, setIsStatsLoading] = useState<boolean>(true);

  // Pagination States
  const [currentPage, setCurrentPage] = useState<number>(0);
  const [pageSize, setPageSize] = useState<number>(24);
  const [totalPages, setTotalPages] = useState<number>(1);
  const [totalElements, setTotalElements] = useState<number>(0);

  // Filter States
  const [searchKeyword, setSearchKeyword] = useState<string>('');
  const [debouncedSearch, setDebouncedSearch] = useState<string>('');
  const [selectedViolationType, setSelectedViolationType] = useState<string>('ALL');
  const [selectedTimePreset, setSelectedTimePreset] = useState<string>('ALL');

  // Selection States for Batch Actions
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [isDeletingBatch, setIsDeletingBatch] = useState<boolean>(false);
  const [isBatchDeleteModalOpen, setIsBatchDeleteModalOpen] = useState<boolean>(false);

  // Detail Modal State
  const [selectedMedia, setSelectedMedia] = useState<AdminProctoringMedia | null>(null);

  // Conditional Cleanup Modal & Status States
  const [isCleanupModalOpen, setIsCleanupModalOpen] = useState<boolean>(false);
  const [cleanupDays, setCleanupDays] = useState<number>(30);
  const [cleanupViolationType, setCleanupViolationType] = useState<string>('ALL');
  const [cleanupOnlyFinished, setCleanupOnlyFinished] = useState<boolean>(true);
  const [cleanupPreviewCount, setCleanupPreviewCount] = useState<number | null>(null);
  const [isPreviewLoading, setIsPreviewLoading] = useState<boolean>(false);
  const [isTriggeringCleanup, setIsTriggeringCleanup] = useState<boolean>(false);
  const [cleanupStatus, setCleanupStatus] = useState<ProctoringMediaCleanupStatus | null>(null);

  // Single Deletion State
  const [itemToDelete, setItemToDelete] = useState<AdminProctoringMedia | null>(null);
  const [isDeletingSingle, setIsDeletingSingle] = useState<boolean>(false);
  const [copiedUrl, setCopiedUrl] = useState<boolean>(false);

  const handleCopyLink = useCallback((url: string) => {
    if (!url) return;
    navigator.clipboard.writeText(url);
    setCopiedUrl(true);
    toast.success('Đã sao chép liên kết');
    setTimeout(() => setCopiedUrl(false), 2000);
  }, []);

  // Debounce search input
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchKeyword);
      setCurrentPage(0);
    }, 400);
    return () => clearTimeout(timer);
  }, [searchKeyword]);

  // Compute date range from time preset
  const dateRange = useMemo(() => {
    const now = new Date();
    if (selectedTimePreset === 'TODAY') {
      const start = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0);
      return { startDate: start.toISOString(), endDate: undefined };
    }
    if (selectedTimePreset === '7_DAYS') {
      const start = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
      return { startDate: start.toISOString(), endDate: undefined };
    }
    if (selectedTimePreset === 'OLDER_30') {
      const end = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
      return { startDate: undefined, endDate: end.toISOString() };
    }
    if (selectedTimePreset === 'OLDER_90') {
      const end = new Date(now.getTime() - 90 * 24 * 60 * 60 * 1000);
      return { startDate: undefined, endDate: end.toISOString() };
    }
    return { startDate: undefined, endDate: undefined };
  }, [selectedTimePreset]);

  const fetchStats = useCallback(async () => {
    setIsStatsLoading(true);
    try {
      const res = await adminProctoringMediaService.getStats();
      setStats(res);
    } catch {
      // Handled silently
    } finally {
      setIsStatsLoading(false);
    }
  }, []);

  const fetchMedia = useCallback(async () => {
    setIsLoading(true);
    try {
      const res = await adminProctoringMediaService.searchMedia({
        violationType: selectedViolationType !== 'ALL' ? selectedViolationType : undefined,
        startDate: dateRange.startDate,
        endDate: dateRange.endDate,
        search: debouncedSearch || undefined,
        page: currentPage,
        size: pageSize,
      });

      setMediaList(res?.content || []);
      setTotalPages(res?.totalPages || 1);
      setTotalElements(res?.totalElements || 0);
    } catch {
      toast.error('Không thể tải danh sách ảnh giám sát');
    } finally {
      setIsLoading(false);
    }
  }, [selectedViolationType, dateRange, debouncedSearch, currentPage, pageSize]);

  useEffect(() => {
    fetchStats();
  }, [fetchStats]);

  useEffect(() => {
    fetchMedia();
  }, [fetchMedia]);

  // Poll background cleanup status
  useEffect(() => {
    let interval: NodeJS.Timeout | null = null;

    const checkStatus = async () => {
      try {
        const res = await adminProctoringMediaService.getCleanupStatus();
        setCleanupStatus(res);
        if (!res?.isRunning && interval) {
          clearInterval(interval);
          interval = null;
          fetchStats();
          fetchMedia();
        }
      } catch {
        // Silent
      }
    };

    checkStatus();

    if (cleanupStatus?.isRunning) {
      interval = setInterval(checkStatus, 2000);
    }

    return () => {
      if (interval) clearInterval(interval);
    };
  }, [cleanupStatus?.isRunning, fetchStats, fetchMedia]);

  // Live preview for cleanup modal
  useEffect(() => {
    if (!isCleanupModalOpen) return;

    let isMounted = true;
    setIsPreviewLoading(true);

    const timer = setTimeout(async () => {
      try {
        const res = await adminProctoringMediaService.getCleanupPreview(
          cleanupDays,
          cleanupViolationType,
          undefined,
          cleanupOnlyFinished
        );
        if (isMounted) {
          setCleanupPreviewCount(res.matchingCount);
        }
      } catch {
        if (isMounted) setCleanupPreviewCount(0);
      } finally {
        if (isMounted) setIsPreviewLoading(false);
      }
    }, 300);

    return () => {
      isMounted = false;
      clearTimeout(timer);
    };
  }, [isCleanupModalOpen, cleanupDays, cleanupViolationType, cleanupOnlyFinished]);

  const toggleSelectOne = (id: string) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const isAllCurrentPageSelected = useMemo(() => {
    if (mediaList.length === 0) return false;
    return mediaList.every((item) => selectedIds.has(item.id));
  }, [mediaList, selectedIds]);

  const toggleSelectAllCurrentPage = () => {
    if (isAllCurrentPageSelected) {
      setSelectedIds((prev) => {
        const next = new Set(prev);
        mediaList.forEach((item) => next.delete(item.id));
        return next;
      });
    } else {
      setSelectedIds((prev) => {
        const next = new Set(prev);
        mediaList.forEach((item) => next.add(item.id));
        return next;
      });
    }
  };

  const handleBatchDelete = async () => {
    if (selectedIds.size === 0) return;
    setIsDeletingBatch(true);
    try {
      await adminProctoringMediaService.deleteSelectedMedia(Array.from(selectedIds));
      setSelectedIds(new Set());
      setIsBatchDeleteModalOpen(false);
      fetchStats();
      fetchMedia();
    } catch {
      // Handled automatically by axios interceptor
    } finally {
      setIsDeletingBatch(false);
    }
  };

  const handleSingleDelete = async () => {
    if (!itemToDelete) return;
    setIsDeletingSingle(true);
    try {
      await adminProctoringMediaService.deleteSingleMedia(itemToDelete.id);
      if (selectedMedia?.id === itemToDelete.id) {
        setSelectedMedia(null);
      }
      setSelectedIds((prev) => {
        const next = new Set(prev);
        next.delete(itemToDelete.id);
        return next;
      });
      setItemToDelete(null);
      fetchStats();
      fetchMedia();
    } catch {
      // Handled automatically by axios interceptor
    } finally {
      setIsDeletingSingle(false);
    }
  };

  const handleTriggerCleanup = async () => {
    setIsTriggeringCleanup(true);
    try {
      const res = await adminProctoringMediaService.triggerBatchCleanup({
        days: cleanupDays,
        violationType: cleanupViolationType !== 'ALL' ? cleanupViolationType : undefined,
        onlyFinishedExams: cleanupOnlyFinished,
        batchSize: 100,
      });
      setCleanupStatus(res);
      setIsCleanupModalOpen(false);
    } catch {
      // Handled automatically by axios interceptor
    } finally {
      setIsTriggeringCleanup(false);
    }
  };

  const handleResetFilters = () => {
    setSearchKeyword('');
    setSelectedViolationType('ALL');
    setSelectedTimePreset('ALL');
    setCurrentPage(0);
  };

  return {
    mediaList,
    stats,
    isLoading,
    isStatsLoading,
    currentPage,
    setCurrentPage,
    pageSize,
    setPageSize,
    totalPages,
    totalElements,
    searchKeyword,
    setSearchKeyword,
    selectedViolationType,
    setSelectedViolationType,
    selectedTimePreset,
    setSelectedTimePreset,
    selectedIds,
    isDeletingBatch,
    isBatchDeleteModalOpen,
    setIsBatchDeleteModalOpen,
    selectedMedia,
    setSelectedMedia,
    isCleanupModalOpen,
    setIsCleanupModalOpen,
    cleanupDays,
    setCleanupDays,
    cleanupViolationType,
    setCleanupViolationType,
    cleanupOnlyFinished,
    setCleanupOnlyFinished,
    cleanupPreviewCount,
    isPreviewLoading,
    isTriggeringCleanup,
    cleanupStatus,
    itemToDelete,
    setItemToDelete,
    isDeletingSingle,
    copiedUrl,
    handleCopyLink,
    fetchStats,
    fetchMedia,
    toggleSelectOne,
    isAllCurrentPageSelected,
    toggleSelectAllCurrentPage,
    handleBatchDelete,
    handleSingleDelete,
    handleTriggerCleanup,
    handleResetFilters,
  };
}
