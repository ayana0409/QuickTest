'use client';

import { Calendar, Clock, Copy, Layers, RotateCcw, Trash2, X } from 'lucide-react';
import type { ExamDetailResponse } from '@/types/exam';

interface ExamEditorModalsProps {
  exam: ExamDetailResponse;
  isDeleteModalOpen: boolean;
  onCloseDelete: () => void;
  isDeleting: boolean;
  onConfirmDelete: () => void;
  isRepublishModalOpen: boolean;
  onCloseRepublish: () => void;
  republishStartTime: string;
  onRepublishStartTimeChange: (val: string) => void;
  republishEndTime: string;
  onRepublishEndTimeChange: (val: string) => void;
  republishDuration: number;
  onRepublishDurationChange: (val: number) => void;
  isRepublishing: boolean;
  onConfirmRepublish: () => void;
  isDuplicateModalOpen: boolean;
  onCloseDuplicate: () => void;
  duplicateTitle: string;
  onDuplicateTitleChange: (val: string) => void;
  isDuplicating: boolean;
  onConfirmDuplicate: () => void;
}

/**
 * Renders the Delete Draft, Republish Closed Exam, and Duplicate Exam modals
 * for the Teacher Exam Editor page.
 */
export function ExamEditorModals({
  exam,
  isDeleteModalOpen,
  onCloseDelete,
  isDeleting,
  onConfirmDelete,
  isRepublishModalOpen,
  onCloseRepublish,
  republishStartTime,
  onRepublishStartTimeChange,
  republishEndTime,
  onRepublishEndTimeChange,
  republishDuration,
  onRepublishDurationChange,
  isRepublishing,
  onConfirmRepublish,
  isDuplicateModalOpen,
  onCloseDuplicate,
  duplicateTitle,
  onDuplicateTitleChange,
  isDuplicating,
  onConfirmDuplicate,
}: ExamEditorModalsProps) {
  return (
    <>
      {/* 1. Delete Confirmation Modal */}
      {isDeleteModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/75 backdrop-blur-xs animate-in fade-in duration-200">
          <div className="relative w-full max-w-md bg-white dark:bg-zinc-900 border border-zinc-200/80 dark:border-zinc-800 rounded-2xl overflow-hidden shadow-2xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-rose-500/10 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0">
                  <Trash2 className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm sm:text-base font-bold text-zinc-900 dark:text-zinc-100">
                    Xóa bộ câu hỏi bản nháp
                  </h3>
                  <p className="text-[11px] text-zinc-400">
                    Hành động này không thể hoàn tác
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onCloseDelete}
                className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-3.5 rounded-xl bg-zinc-50 dark:bg-zinc-800/40 border border-zinc-200/60 dark:border-zinc-800 text-xs space-y-1">
              <span className="text-[11px] text-zinc-400 block">Bộ câu hỏi sẽ bị xóa vĩnh viễn:</span>
              <p className="font-semibold text-zinc-900 dark:text-zinc-100">
                {exam.title}
              </p>
              <p className="text-[11px] text-zinc-500 font-mono">
                Mã tham gia: {exam.accessCode} • {exam.totalQuestions} câu hỏi • {exam.durationMinutes} phút
              </p>
            </div>

            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              Chỉ những bộ câu hỏi ở trạng thái <strong>Bản nháp</strong> mới có thể xóa. Toàn bộ câu hỏi và cài đặt liên quan sẽ bị xóa vĩnh viễn khỏi hệ thống.
            </p>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-zinc-100 dark:border-zinc-800">
              <button
                type="button"
                onClick={onCloseDelete}
                disabled={isDeleting}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
              >
                Hủy
              </button>
              <button
                type="button"
                disabled={isDeleting}
                onClick={onConfirmDelete}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 disabled:opacity-60 text-white text-xs font-semibold shadow-xs transition-colors cursor-pointer"
              >
                {isDeleting ? 'Đang xóa...' : 'Xác nhận xóa'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 2. Republish Closed Exam Modal */}
      {isRepublishModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/75 backdrop-blur-xs animate-in fade-in duration-200">
          <div className="relative w-full max-w-lg bg-white dark:bg-zinc-900 border border-zinc-200/80 dark:border-zinc-800 rounded-2xl overflow-hidden shadow-2xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                  <RotateCcw className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm sm:text-base font-bold text-zinc-900 dark:text-zinc-100">
                    Mở lại đợt làm bài mới
                  </h3>
                  <p className="text-[11px] text-zinc-400">
                    Mã tham gia: <strong className="text-indigo-600 dark:text-indigo-400 font-mono">{exam.accessCode}</strong>
                  </p>
                </div>
              </div>
              <button
                type="button"
                disabled={isRepublishing}
                onClick={onCloseRepublish}
                className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400 mb-1.5 flex items-center gap-1.5">
                  <Calendar className="w-3.5 h-3.5 text-emerald-500" />
                  Thời gian mở phòng (Bắt đầu)
                </label>
                <input
                  type="datetime-local"
                  value={republishStartTime}
                  onChange={(e) => onRepublishStartTimeChange(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-xs sm:text-sm focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400 mb-1.5 flex items-center gap-1.5">
                  <Calendar className="w-3.5 h-3.5 text-rose-500" />
                  Thời gian đóng phòng mới (Hạn chót) *
                </label>
                <input
                  type="datetime-local"
                  value={republishEndTime}
                  onChange={(e) => onRepublishEndTimeChange(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-xs sm:text-sm focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                />
                <p className="text-[11px] text-zinc-500 dark:text-zinc-400 mt-1">
                  Lưu ý: Thời gian kết thúc phải ở tương lai để hệ thống không tự động đóng phòng làm bài.
                </p>
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400 mb-1.5 flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5 text-indigo-500" />
                  Thời lượng làm bài (Phút)
                </label>
                <input
                  type="number"
                  min={1}
                  value={republishDuration}
                  onChange={(e) => onRepublishDurationChange(Number(e.target.value))}
                  className="w-full px-3 py-2 rounded-xl border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-xs sm:text-sm focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-zinc-100 dark:border-zinc-800">
              <button
                type="button"
                disabled={isRepublishing}
                onClick={onCloseRepublish}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
              >
                Hủy
              </button>
              <button
                type="button"
                disabled={isRepublishing}
                onClick={onConfirmRepublish}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-60 text-white text-xs font-semibold shadow-xs transition-colors cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>{isRepublishing ? 'Đang mở lại...' : 'Xác nhận mở lại'}</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 3. Duplicate Exam Modal */}
      {isDuplicateModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/75 backdrop-blur-xs animate-in fade-in duration-200">
          <div className="relative w-full max-w-md bg-white dark:bg-zinc-900 border border-zinc-200/80 dark:border-zinc-800 rounded-2xl overflow-hidden shadow-2xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0">
                  <Copy className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm sm:text-base font-bold text-zinc-900 dark:text-zinc-100">
                    Nhân bản bộ câu hỏi
                  </h3>
                  <p className="text-[11px] text-zinc-400">
                    Tạo bản nháp mới từ bộ câu hỏi hiện tại
                  </p>
                </div>
              </div>
              <button
                type="button"
                disabled={isDuplicating}
                onClick={onCloseDuplicate}
                className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-4">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400 mb-1.5">
                  Tên bộ câu hỏi bản sao *
                </label>
                <input
                  type="text"
                  value={duplicateTitle}
                  onChange={(e) => onDuplicateTitleChange(e.target.value)}
                  placeholder="Nhập tên bộ câu hỏi mới..."
                  className="w-full px-3 py-2 rounded-xl border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-xs sm:text-sm focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                  disabled={isDuplicating}
                />
              </div>

              <div className="p-3.5 rounded-xl bg-indigo-50/70 dark:bg-indigo-950/30 border border-indigo-200/60 dark:border-indigo-800/60 text-xs text-indigo-700 dark:text-indigo-300 space-y-1.5">
                <p className="font-semibold flex items-center gap-1.5">
                  <Layers className="w-3.5 h-3.5" />
                  Cơ chế nhân bản bộ câu hỏi:
                </p>
                <ul className="list-disc list-inside space-y-1 text-[11px] opacity-90">
                  <li>Mã tham gia mới ngẫu nhiên, trạng thái <strong>Bản nháp</strong>.</li>
                  <li>Sao chép toàn bộ câu hỏi trắc nghiệm, tự luận và các đáp án.</li>
                  <li>Kế thừa đầy đủ các cài đặt thời gian và cấu hình giám sát AI.</li>
                </ul>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-zinc-100 dark:border-zinc-800">
              <button
                type="button"
                disabled={isDuplicating}
                onClick={onCloseDuplicate}
                className="px-4 py-2 rounded-xl text-xs font-semibold text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
              >
                Hủy
              </button>
              <button
                type="button"
                disabled={isDuplicating || !duplicateTitle.trim()}
                onClick={onConfirmDuplicate}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 disabled:opacity-60 text-white text-xs font-semibold shadow-xs transition-colors cursor-pointer"
              >
                <Copy className="w-3.5 h-3.5" />
                <span>{isDuplicating ? 'Đang tạo bản sao...' : 'Xác nhận nhân bản'}</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
