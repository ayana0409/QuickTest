'use client';

import Link from 'next/link';
import {
  Plus,
  BookOpen,
  Clock,
  Layers,
  FileEdit,
  Trash2,
  Copy,
  Check,
  Globe,
  Lock,
  RefreshCw,
  ChevronLeft,
  ChevronRight,
  AlertCircle,
  RotateCcw,
  Calendar,
  ShieldAlert,
  BarChart3,
  GraduationCap,
} from 'lucide-react';
import { TeacherExamsKpiAndFilters } from '@/components/teacher/exams/TeacherExamsKpiAndFilters';
import { TeacherExamModals } from '@/components/teacher/exams/TeacherExamModals';
import { useTeacherExamsList } from '@/hooks/useTeacherExamsList';
import { formatDateTime } from '@/lib/utils';

export default function TeacherExamsPage() {
  const {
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
  } = useTeacherExamsList();

  return (
    <div className="max-w-7xl mx-auto space-y-4 sm:space-y-6 pb-12">
      {/* 1. Header Toolbar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-white dark:bg-zinc-900 border border-zinc-200/80 dark:border-zinc-800 rounded-2xl p-4 sm:p-5 shadow-xs">
        <div>
          <h1 className="text-lg sm:text-xl font-bold tracking-tight text-zinc-900 dark:text-zinc-100 flex items-center gap-2.5">
            <GraduationCap className="w-5 h-5 text-indigo-600 dark:text-indigo-400" />
            Quản lý bộ câu hỏi
          </h1>
          <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1">
            Khởi tạo, xuất bản và theo dõi giám sát làm bài
          </p>
        </div>

        <div className="flex items-center gap-2 self-stretch sm:self-auto">
          <Link href="/teacher/grading" className="flex-1 sm:flex-initial">
            <button
              type="button"
              className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl border border-zinc-200 dark:border-zinc-800 hover:bg-zinc-100 dark:hover:bg-zinc-800 text-xs font-semibold text-zinc-700 dark:text-zinc-300 transition-colors cursor-pointer"
            >
              Chấm tự luận
            </button>
          </Link>
          <Link href="/teacher/exams/create" className="flex-1 sm:flex-initial">
            <button
              type="button"
              className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold shadow-xs hover:shadow transition-all cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Tạo bộ câu hỏi</span>
            </button>
          </Link>
        </div>
      </div>

      <TeacherExamsKpiAndFilters
        statusFilter={statusFilter}
        onStatusFilterChange={setStatusFilter}
        statusCounts={statusCounts}
        pageMeta={pageMeta}
        searchTerm={searchTerm}
        onSearchChange={setSearchTerm}
        onSearchKeyDown={handleSearchKeyDown}
        onClearSearch={handleClearSearch}
        isLoading={isLoading}
        onRefresh={() => {
          fetchExams(currentPage);
          fetchStatusCounts();
        }}
      />

      {/* 4. Main Exam Cards List */}
      {loadError ? (
        <div className="p-8 text-center rounded-2xl border border-rose-200 dark:border-rose-900/50 bg-rose-50/30 dark:bg-rose-950/20 space-y-3">
          <AlertCircle className="w-10 h-10 text-rose-500 mx-auto" />
          <h3 className="font-semibold text-rose-900 dark:text-rose-300 text-base">
            Không thể tải danh sách bộ câu hỏi
          </h3>
          <p className="text-xs text-rose-700 dark:text-rose-400 max-w-md mx-auto">
            {loadError}
          </p>
          <button
            type="button"
            onClick={() => fetchExams(currentPage)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 text-xs font-semibold"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Thử lại
          </button>
        </div>
      ) : isLoading ? (
        <div className="space-y-3">
          {[1, 2, 3, 4].map((i) => (
            <div
              key={i}
              className="p-4 sm:p-5 rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200/80 dark:border-zinc-800 animate-pulse flex flex-col md:flex-row md:items-center justify-between gap-4"
            >
              <div className="space-y-2.5 flex-1">
                <div className="h-5 bg-zinc-200 dark:bg-zinc-800 rounded-lg w-2/5" />
                <div className="flex gap-3">
                  <div className="h-3.5 bg-zinc-100 dark:bg-zinc-800/60 rounded w-16" />
                  <div className="h-3.5 bg-zinc-100 dark:bg-zinc-800/60 rounded w-28" />
                  <div className="h-3.5 bg-zinc-100 dark:bg-zinc-800/60 rounded w-20" />
                </div>
              </div>
              <div className="flex gap-2">
                <div className="h-8 bg-zinc-200 dark:bg-zinc-800 rounded-xl w-24" />
                <div className="h-8 bg-zinc-100 dark:bg-zinc-800 rounded-xl w-8" />
                <div className="h-8 bg-zinc-100 dark:bg-zinc-800 rounded-xl w-8" />
              </div>
            </div>
          ))}
        </div>
      ) : exams.length === 0 ? (
        <div className="p-12 sm:p-16 text-center bg-white dark:bg-zinc-900 rounded-2xl border border-zinc-200/80 dark:border-zinc-800 shadow-xs">
          <div className="w-12 h-12 rounded-2xl bg-indigo-50 dark:bg-indigo-950/40 text-indigo-600 dark:text-indigo-400 flex items-center justify-center mx-auto mb-3 border border-indigo-100 dark:border-indigo-900/60">
            <BookOpen className="w-6 h-6" />
          </div>
          <h3 className="font-bold text-base sm:text-lg text-zinc-900 dark:text-zinc-100 mb-1">
            {debouncedSearch || statusFilter !== 'ALL'
              ? 'Không có bộ câu hỏi phù hợp với bộ lọc'
              : 'Chưa có bộ câu hỏi nào'}
          </h3>
          <p className="text-xs text-zinc-500 dark:text-zinc-400 max-w-sm mx-auto mb-5">
            {debouncedSearch || statusFilter !== 'ALL'
              ? 'Thử thay đổi từ khóa tìm kiếm hoặc bấm tab "Tất cả" để xem toàn bộ.'
              : 'Bắt đầu tạo bộ câu hỏi đầu tiên để chia sẻ mã tham gia.'}
          </p>
          <Link href="/teacher/exams/create">
            <button
              type="button"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold transition-colors"
            >
              <Plus className="w-4 h-4" />
              <span>Tạo bộ câu hỏi mới</span>
            </button>
          </Link>
        </div>
      ) : (
        <div className="space-y-3">
          {exams.map((exam) => {
            const isDraft = exam.status === 'DRAFT';
            const isPublished = exam.status === 'PUBLISHED';
            const isClosed = exam.status === 'CLOSED';
            const isActionBusy = actionInProgressId === exam.id;

            return (
              <div
                key={exam.id}
                className="group p-4 sm:p-5 rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200/80 dark:border-zinc-800 hover:border-zinc-300 dark:hover:border-zinc-700 shadow-xs hover:shadow-md transition-all flex flex-col md:flex-row md:items-center justify-between gap-3 sm:gap-4"
              >
                <div className="space-y-2 flex-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    {isPublished && (
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400 border border-emerald-200/80 dark:border-emerald-900/60">
                        <span className="relative flex h-1.5 w-1.5">
                          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                          <span className="relative inline-flex rounded-full h-1.5 w-1.5 bg-emerald-500" />
                        </span>
                        Đang mở
                      </span>
                    )}

                    {isDraft && (
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-400 border border-amber-200/80 dark:border-amber-900/60">
                        <FileEdit className="w-3 h-3" />
                        Bản nháp
                      </span>
                    )}

                    {isClosed && (
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-400 border border-zinc-200/80 dark:border-zinc-700/80">
                        <Lock className="w-3 h-3" />
                        Đã đóng
                      </span>
                    )}

                    <button
                      type="button"
                      onClick={() => handleCopyCode(exam.accessCode)}
                      className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-lg bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 text-[11px] font-mono text-zinc-700 dark:text-zinc-300 border border-zinc-200/60 dark:border-zinc-700/60 transition-colors cursor-pointer"
                      title="Bấm để sao chép mã tham gia"
                    >
                      <span className="font-semibold text-indigo-600 dark:text-indigo-400">
                        {exam.accessCode}
                      </span>
                      {copiedCode === exam.accessCode ? (
                        <Check className="w-3 h-3 text-emerald-500" />
                      ) : (
                        <Copy className="w-3 h-3 text-zinc-400" />
                      )}
                    </button>
                  </div>

                  <h3 className="font-bold text-sm sm:text-base text-zinc-900 dark:text-zinc-100 line-clamp-1 group-hover:text-indigo-600 dark:group-hover:text-indigo-400 transition-colors">
                    <Link href={`/teacher/exams/${exam.id}/edit`}>
                      {exam.title}
                    </Link>
                  </h3>

                  <div className="flex flex-wrap items-center gap-3 sm:gap-4 text-xs text-zinc-500 dark:text-zinc-400">
                    <div className="flex items-center gap-1">
                      <Clock className="w-3.5 h-3.5 text-zinc-400" />
                      <span>{exam.durationMinutes}&apos;</span>
                    </div>
                    <div className="flex items-center gap-1">
                      <Layers className="w-3.5 h-3.5 text-zinc-400" />
                      <span>{exam.totalQuestions} câu • {exam.totalPoints}đ</span>
                    </div>
                    <div className="flex items-center gap-1 text-[11px] text-zinc-400">
                      <Calendar className="w-3.5 h-3.5" />
                      <span>{formatDateTime(exam.createdAt)}</span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center gap-1.5 pt-2 md:pt-0 border-t md:border-t-0 border-zinc-100 dark:border-zinc-800 shrink-0">
                  {isPublished && (
                    <Link href={`/teacher/exams/${exam.id}/proctoring?tab=live`}>
                      <button
                        type="button"
                        className="inline-flex items-center justify-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold shadow-xs hover:shadow transition-all cursor-pointer"
                        title="Mở phòng giám sát trực tiếp"
                      >
                        <ShieldAlert className="w-3.5 h-3.5" />
                        <span>Giám sát</span>
                      </button>
                    </Link>
                  )}

                  {isClosed && (
                    <Link href={`/teacher/exams/${exam.id}/proctoring?tab=attempts`}>
                      <button
                        type="button"
                        className="inline-flex items-center justify-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-zinc-900 hover:bg-zinc-800 dark:bg-zinc-100 dark:hover:bg-white text-white dark:text-zinc-900 text-xs font-semibold shadow-xs transition-all cursor-pointer"
                        title="Xem danh sách bài làm và kết quả"
                      >
                        <BarChart3 className="w-3.5 h-3.5" />
                        <span>Xem kết quả</span>
                      </button>
                    </Link>
                  )}

                  {isDraft && (
                    <button
                      type="button"
                      disabled={isActionBusy}
                      onClick={() => handlePublishExam(exam)}
                      className="inline-flex items-center justify-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold shadow-xs transition-all cursor-pointer disabled:opacity-60"
                      title="Xuất bản để bắt đầu nhận bài làm"
                    >
                      <Globe className="w-3.5 h-3.5" />
                      <span>Xuất bản</span>
                    </button>
                  )}

                  <Link href={`/teacher/exams/${exam.id}/edit`}>
                    <button
                      type="button"
                      className="w-8 h-8 rounded-xl bg-zinc-100 hover:bg-zinc-200 text-zinc-600 dark:bg-zinc-800 dark:hover:bg-zinc-700 dark:text-zinc-300 flex items-center justify-center transition-colors cursor-pointer"
                      title="Chỉnh sửa bộ câu hỏi"
                    >
                      <FileEdit className="w-3.5 h-3.5" />
                    </button>
                  </Link>

                  <button
                    type="button"
                    onClick={() => handleOpenDuplicateModal(exam)}
                    className="w-8 h-8 rounded-xl bg-zinc-100 hover:bg-zinc-200 text-zinc-600 dark:bg-zinc-800 dark:hover:bg-zinc-700 dark:text-zinc-300 flex items-center justify-center transition-colors cursor-pointer"
                    title="Nhân bản bộ câu hỏi này"
                  >
                    <Copy className="w-3.5 h-3.5" />
                  </button>

                  {isPublished && (
                    <button
                      type="button"
                      disabled={isActionBusy}
                      onClick={() => handleCloseExam(exam)}
                      className="w-8 h-8 rounded-xl bg-zinc-100 hover:bg-amber-100 text-zinc-600 hover:text-amber-700 dark:bg-zinc-800 dark:hover:bg-amber-950/40 dark:text-zinc-300 dark:hover:text-amber-400 flex items-center justify-center transition-colors cursor-pointer"
                      title="Đóng phòng làm bài"
                    >
                      <Lock className="w-3.5 h-3.5" />
                    </button>
                  )}

                  {isClosed && (
                    <button
                      type="button"
                      onClick={() => handleOpenRepublishModal(exam)}
                      className="w-8 h-8 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-600 dark:bg-emerald-950/40 dark:hover:bg-emerald-900/60 dark:text-emerald-400 flex items-center justify-center transition-colors cursor-pointer"
                      title="Mở lại bộ câu hỏi cho đợt làm bài mới"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                    </button>
                  )}

                  {isDraft && (
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(exam)}
                      className="w-8 h-8 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-600 dark:bg-rose-950/40 dark:hover:bg-rose-900/60 dark:text-rose-400 flex items-center justify-center transition-colors cursor-pointer"
                      title="Xóa bản nháp"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}

          {/* 5. Pagination Bar */}
          {pageMeta && pageMeta.totalPages > 1 && (
            <div className="flex items-center justify-between pt-3 px-2">
              <span className="text-xs text-zinc-500 font-mono">
                Trang {pageMeta.page + 1} / {pageMeta.totalPages} ({pageMeta.totalElements} bộ câu hỏi)
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={pageMeta.isFirst}
                  onClick={() => fetchExams(currentPage - 1)}
                  className="p-1.5 rounded-lg border border-zinc-200 dark:border-zinc-800 hover:bg-zinc-100 dark:hover:bg-zinc-800 disabled:opacity-40 transition-colors cursor-pointer"
                  title="Trang trước"
                >
                  <ChevronLeft className="w-4 h-4 text-zinc-600 dark:text-zinc-400" />
                </button>
                <button
                  type="button"
                  disabled={pageMeta.isLast}
                  onClick={() => fetchExams(currentPage + 1)}
                  className="p-1.5 rounded-lg border border-zinc-200 dark:border-zinc-800 hover:bg-zinc-100 dark:hover:bg-zinc-800 disabled:opacity-40 transition-colors cursor-pointer"
                  title="Trang sau"
                >
                  <ChevronRight className="w-4 h-4 text-zinc-600 dark:text-zinc-400" />
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      <TeacherExamModals
        deleteTarget={deleteTarget}
        onCloseDelete={() => setDeleteTarget(null)}
        isDeleting={isDeleting}
        onConfirmDelete={handleDeleteConfirm}
        republishTarget={republishTarget}
        onCloseRepublish={() => setRepublishTarget(null)}
        republishStartTime={republishStartTime}
        onRepublishStartTimeChange={setRepublishStartTime}
        republishEndTime={republishEndTime}
        onRepublishEndTimeChange={setRepublishEndTime}
        republishDuration={republishDuration}
        onRepublishDurationChange={setRepublishDuration}
        isRepublishing={isRepublishing}
        onConfirmRepublish={handleConfirmRepublish}
        duplicateTarget={duplicateTarget}
        onCloseDuplicate={() => setDuplicateTarget(null)}
        duplicateTitle={duplicateTitle}
        onDuplicateTitleChange={setDuplicateTitle}
        isDuplicating={isDuplicating}
        onConfirmDuplicate={handleConfirmDuplicate}
      />
    </div>
  );
}
