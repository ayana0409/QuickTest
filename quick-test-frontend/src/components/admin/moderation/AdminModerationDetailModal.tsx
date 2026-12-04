'use client';

import {
  RotateCcw,
  Trash2,
  AlertTriangle,
  X,
  ExternalLink,
  History,
  AlertCircle,
} from 'lucide-react';
import type { LightboxState, DeleteModalState } from '@/hooks/useAdminModeration';

interface AdminModerationDetailModalProps {
  lightbox: LightboxState;
  setLightbox: (state: LightboxState) => void;
  deleteModal: DeleteModalState;
  setDeleteModal: (state: DeleteModalState) => void;
  handleConfirmDelete: () => Promise<void>;
  showResetCursorModal: boolean;
  setShowResetCursorModal: (open: boolean) => void;
  isResettingCursor: boolean;
  handleConfirmResetCursor: () => Promise<void>;
}

/**
 * Lightbox preview, Delete confirmation, and Reset AI cursor modals
 * for Admin Content Moderation page.
 */
export function AdminModerationDetailModal({
  lightbox,
  setLightbox,
  deleteModal,
  setDeleteModal,
  handleConfirmDelete,
  showResetCursorModal,
  setShowResetCursorModal,
  isResettingCursor,
  handleConfirmResetCursor,
}: AdminModerationDetailModalProps) {
  return (
    <>
      {/* Image Lightbox Modal */}
      {lightbox.isOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-xs"
          onClick={() => setLightbox({ isOpen: false, imageUrl: '', title: '' })}
        >
          <div
            className="relative max-w-3xl max-h-[85vh] w-full flex flex-col items-center"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="w-full flex items-center justify-between text-white pb-2.5">
              <span className="text-xs sm:text-sm font-semibold truncate">{lightbox.title}</span>
              <div className="flex items-center gap-2">
                <a
                  href={lightbox.imageUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white transition-colors"
                  title="Mở ảnh gốc"
                >
                  <ExternalLink className="w-4 h-4" />
                </a>
                <button
                  onClick={() => setLightbox({ isOpen: false, imageUrl: '', title: '' })}
                  className="p-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white transition-colors"
                  title="Đóng"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="relative w-full max-h-[75vh] rounded-2xl overflow-hidden bg-black/90 border border-white/10 flex items-center justify-center p-2 shadow-2xl">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={lightbox.imageUrl}
                alt={lightbox.title}
                className="max-h-[70vh] max-w-full object-contain rounded-lg"
              />
            </div>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deleteModal.isOpen && deleteModal.question && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs"
          onClick={() => {
            if (!deleteModal.isDeleting) {
              setDeleteModal({ isOpen: false, question: null, isDeleting: false });
            }
          }}
        >
          <div
            className="relative w-full max-w-md rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 shadow-xl overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-5 border-b border-zinc-100 dark:border-zinc-800 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-rose-500/10 text-rose-600 flex items-center justify-center shrink-0">
                  <Trash2 className="w-4 h-4" />
                </div>
                <h3 className="text-sm sm:text-base font-bold text-zinc-900 dark:text-zinc-100">
                  Xác nhận xóa câu hỏi
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setDeleteModal({ isOpen: false, question: null, isDeleting: false })}
                disabled={deleteModal.isDeleting}
                className="p-1 rounded-lg text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-3">
              <p className="text-xs sm:text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed line-clamp-3">
                {deleteModal.question.content || '(Câu hỏi hình ảnh)'}
              </p>

              {deleteModal.question.attemptsCount > 0 ? (
                <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/20 border border-rose-200 dark:border-rose-900/40 text-xs text-rose-800 dark:text-rose-300 flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                  <span>
                    Câu hỏi đã có <strong>{deleteModal.question.attemptsCount}</strong> lượt làm bài. Khi xóa, các bài làm liên quan sẽ được tự động xử lý.
                  </span>
                </div>
              ) : (
                <div className="p-2.5 rounded-xl bg-amber-50 dark:bg-amber-950/20 text-xs text-amber-700 dark:text-amber-300 flex items-center gap-2">
                  <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                  <span>Câu hỏi sẽ bị xóa vĩnh viễn khỏi ngân hàng câu hỏi.</span>
                </div>
              )}
            </div>

            <div className="p-4 bg-zinc-50 dark:bg-zinc-800/50 border-t border-zinc-100 dark:border-zinc-800 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeleteModal({ isOpen: false, question: null, isDeleting: false })}
                disabled={deleteModal.isDeleting}
                className="px-4 py-2 rounded-xl text-xs font-medium bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-700 text-zinc-700 dark:text-zinc-300 hover:bg-zinc-50"
              >
                Hủy
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                disabled={deleteModal.isDeleting}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold bg-rose-600 hover:bg-rose-500 text-white shadow-xs disabled:opacity-60"
              >
                {deleteModal.isDeleting ? (
                  <>
                    <RotateCcw className="w-3.5 h-3.5 animate-spin" />
                    <span>Đang xóa...</span>
                  </>
                ) : (
                  <>
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>Xóa câu hỏi</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Reset AI Cursor Modal */}
      {showResetCursorModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs">
          <div className="relative w-full max-w-md rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 shadow-xl p-5 space-y-4">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-amber-500/10 text-amber-600 flex items-center justify-center shrink-0">
                <History className="w-4 h-4" />
              </div>
              <h3 className="text-sm sm:text-base font-bold text-zinc-900 dark:text-zinc-100">
                Duyệt lại toàn bộ câu hỏi
              </h3>
            </div>

            <p className="text-xs sm:text-sm text-zinc-600 dark:text-zinc-400 leading-relaxed">
              Hệ thống sẽ quét lại toàn bộ ngân hàng câu hỏi thay vì chỉ quét các câu hỏi mới thêm để bảo đảm mọi nội dung đều tuân thủ quy định.
            </p>

            <div className="flex items-center justify-end gap-2 pt-1 border-t border-zinc-100 dark:border-zinc-800">
              <button
                type="button"
                onClick={() => setShowResetCursorModal(false)}
                disabled={isResettingCursor}
                className="px-4 py-2 rounded-xl text-xs font-medium border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-zinc-700 dark:text-zinc-300 hover:bg-zinc-50"
              >
                Hủy
              </button>
              <button
                type="button"
                onClick={handleConfirmResetCursor}
                disabled={isResettingCursor}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold bg-amber-600 hover:bg-amber-500 text-white shadow-xs disabled:opacity-60"
              >
                {isResettingCursor ? (
                  <>
                    <RotateCcw className="w-3.5 h-3.5 animate-spin" />
                    <span>Đang đặt lại...</span>
                  </>
                ) : (
                  <>
                    <History className="w-3.5 h-3.5" />
                    <span>Xác nhận</span>
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
