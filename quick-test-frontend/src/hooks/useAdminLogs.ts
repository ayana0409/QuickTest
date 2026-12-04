import { useState, useEffect, useCallback } from 'react';
import toast from 'react-hot-toast';
import { adminLogService } from '@/services/adminLogService';
import type {
  AdminSystemLog,
  AdminSystemLogDetail,
  AdminSystemLogStats,
  AdminSystemLogMetadata,
  SystemLogCleanupStatus,
} from '@/types/systemLog';

/**
 * Custom hook encapsulating state, pagination, filters, detail loading,
 * and background retention cleanup polling for Admin System Logs page.
 */
export function useAdminLogs() {
  // Main Data States
  const [logs, setLogs] = useState<AdminSystemLog[]>([]);
  const [stats, setStats] = useState<AdminSystemLogStats | null>(null);
  const [metadata, setMetadata] = useState<AdminSystemLogMetadata | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isStatsLoading, setIsStatsLoading] = useState<boolean>(true);

  // Pagination States
  const [currentPage, setCurrentPage] = useState<number>(0);
  const [pageSize, setPageSize] = useState<number>(20);
  const [totalPages, setTotalPages] = useState<number>(1);
  const [totalElements, setTotalElements] = useState<number>(0);

  // Filter States
  const [searchKeyword, setSearchKeyword] = useState<string>('');
  const [debouncedSearch, setDebouncedSearch] = useState<string>('');
  const [selectedLevel, setSelectedLevel] = useState<string>('ALL');
  const [selectedStatus, setSelectedStatus] = useState<string>('ALL');
  const [selectedModule, setSelectedModule] = useState<string>('ALL');
  const [selectedAction, setSelectedAction] = useState<string>('ALL');
  const [startDate, setStartDate] = useState<string>('');
  const [endDate, setEndDate] = useState<string>('');

  // Modals States
  const [detailModalLog, setDetailModalLog] = useState<AdminSystemLogDetail | null>(null);
  const [isDetailLoading, setIsDetailLoading] = useState<boolean>(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [activeDetailTab, setActiveDetailTab] = useState<'OVERVIEW' | 'PAYLOAD' | 'ERROR'>('OVERVIEW');

  const [isCleanupModalOpen, setIsCleanupModalOpen] = useState<boolean>(false);
  const [cleanupDays, setCleanupDays] = useState<number>(30);
  const [isCleaningUp, setIsCleaningUp] = useState<boolean>(false);
  const [cleanupStatus, setCleanupStatus] = useState<SystemLogCleanupStatus | null>(null);

  // Search Debouncer
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchKeyword);
      setCurrentPage(0);
    }, 400);
    return () => clearTimeout(timer);
  }, [searchKeyword]);

  const loadMetadata = useCallback(async () => {
    try {
      const meta = await adminLogService.getMetadata();
      setMetadata(meta);
    } catch (err) {
      console.error('Failed to load log metadata:', err);
    }
  }, []);

  const loadStats = useCallback(async () => {
    setIsStatsLoading(true);
    try {
      const data = await adminLogService.getStats();
      setStats(data);
    } catch (err) {
      console.error('Failed to load log stats:', err);
    } finally {
      setIsStatsLoading(false);
    }
  }, []);

  const fetchLogs = useCallback(async () => {
    setIsLoading(true);
    try {
      const data = await adminLogService.searchLogs({
        page: currentPage,
        size: pageSize,
        search: debouncedSearch || undefined,
        level: selectedLevel !== 'ALL' ? selectedLevel : undefined,
        status: selectedStatus !== 'ALL' ? selectedStatus : undefined,
        module: selectedModule !== 'ALL' ? selectedModule : undefined,
        action: selectedAction !== 'ALL' ? selectedAction : undefined,
        startDate: startDate ? new Date(startDate).toISOString() : undefined,
        endDate: endDate ? new Date(endDate).toISOString() : undefined,
      });

      setLogs(data.content || []);
      setTotalPages(data.totalPages || 1);
      setTotalElements(data.totalElements || 0);
    } catch (err) {
      console.error('Failed to fetch system logs:', err);
    } finally {
      setIsLoading(false);
    }
  }, [
    currentPage,
    pageSize,
    debouncedSearch,
    selectedLevel,
    selectedStatus,
    selectedModule,
    selectedAction,
    startDate,
    endDate,
  ]);

  const pollCleanupStatus = useCallback(() => {
    const interval = setInterval(async () => {
      try {
        const status = await adminLogService.getCleanupStatus();
        setCleanupStatus(status);
        if (!status.running) {
          clearInterval(interval);
          if (status.status === 'COMPLETED') {
            fetchLogs();
            loadStats();
          }
        }
      } catch {
        clearInterval(interval);
      }
    }, 1500);
  }, [fetchLogs, loadStats]);

  const checkInitialCleanupStatus = useCallback(async () => {
    try {
      const status = await adminLogService.getCleanupStatus();
      setCleanupStatus(status);
      if (status.running) {
        pollCleanupStatus();
      }
    } catch {
      // Ignore background check failure
    }
  }, [pollCleanupStatus]);

  useEffect(() => {
    loadMetadata();
    loadStats();
    checkInitialCleanupStatus();
  }, [loadMetadata, loadStats, checkInitialCleanupStatus]);

  useEffect(() => {
    fetchLogs();
  }, [fetchLogs]);

  const handleOpenDetail = async (logId: string) => {
    setIsDetailLoading(true);
    setActiveDetailTab('OVERVIEW');
    try {
      const detail = await adminLogService.getLogDetail(logId);
      setDetailModalLog(detail);
      if (detail.errorMessage) {
        setActiveDetailTab('OVERVIEW');
      }
    } catch (err) {
      console.error('Failed to load log detail:', err);
    } finally {
      setIsDetailLoading(false);
    }
  };

  const handleCopy = (text: string, key: string) => {
    navigator.clipboard.writeText(text);
    setCopiedKey(key);
    toast.success('Đã sao chép vào bộ nhớ tạm');
    setTimeout(() => setCopiedKey(null), 2000);
  };

  const handleExecuteCleanup = async () => {
    if (cleanupDays < 1) {
      return;
    }

    setIsCleaningUp(true);
    try {
      const status = await adminLogService.cleanupOldLogs(cleanupDays);
      setCleanupStatus(status);
      setIsCleanupModalOpen(false);
      pollCleanupStatus();
    } catch {
      // Handled automatically by apiClient interceptor
    } finally {
      setIsCleaningUp(false);
    }
  };

  const handleResetFilters = () => {
    setSearchKeyword('');
    setSelectedLevel('ALL');
    setSelectedStatus('ALL');
    setSelectedModule('ALL');
    setSelectedAction('ALL');
    setStartDate('');
    setEndDate('');
    setCurrentPage(0);
  };

  return {
    logs,
    stats,
    metadata,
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
    selectedLevel,
    setSelectedLevel,
    selectedStatus,
    setSelectedStatus,
    selectedModule,
    setSelectedModule,
    selectedAction,
    setSelectedAction,
    startDate,
    setStartDate,
    endDate,
    setEndDate,
    detailModalLog,
    setDetailModalLog,
    isDetailLoading,
    copiedKey,
    activeDetailTab,
    setActiveDetailTab,
    isCleanupModalOpen,
    setIsCleanupModalOpen,
    cleanupDays,
    setCleanupDays,
    isCleaningUp,
    cleanupStatus,
    loadStats,
    fetchLogs,
    handleOpenDetail,
    handleCopy,
    handleExecuteCleanup,
    handleResetFilters,
  };
}
