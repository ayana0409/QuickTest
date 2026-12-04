'use client';

import {
  Camera,
  RefreshCw,
  Trash2,
  Eye,
  Check,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  User,
  Film,
  Image as ImageIcon,
  Loader2,
} from 'lucide-react';
import toast from 'react-hot-toast';
import {
  useAdminMedia,
  formatRelativeTime,
  getViolationFriendlyName,
} from '@/hooks/useAdminMedia';
import { AdminMediaKpiAndFilters } from '@/components/admin/media/AdminMediaKpiAndFilters';
import { AdminMediaModals } from '@/components/admin/media/AdminMediaModals';

export default function AdminProctoringMediaPage() {
  const {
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
  } = useAdminMedia();

  return (
    <div className="max-w-7xl mx-auto space-y-4 sm:space-y-5 pb-12">
      {/* 1. Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4 p-4 sm:p-5 rounded-2xl border border-zinc-200/80 dark:border-zinc-800 bg-white dark:bg-zinc-900 shadow-2xs">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0">
            <Camera className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-base sm:text-xl font-bold tracking-tight text-zinc-900 dark:text-zinc-100">
              Ảnh Giám sát Vi phạm
            </h1>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              Lưu vết hình ảnh vi phạm và giải phóng dung lượng lưu trữ
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 self-end sm:self-center">
          <button
            type="button"
            onClick={() => {
              fetchStats();
              fetchMedia();
              toast.success('Đã làm mới dữ liệu ảnh giám sát');
            }}
            disabled={isLoading || isStatsLoading}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold bg-zinc-100 hover:bg-zinc-200 dark:bg-zinc-800 dark:hover:bg-zinc-700 text-zinc-700 dark:text-zinc-300 transition-colors disabled:opacity-50"
            title="Làm mới"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
            <span className="hidden sm:inline">Làm mới</span>
          </button>

          <button
            type="button"
            onClick={() => setIsCleanupModalOpen(true)}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 dark:bg-rose-950/40 dark:hover:bg-rose-900/60 dark:text-rose-300 dark:border-rose-900/60 transition-colors"
          >
            <Trash2 className="w-3.5 h-3.5 text-rose-600 dark:text-rose-400" />
            <span>Dọn dẹp ảnh cũ</span>
          </button>
        </div>
      </div>

      {/* 2. Background Task Progress Banner */}
      {cleanupStatus?.isRunning && (
        <div className="p-3.5 sm:p-4 rounded-2xl bg-indigo-50/80 dark:bg-indigo-950/40 border border-indigo-200/80 dark:border-indigo-900/50 shadow-2xs flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 animate-pulse">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-xl bg-indigo-100 dark:bg-indigo-900/60 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0">
              <Loader2 className="w-4 h-4 animate-spin" />
            </div>
            <div>
              <div className="text-xs font-semibold text-zinc-900 dark:text-zinc-100 flex items-center gap-2">
                <span>Đang xử lý dọn dẹp ảnh cũ trong nền</span>
                <span className="text-[10px] px-2 py-0.5 rounded-full bg-indigo-100 dark:bg-indigo-900/80 text-indigo-700 dark:text-indigo-300 font-medium">
                  Đã xóa: {cleanupStatus.totalDeleted} ảnh
                </span>
              </div>
              <p className="text-[11px] text-zinc-500 mt-0.5">
                {cleanupStatus.message || 'Hệ thống đang giải phóng lưu trữ đám mây theo từng đợt...'}
              </p>
            </div>
          </div>

          {cleanupStatus.estimatedRemaining > 0 && (
            <div className="text-xs text-indigo-600 dark:text-indigo-400 self-end sm:self-auto font-mono">
              Ước tính còn: ~{cleanupStatus.estimatedRemaining} ảnh
            </div>
          )}
        </div>
      )}

      {/* 3 & 4. KPI Cards and Filters */}
      <AdminMediaKpiAndFilters
        stats={stats}
        isStatsLoading={isStatsLoading}
        searchKeyword={searchKeyword}
        setSearchKeyword={setSearchKeyword}
        selectedViolationType={selectedViolationType}
        setSelectedViolationType={setSelectedViolationType}
        selectedTimePreset={selectedTimePreset}
        setSelectedTimePreset={setSelectedTimePreset}
        setCurrentPage={setCurrentPage}
        handleResetFilters={handleResetFilters}
        isAllCurrentPageSelected={isAllCurrentPageSelected}
        toggleSelectAllCurrentPage={toggleSelectAllCurrentPage}
        selectedCount={selectedIds.size}
        onOpenBatchDelete={() => setIsBatchDeleteModalOpen(true)}
      />

      {/* 5. Photo Grid */}
      {isLoading ? (
        <div className="flex flex-col items-center justify-center py-20 bg-white dark:bg-zinc-900 rounded-2xl border border-zinc-200/80 dark:border-zinc-800 shadow-2xs space-y-3">
          <Loader2 className="w-7 h-7 animate-spin text-indigo-600 dark:text-indigo-400" />
          <p className="text-xs sm:text-sm font-medium text-zinc-500 dark:text-zinc-400">
            Đang tải danh sách ảnh giám sát...
          </p>
        </div>
      ) : mediaList.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-16 bg-white dark:bg-zinc-900 rounded-2xl border border-dashed border-zinc-300 dark:border-zinc-800 p-6 space-y-3">
          <div className="w-10 h-10 rounded-xl bg-zinc-100 dark:bg-zinc-800 flex items-center justify-center text-zinc-400">
            <Camera className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-sm sm:text-base font-bold text-zinc-900 dark:text-zinc-100 text-center">
              Không tìm thấy ảnh giám sát nào
            </h3>
            <p className="text-xs text-zinc-500 max-w-sm text-center mt-1">
              {searchKeyword || selectedViolationType !== 'ALL' || selectedTimePreset !== 'ALL'
                ? 'Không có ảnh nào khớp với bộ lọc hiện tại. Thử đổi tiêu chí hoặc đặt lại bộ lọc.'
                : 'Hiện tại hệ thống chưa ghi nhận hình ảnh vi phạm nào từ camera người làm bài.'}
            </p>
          </div>
          {(searchKeyword || selectedViolationType !== 'ALL' || selectedTimePreset !== 'ALL') && (
            <button
              type="button"
              onClick={handleResetFilters}
              className="px-3.5 py-1.5 rounded-xl text-xs font-semibold bg-zinc-100 hover:bg-zinc-200 dark:bg-zinc-800 dark:hover:bg-zinc-700 text-zinc-700 dark:text-zinc-300 transition-colors"
            >
              Đặt lại bộ lọc
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-3 sm:gap-4">
          {mediaList.map((item) => {
            const isSelected = selectedIds.has(item.id);
            const isBurst = item.isAnimatedBurst;

            return (
              <div
                key={item.id}
                className={`group relative rounded-2xl bg-white dark:bg-zinc-900 border transition-all duration-200 overflow-hidden flex flex-col ${isSelected
                    ? 'border-indigo-600 shadow-md ring-2 ring-indigo-500/20'
                    : 'border-zinc-200/80 dark:border-zinc-800 hover:border-zinc-300 dark:hover:border-zinc-700 shadow-2xs'
                  }`}
              >
                <div className="relative aspect-[4/3] bg-zinc-950 overflow-hidden">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      toggleSelectOne(item.id);
                    }}
                    className="absolute top-2 left-2 z-20 w-6 h-6 rounded-lg bg-black/60 backdrop-blur-xs border border-white/20 flex items-center justify-center transition-all hover:scale-105"
                  >
                    <div
                      className={`w-3.5 h-3.5 rounded border flex items-center justify-center transition-colors ${isSelected
                          ? 'bg-indigo-600 border-indigo-600 text-white'
                          : 'border-white/60 bg-transparent'
                        }`}
                    >
                      {isSelected && <Check className="w-2.5 h-2.5 stroke-[3]" />}
                    </div>
                  </button>

                  <div className="absolute top-2 right-2 z-20">
                    {isBurst ? (
                      <span className="flex items-center gap-1 text-[10px] sm:text-[11px] font-semibold px-2 py-0.5 rounded-full bg-rose-600/90 backdrop-blur-xs text-white shadow-xs">
                        <Film className="w-3 h-3" />
                        <span className="hidden sm:inline">Ảnh động 3s</span>
                        <span className="sm:hidden">3s</span>
                      </span>
                    ) : (
                      <span className="flex items-center gap-1 text-[10px] sm:text-[11px] font-semibold px-2 py-0.5 rounded-full bg-indigo-600/90 backdrop-blur-xs text-white shadow-xs">
                        <ImageIcon className="w-3 h-3" />
                        <span>Chụp</span>
                      </span>
                    )}
                  </div>

                  <img
                    src={item.evidenceUrl}
                    alt={item.description || 'Ảnh giám sát'}
                    className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105 cursor-pointer"
                    onClick={() => setSelectedMedia(item)}
                    loading="lazy"
                  />

                  <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent opacity-0 group-hover:opacity-100 transition-opacity flex items-end justify-between p-2.5 pointer-events-none">
                    <button
                      type="button"
                      onClick={() => setSelectedMedia(item)}
                      className="pointer-events-auto p-1.5 rounded-xl bg-white/90 text-zinc-900 hover:bg-white transition-colors shadow-md"
                      title="Xem phóng to"
                    >
                      <Eye className="w-3.5 h-3.5" />
                    </button>

                    <button
                      type="button"
                      onClick={() => setItemToDelete(item)}
                      className="pointer-events-auto p-1.5 rounded-xl bg-rose-600 text-white hover:bg-rose-500 transition-colors shadow-md"
                      title="Xóa ảnh này"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                <div className="p-3 flex-1 flex flex-col justify-between space-y-1.5">
                  <div>
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-zinc-900 dark:text-zinc-100 truncate">
                      <User className="w-3 h-3 text-zinc-400 shrink-0" />
                      <span className="truncate" title={item.studentName}>
                        {item.studentName}
                      </span>
                    </div>

                    <div className="mt-1 text-[11px] text-zinc-500 dark:text-zinc-400 truncate" title={item.examTitle}>
                      {item.examTitle}
                    </div>
                  </div>

                  <div className="pt-1.5 border-t border-zinc-100 dark:border-zinc-800/80 flex items-center justify-between text-[10px] sm:text-[11px] text-zinc-400">
                    <span className="truncate max-w-[90px] sm:max-w-[120px] font-medium text-zinc-600 dark:text-zinc-300">
                      {getViolationFriendlyName(item.violationType)}
                    </span>
                    <span className="shrink-0 font-mono" title={new Date(item.timestamp).toLocaleString('vi-VN')}>
                      {formatRelativeTime(item.timestamp)}
                    </span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* 6. Pagination Bar */}
      {!isLoading && (totalElements > 0 || mediaList.length > 0) && (
        <div className="p-3.5 sm:p-4 rounded-2xl border border-zinc-200/80 dark:border-zinc-800 bg-white dark:bg-zinc-900 shadow-2xs flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-zinc-600 dark:text-zinc-400">
          <div className="flex items-center gap-2">
            <span>Hiển thị</span>
            <select
              value={pageSize}
              onChange={(e) => {
                setPageSize(Number(e.target.value));
                setCurrentPage(0);
              }}
              className="px-2 py-1 bg-zinc-50 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 rounded-lg text-xs font-medium text-zinc-800 dark:text-zinc-200 focus:outline-hidden"
            >
              <option value={12}>12 ảnh / trang</option>
              <option value={24}>24 ảnh / trang</option>
              <option value={48}>48 ảnh / trang</option>
            </select>
            <span className="text-[11px] text-zinc-400 font-mono">
              ({totalElements.toLocaleString('vi-VN')} ảnh)
            </span>
          </div>

          <div className="flex items-center gap-1">
            <button
              type="button"
              disabled={currentPage === 0 || isLoading}
              onClick={() => setCurrentPage(0)}
              className="p-1.5 rounded-lg border border-zinc-200 dark:border-zinc-700 hover:bg-zinc-100 dark:hover:bg-zinc-800 disabled:opacity-30 disabled:cursor-not-allowed"
              title="Trang đầu"
            >
              <ChevronsLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              disabled={currentPage === 0 || isLoading}
              onClick={() => setCurrentPage((p) => Math.max(0, p - 1))}
              className="p-1.5 rounded-lg border border-zinc-200 dark:border-zinc-700 hover:bg-zinc-100 dark:hover:bg-zinc-800 disabled:opacity-30 disabled:cursor-not-allowed"
              title="Trang trước"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>

            <span className="px-3 font-medium text-xs">
              Trang <span className="font-bold text-zinc-900 dark:text-zinc-100">{currentPage + 1}</span> /{' '}
              {totalPages}
            </span>

            <button
              type="button"
              disabled={currentPage >= totalPages - 1 || isLoading}
              onClick={() => setCurrentPage((p) => Math.min(totalPages - 1, p + 1))}
              className="p-1.5 rounded-lg border border-zinc-200 dark:border-zinc-700 hover:bg-zinc-100 dark:hover:bg-zinc-800 disabled:opacity-30 disabled:cursor-not-allowed"
              title="Trang sau"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
            <button
              type="button"
              disabled={currentPage >= totalPages - 1 || isLoading}
              onClick={() => setCurrentPage(totalPages - 1)}
              className="p-1.5 rounded-lg border border-zinc-200 dark:border-zinc-700 hover:bg-zinc-100 dark:hover:bg-zinc-800 disabled:opacity-30 disabled:cursor-not-allowed"
              title="Trang cuối"
            >
              <ChevronsRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* 7-10. Modals */}
      <AdminMediaModals
        selectedMedia={selectedMedia}
        setSelectedMedia={setSelectedMedia}
        copiedUrl={copiedUrl}
        handleCopyLink={handleCopyLink}
        isCleanupModalOpen={isCleanupModalOpen}
        setIsCleanupModalOpen={setIsCleanupModalOpen}
        cleanupDays={cleanupDays}
        setCleanupDays={setCleanupDays}
        cleanupViolationType={cleanupViolationType}
        setCleanupViolationType={setCleanupViolationType}
        cleanupOnlyFinished={cleanupOnlyFinished}
        setCleanupOnlyFinished={setCleanupOnlyFinished}
        cleanupPreviewCount={cleanupPreviewCount}
        isPreviewLoading={isPreviewLoading}
        isTriggeringCleanup={isTriggeringCleanup}
        handleTriggerCleanup={handleTriggerCleanup}
        itemToDelete={itemToDelete}
        setItemToDelete={setItemToDelete}
        isDeletingSingle={isDeletingSingle}
        handleSingleDelete={handleSingleDelete}
        isBatchDeleteModalOpen={isBatchDeleteModalOpen}
        setIsBatchDeleteModalOpen={setIsBatchDeleteModalOpen}
        selectedCount={selectedIds.size}
        isDeletingBatch={isDeletingBatch}
        handleBatchDelete={handleBatchDelete}
      />
    </div>
  );
}
