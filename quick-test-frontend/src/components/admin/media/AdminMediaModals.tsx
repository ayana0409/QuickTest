'use client';

import React from 'react';
import {
  Trash2,
  X,
  Check,
  Copy,
  ExternalLink,
  AlertCircle,
  ShieldCheck,
  Loader2,
} from 'lucide-react';
import { EvidenceMediaViewer } from '@/components/proctoring/EvidenceMediaViewer';
import type { AdminProctoringMedia } from '@/types/proctoringMedia';
import { getViolationFriendlyName } from '@/hooks/useAdminMedia';

interface AdminMediaModalsProps {
  // Lightbox Modal
  selectedMedia: AdminProctoringMedia | null;
  setSelectedMedia: (media: AdminProctoringMedia | null) => void;
  copiedUrl: boolean;
  handleCopyLink: (url: string) => void;
  // Cleanup Modal
  isCleanupModalOpen: boolean;
  setIsCleanupModalOpen: (open: boolean) => void;
  cleanupDays: number;
  setCleanupDays: (days: number) => void;
  cleanupViolationType: string;
  setCleanupViolationType: (type: string) => void;
  cleanupOnlyFinished: boolean;
  setCleanupOnlyFinished: (val: boolean) => void;
  cleanupPreviewCount: number | null;
  isPreviewLoading: boolean;
  isTriggeringCleanup: boolean;
  handleTriggerCleanup: () => Promise<void>;
  // Single Delete Modal
  itemToDelete: AdminProctoringMedia | null;
  setItemToDelete: (media: AdminProctoringMedia | null) => void;
  isDeletingSingle: boolean;
  handleSingleDelete: () => Promise<void>;
  // Batch Delete Modal
  isBatchDeleteModalOpen: boolean;
  setIsBatchDeleteModalOpen: (open: boolean) => void;
  selectedCount: number;
  isDeletingBatch: boolean;
  handleBatchDelete: () => Promise<void>;
}

/**
 * Lightbox preview, conditional cleanup, single delete, and batch delete modals
 * for Admin Proctoring Media page.
 */
export function AdminMediaModals({
  selectedMedia,
  setSelectedMedia,
  copiedUrl,
  handleCopyLink,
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
  handleTriggerCleanup,
  itemToDelete,
  setItemToDelete,
  isDeletingSingle,
  handleSingleDelete,
  isBatchDeleteModalOpen,
  setIsBatchDeleteModalOpen,
  selectedCount,
  isDeletingBatch,
  handleBatchDelete,
}: AdminMediaModalsProps) {
  return (
    <>
      {/* Modal 1: Detail Media Lightbox Modal */}
      {selectedMedia && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-black/75 backdrop-blur-xs">
          <div className="relative w-full max-w-2xl bg-white dark:bg-zinc-900 border border-zinc-200/80 dark:border-zinc-800 rounded-2xl overflow-hidden shadow-2xl flex flex-col max-h-[92vh]">
            <div className="flex items-center justify-between px-3.5 sm:px-5 py-3 border-b border-zinc-100 dark:border-zinc-800 bg-zinc-50/70 dark:bg-zinc-900/80 shrink-0">
              <div className="min-w-0 pr-2">
                <div className="flex items-center gap-2 flex-wrap">
                  <h3 className="text-xs sm:text-sm font-bold text-zinc-900 dark:text-zinc-100 truncate">
                    {selectedMedia.studentName}
                  </h3>
                  <span className="inline-flex items-center px-2 py-0.5 rounded-md text-[10px] sm:text-[11px] font-semibold bg-rose-50 dark:bg-rose-950/50 text-rose-600 dark:text-rose-400 border border-rose-200/60 dark:border-rose-900/60 shrink-0">
                    {getViolationFriendlyName(selectedMedia.violationType)}
                  </span>
                </div>
                <p className="text-[11px] text-zinc-500 dark:text-zinc-400 truncate mt-0.5">
                  {selectedMedia.examTitle} • {new Date(selectedMedia.timestamp).toLocaleString('vi-VN')}
                </p>
              </div>

              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  onClick={() => handleCopyLink(selectedMedia.evidenceUrl)}
                  className="p-1.5 rounded-lg text-zinc-500 hover:text-zinc-700 dark:text-zinc-400 dark:hover:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
                  title="Sao chép liên kết ảnh"
                >
                  {copiedUrl ? <Check className="w-4 h-4 text-emerald-500" /> : <Copy className="w-4 h-4" />}
                </button>

                <a
                  href={selectedMedia.evidenceUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="p-1.5 rounded-lg text-zinc-500 hover:text-zinc-700 dark:text-zinc-400 dark:hover:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
                  title="Mở ảnh gốc trong tab mới"
                >
                  <ExternalLink className="w-4 h-4" />
                </a>

                <button
                  type="button"
                  onClick={() => setItemToDelete(selectedMedia)}
                  className="p-1.5 rounded-lg text-rose-500 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/50 transition-colors"
                  title="Xóa tệp này"
                >
                  <Trash2 className="w-4 h-4" />
                </button>

                <button
                  type="button"
                  onClick={() => setSelectedMedia(null)}
                  className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors ml-1"
                  title="Đóng"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="p-3 sm:p-4 overflow-y-auto space-y-3 flex-1">
              <EvidenceMediaViewer
                evidenceUrl={selectedMedia.evidenceUrl}
                violationType={selectedMedia.violationType}
                candidateName={selectedMedia.studentName}
                timestamp={selectedMedia.timestamp}
                hideHeader={true}
                hideFooter={true}
              />

              {selectedMedia.description && (
                <div className="flex items-start gap-2 p-2.5 rounded-xl bg-zinc-50 dark:bg-zinc-800/40 border border-zinc-200/60 dark:border-zinc-800 text-xs text-zinc-600 dark:text-zinc-300">
                  <span className="text-zinc-400 shrink-0 font-medium text-[11px]">Ghi chú:</span>
                  <span className="text-[11px] leading-relaxed">{selectedMedia.description}</span>
                </div>
              )}
            </div>

            <div className="flex items-center justify-between px-3.5 sm:px-5 py-2.5 border-t border-zinc-100 dark:border-zinc-800 bg-zinc-50/40 dark:bg-zinc-900/60 text-[11px] text-zinc-400 shrink-0">
              <div className="font-mono text-[10px] text-zinc-400 truncate pr-2">
                ID: {selectedMedia.id.slice(0, 8)}... • {selectedMedia.storageType}
              </div>

              <button
                type="button"
                onClick={() => setSelectedMedia(null)}
                className="px-3.5 py-1.5 rounded-lg bg-zinc-100 hover:bg-zinc-200 text-zinc-700 dark:bg-zinc-800 dark:hover:bg-zinc-700 dark:text-zinc-300 text-xs font-medium transition-colors"
              >
                Đóng
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal 2: Conditional Batch Cleanup Modal */}
      {isCleanupModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/60 backdrop-blur-xs">
          <div className="relative w-full max-w-md bg-white dark:bg-zinc-900 border border-zinc-200/80 dark:border-zinc-800 rounded-2xl overflow-hidden shadow-xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-rose-500/10 text-rose-600 flex items-center justify-center shrink-0">
                  <Trash2 className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm sm:text-base font-bold text-zinc-900 dark:text-zinc-100">
                    Dọn dẹp ảnh giám sát cũ
                  </h3>
                  <p className="text-[11px] text-zinc-400">
                    Giải phóng dung lượng lưu trữ đám mây
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setIsCleanupModalOpen(false)}
                className="p-1 rounded-lg text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-4 text-xs">
              <div className="space-y-2">
                <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300 block">
                  Thời gian lưu trữ (Xóa các ảnh chụp cách đây hơn):
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {[
                    { label: '> 7 ngày', days: 7 },
                    { label: '> 30 ngày', days: 30 },
                    { label: '> 90 ngày', days: 90 },
                    { label: 'Tất cả ảnh', days: 0 },
                  ].map((preset) => (
                    <button
                      key={preset.days}
                      type="button"
                      onClick={() => setCleanupDays(preset.days)}
                      className={`py-2 px-2 rounded-xl text-xs font-semibold border transition-all text-center ${
                        cleanupDays === preset.days
                          ? 'bg-rose-500/10 border-rose-500 text-rose-600 dark:text-rose-400 ring-1 ring-rose-500/20'
                          : 'bg-zinc-50 dark:bg-zinc-800 border-zinc-200 dark:border-zinc-700 text-zinc-600 dark:text-zinc-400 hover:border-zinc-300'
                      }`}
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>

                <div className="flex items-center gap-2 pt-1">
                  <span className="text-xs text-zinc-500">Hoặc số ngày cụ thể:</span>
                  <input
                    type="number"
                    min={0}
                    max={3650}
                    value={cleanupDays}
                    onChange={(e) => setCleanupDays(Math.max(0, parseInt(e.target.value || '0', 10)))}
                    className="w-20 px-3 py-1.5 bg-zinc-50 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 rounded-xl text-center text-xs font-bold text-zinc-900 dark:text-zinc-100 focus:outline-hidden focus:ring-2 focus:ring-rose-500 font-mono"
                  />
                  <span className="text-xs text-zinc-400">ngày</span>
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300 block">
                  Loại ảnh vi phạm cần dọn:
                </label>
                <select
                  value={cleanupViolationType}
                  onChange={(e) => setCleanupViolationType(e.target.value)}
                  className="w-full px-3 py-2 bg-zinc-50 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 rounded-xl text-xs text-zinc-800 dark:text-zinc-200 focus:outline-hidden focus:ring-2 focus:ring-rose-500"
                >
                  <option value="ALL">Tất cả hình ảnh vi phạm</option>
                  <option value="NO_FACE_DETECTED">Chỉ ảnh Không thấy mặt người làm bài</option>
                  <option value="MULTIPLE_FACES">Chỉ ảnh Nhiều người trong camera</option>
                </select>
              </div>

              <div className="p-3 rounded-xl bg-zinc-50 dark:bg-zinc-800/60 border border-zinc-200/80 dark:border-zinc-800 flex items-center justify-between gap-3">
                <div className="space-y-0.5">
                  <div className="text-xs font-semibold text-zinc-800 dark:text-zinc-200 flex items-center gap-1.5">
                    <ShieldCheck className="w-4 h-4 text-emerald-500" />
                    Chỉ dọn các bộ câu hỏi đã đóng
                  </div>
                  <p className="text-[11px] text-zinc-400">
                    Bảo đảm không xóa nhầm ảnh của bộ câu hỏi đang mở
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={cleanupOnlyFinished}
                  onChange={(e) => setCleanupOnlyFinished(e.target.checked)}
                  className="w-4 h-4 accent-rose-600 rounded cursor-pointer"
                />
              </div>

              <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/20 text-xs space-y-1">
                <div className="flex items-center gap-1.5 text-rose-600 dark:text-rose-400 font-semibold">
                  <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                  <span>Dự kiến dọn dẹp:</span>
                </div>
                <p className="text-zinc-700 dark:text-zinc-300">
                  {isPreviewLoading ? (
                    <span className="inline-flex items-center gap-1.5 text-zinc-400">
                      <Loader2 className="w-3.5 h-3.5 animate-spin" /> Đang tính toán...
                    </span>
                  ) : (
                    <span>
                      Hệ thống tìm thấy{' '}
                      <strong className="text-rose-600 dark:text-rose-400 font-bold text-sm">
                        {cleanupPreviewCount ?? 0}
                      </strong>{' '}
                      hình ảnh khớp với điều kiện.
                    </span>
                  )}
                </p>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-zinc-100 dark:border-zinc-800">
              <button
                type="button"
                onClick={() => setIsCleanupModalOpen(false)}
                className="px-4 py-2 rounded-xl bg-zinc-100 hover:bg-zinc-200 text-zinc-700 dark:bg-zinc-800 dark:hover:bg-zinc-700 dark:text-zinc-300 text-xs font-medium transition-colors"
              >
                Hủy bỏ
              </button>

              <button
                type="button"
                disabled={isTriggeringCleanup || (cleanupPreviewCount ?? 0) === 0}
                onClick={handleTriggerCleanup}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold shadow-sm shadow-rose-600/20 transition-all disabled:opacity-50"
              >
                {isTriggeringCleanup ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    <span>Đang kích hoạt...</span>
                  </>
                ) : (
                  <>
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Xác nhận dọn dẹp</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal 3: Single Image Delete Modal */}
      {itemToDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/60 backdrop-blur-xs">
          <div className="w-full max-w-sm bg-white dark:bg-zinc-900 border border-zinc-200/80 dark:border-zinc-800 rounded-2xl p-5 shadow-xl space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-xl bg-rose-500/10 text-rose-600 flex items-center justify-center shrink-0">
                <Trash2 className="w-4 h-4" />
              </div>
              <div>
                <h4 className="text-sm sm:text-base font-bold text-zinc-900 dark:text-zinc-100">
                  Xóa ảnh giám sát này?
                </h4>
                <p className="text-[11px] text-zinc-400">
                  Người làm bài: {itemToDelete.studentName}
                </p>
              </div>
            </div>

            <p className="text-xs text-zinc-600 dark:text-zinc-400 leading-relaxed">
              Tệp hình ảnh sẽ được xóa khỏi lưu trữ. Bản ghi trong bài làm vẫn được lưu lại để đảm bảo tính minh bạch.
            </p>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-zinc-100 dark:border-zinc-800">
              <button
                type="button"
                disabled={isDeletingSingle}
                onClick={() => setItemToDelete(null)}
                className="px-4 py-2 rounded-xl bg-zinc-100 hover:bg-zinc-200 text-zinc-700 dark:bg-zinc-800 dark:hover:bg-zinc-700 dark:text-zinc-300 text-xs font-medium transition-colors"
              >
                Không xóa
              </button>
              <button
                type="button"
                disabled={isDeletingSingle}
                onClick={handleSingleDelete}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold shadow-sm shadow-rose-600/20 transition-all disabled:opacity-50"
              >
                {isDeletingSingle ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Trash2 className="w-3.5 h-3.5" />
                )}
                <span>Xóa vĩnh viễn</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal 4: Batch Delete Modal */}
      {isBatchDeleteModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/60 backdrop-blur-xs">
          <div className="w-full max-w-sm bg-white dark:bg-zinc-900 border border-zinc-200/80 dark:border-zinc-800 rounded-2xl p-5 shadow-xl space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-8 h-8 rounded-xl bg-rose-500/10 text-rose-600 flex items-center justify-center shrink-0">
                <Trash2 className="w-4 h-4" />
              </div>
              <div>
                <h4 className="text-sm sm:text-base font-bold text-zinc-900 dark:text-zinc-100">
                  Xóa các ảnh đã chọn?
                </h4>
                <p className="text-[11px] text-zinc-400">
                  Tổng số lượng: <strong className="text-rose-600 dark:text-rose-400">{selectedCount}</strong> ảnh
                </p>
              </div>
            </div>

            <p className="text-xs text-zinc-600 dark:text-zinc-400 leading-relaxed">
              Toàn bộ {selectedCount} tệp hình ảnh đã chọn sẽ được xóa vĩnh viễn để giải phóng bộ nhớ. Lịch sử bài làm của người tham gia vẫn được giữ nguyên.
            </p>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-zinc-100 dark:border-zinc-800">
              <button
                type="button"
                disabled={isDeletingBatch}
                onClick={() => setIsBatchDeleteModalOpen(false)}
                className="px-4 py-2 rounded-xl bg-zinc-100 hover:bg-zinc-200 text-zinc-700 dark:bg-zinc-800 dark:hover:bg-zinc-700 dark:text-zinc-300 text-xs font-medium transition-colors"
              >
                Hủy bỏ
              </button>
              <button
                type="button"
                disabled={isDeletingBatch}
                onClick={handleBatchDelete}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-semibold shadow-sm shadow-rose-600/20 transition-all disabled:opacity-50"
              >
                {isDeletingBatch ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Trash2 className="w-3.5 h-3.5" />
                )}
                <span>Xóa {selectedCount} ảnh</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
