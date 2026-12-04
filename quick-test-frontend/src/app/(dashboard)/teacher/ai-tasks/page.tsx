'use client';

import Link from 'next/link';
import {
  Sparkles,
  Clock,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Trash2,
  RefreshCw,
  ArrowRight,
  BookOpen,
  Award,
  X,
  Loader2,
} from 'lucide-react';
import { Button } from '@/components/common/Button';
import { AiTasksMetricsAndFilters } from '@/components/teacher/ai-tasks/AiTasksMetricsAndFilters';
import { AiTaskDetailModal } from '@/components/teacher/ai-tasks/AiTaskDetailModal';
import { useTeacherAiTasks } from '@/hooks/useTeacherAiTasks';
import { formatDateTime, cn } from '@/lib/utils';

export default function TeacherAiTasksPage() {
  const {
    filteredTasks,
    isLoading,
    isRefreshing,
    loadError,
    hasActiveTasks,
    typeFilter,
    setTypeFilter,
    statusFilter,
    setStatusFilter,
    searchQuery,
    setSearchQuery,
    cancellingTaskId,
    deletingTaskId,
    confirmModalState,
    setConfirmModalState,
    reviewTask,
    setReviewTask,
    reviewQuestions,
    selectedQuestionIndices,
    expandedIndices,
    editingIndex,
    setEditingIndex,
    editedContent,
    setEditedContent,
    isLoadingDetail,
    teacherExams,
    selectedExamId,
    setSelectedExamId,
    isCommitting,
    isExamPickerOpen,
    setIsExamPickerOpen,
    examSearchQuery,
    examPage,
    setExamPage,
    totalCount,
    activeCount,
    completedCount,
    failedCount,
    totalSelectedPoints,
    filteredTeacherExams,
    totalExamPages,
    pagedTeacherExams,
    selectedExam,
    fetchTasks,
    handleCancelTask,
    handleDeleteTask,
    handleOpenReview,
    toggleQuestionSelection,
    toggleSelectAll,
    toggleQuestionExpand,
    startEditingQuestion,
    saveEditedQuestion,
    handleCommitQuestions,
    handleExamSearchChange,
  } = useTeacherAiTasks();

  return (
    <div className="min-h-[100dvh] space-y-6 sm:space-y-8 pb-16">
      {/* Top Header & Action Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 sm:gap-4">
        <div>
          <div className="flex items-center gap-2 mb-1.5 flex-wrap">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 border border-indigo-200/80 dark:border-indigo-800/60 shadow-2xs">
              <Sparkles className="w-3 h-3 text-indigo-500 animate-pulse" />
              Trợ lý AI tự động
            </span>
            {hasActiveTasks && (
              <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[11px] font-medium bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-200/60 dark:border-emerald-800/40">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-ping" />
                Đang xử lý
              </span>
            )}
          </div>
          <h1 className="text-xl sm:text-2xl md:text-3xl font-extrabold tracking-tight text-zinc-900 dark:text-zinc-100">
            Tác vụ AI Tự động
          </h1>
          <p className="text-xs sm:text-sm text-zinc-500 dark:text-zinc-400 mt-1 max-w-2xl leading-relaxed">
            Theo dõi tiến trình soạn đề từ tài liệu và chấm thi tự luận tự động bằng mô hình AI.
          </p>
        </div>

        {/* Action Controls: Compact Refresh Icon Button + Primary CTA */}
        <div className="flex items-center gap-2 sm:gap-3 shrink-0">
          <button
            type="button"
            onClick={() => fetchTasks(false)}
            disabled={isRefreshing}
            className="w-9 h-9 rounded-xl border border-zinc-200 dark:border-zinc-800 hover:bg-zinc-100 dark:hover:bg-zinc-800 flex items-center justify-center transition-colors cursor-pointer disabled:opacity-60"
            title="Làm mới danh sách"
          >
            <RefreshCw className={cn('w-4 h-4 text-zinc-600 dark:text-zinc-400', isRefreshing && 'animate-spin text-indigo-600')} />
          </button>

          <Link href="/teacher/exams">
            <Button
              variant="primary"
              size="sm"
              className="flex items-center gap-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white shadow-xs font-semibold text-xs sm:text-sm h-9 px-3.5"
            >
              <BookOpen className="w-4 h-4" />
              <span className="hidden sm:inline">Quản lý</span> bộ câu hỏi
            </Button>
          </Link>
        </div>
      </div>

      <AiTasksMetricsAndFilters
        totalCount={totalCount}
        activeCount={activeCount}
        completedCount={completedCount}
        failedCount={failedCount}
        typeFilter={typeFilter}
        onTypeFilterChange={setTypeFilter}
        statusFilter={statusFilter}
        onStatusFilterChange={setStatusFilter}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
      />

      {/* Task List Section */}
      {isLoading ? (
        <div className="py-20 flex flex-col items-center justify-center text-center">
          <Loader2 className="w-9 h-9 text-indigo-600 animate-spin mb-3" />
          <p className="text-xs sm:text-sm font-medium text-zinc-600 dark:text-zinc-400">
            Đang tải danh sách tác vụ AI...
          </p>
        </div>
      ) : loadError ? (
        <div className="p-6 rounded-2xl bg-rose-500/10 border border-rose-500/20 text-center space-y-3">
          <AlertTriangle className="w-8 h-8 text-rose-500 mx-auto" />
          <p className="text-sm font-medium text-rose-600 dark:text-rose-400">{loadError}</p>
          <Button
            variant="outline"
            size="sm"
            onClick={() => fetchTasks(false)}
            className="rounded-xl text-xs"
          >
            Thử lại
          </Button>
        </div>
      ) : filteredTasks.length === 0 ? (
        <div className="py-16 px-4 rounded-2xl border border-dashed border-zinc-200 dark:border-zinc-800 text-center bg-white/50 dark:bg-zinc-900/50">
          <div className="w-12 h-12 rounded-2xl bg-zinc-100 dark:bg-zinc-800 mx-auto flex items-center justify-center text-zinc-400 mb-3">
            <Sparkles className="w-6 h-6" />
          </div>
          <h3 className="text-sm sm:text-base font-bold text-zinc-900 dark:text-zinc-100">
            Chưa có tác vụ AI nào
          </h3>
          <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-1 max-w-md mx-auto leading-relaxed">
            {searchQuery || typeFilter !== 'ALL' || statusFilter !== 'ALL'
              ? 'Không tìm thấy tác vụ phù hợp với bộ lọc hiện tại. Thử bỏ bộ lọc để xem toàn bộ tác vụ.'
              : 'Khi bạn tạo câu hỏi từ tài liệu hoặc khởi chạy chấm tự luận tự động, các tác vụ sẽ cập nhật trực tiếp tại đây.'}
          </p>
          {(searchQuery || typeFilter !== 'ALL' || statusFilter !== 'ALL') && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setTypeFilter('ALL');
                setStatusFilter('ALL');
                setSearchQuery('');
              }}
              className="mt-4 rounded-xl text-xs"
            >
              Xóa bộ lọc
            </Button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3.5 sm:gap-4">
          {filteredTasks.map((task) => {
            const isQuizGen = task.type === 'AI_QUIZ_GEN';
            const isGrading = task.type === 'AI_GRADING';
            const isProcessing = task.status === 'PROCESSING';
            const isQueued = task.status === 'QUEUED';
            const isCompleted = task.status === 'COMPLETED';
            const isFailed = task.status === 'FAILED';
            const isCancelled = task.status === 'CANCELLED';

            return (
              <div
                key={task.taskId}
                className="group rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200/80 dark:border-zinc-800 p-4 sm:p-5 shadow-2xs hover:border-zinc-300 dark:hover:border-zinc-700 transition-all space-y-3.5"
              >
                {/* Task Header: Badges & Timestamp */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div className="flex items-center gap-2 flex-wrap">
                    {isQuizGen ? (
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-purple-500/10 text-purple-700 dark:text-purple-300 border border-purple-200/70 dark:border-purple-800/50">
                        <Sparkles className="w-3 h-3 text-purple-500" />
                        Soạn đề từ tài liệu
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-amber-500/10 text-amber-700 dark:text-amber-300 border border-amber-200/70 dark:border-amber-800/50">
                        <Award className="w-3 h-3 text-amber-500" />
                        Chấm thi tự luận
                      </span>
                    )}

                    {isQueued && (
                      <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-xs font-semibold bg-amber-50 dark:bg-amber-950/40 text-amber-600 dark:text-amber-400 border border-amber-200 dark:border-amber-800">
                        <Clock className="w-3 h-3 animate-spin" />
                        Đang chờ xử lý
                      </span>
                    )}
                    {isProcessing && (
                      <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-xs font-semibold bg-indigo-50 dark:bg-indigo-950/40 text-indigo-600 dark:text-indigo-400 border border-indigo-200 dark:border-indigo-800">
                        <span className="w-1.5 h-1.5 rounded-full bg-indigo-600 animate-ping" />
                        Đang xử lý ({task.progressPercent}%)
                      </span>
                    )}
                    {isCompleted && (
                      <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-xs font-semibold bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 border border-emerald-200 dark:border-emerald-800">
                        <CheckCircle2 className="w-3 h-3" />
                        Hoàn thành
                      </span>
                    )}
                    {isFailed && (
                      <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-xs font-semibold bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400 border border-rose-200 dark:border-rose-800">
                        <XCircle className="w-3 h-3" />
                        Thất bại
                      </span>
                    )}
                    {isCancelled && (
                      <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-xs font-semibold bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-400 border border-zinc-200 dark:border-zinc-700">
                        <X className="w-3 h-3" />
                        Đã hủy
                      </span>
                    )}
                  </div>

                  <div className="text-[11px] sm:text-xs text-zinc-400 font-mono flex items-center gap-1.5">
                    <Clock className="w-3 h-3 text-zinc-400" />
                    <span>{formatDateTime(task.createdAt)}</span>
                  </div>
                </div>

                {/* Task Body: Title & Meta */}
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                  <div className="space-y-1">
                    <h4 className="text-sm sm:text-base font-bold text-zinc-900 dark:text-zinc-100">
                      {task.title || 'Tác vụ AI không tên'}
                    </h4>
                    {task.targetExamTitle && (
                      <p className="text-xs text-zinc-500 dark:text-zinc-400 flex items-center gap-1.5">
                        <BookOpen className="w-3.5 h-3.5 text-zinc-400" />
                        Bộ câu hỏi đích:{' '}
                        <span className="font-semibold text-zinc-700 dark:text-zinc-300">
                          {task.targetExamTitle}
                        </span>
                      </p>
                    )}
                  </div>

                  <div className="sm:text-right shrink-0">
                    <span className="text-base sm:text-lg font-black text-zinc-900 dark:text-zinc-100">
                      {isCompleted
                        ? `${task.totalItems} ${isQuizGen ? 'câu hỏi' : 'bài làm'}`
                        : `${task.processedItems} / ${task.totalItems} ${isQuizGen ? 'câu hỏi' : 'bài làm'}`}
                    </span>
                    <span className="text-[11px] text-zinc-400 font-medium block">
                      {isCompleted ? 'Đã hoàn tất trọn vẹn' : `Tiến độ: ${task.progressPercent}%`}
                    </span>
                  </div>
                </div>

                {(isProcessing || isQueued) && (
                  <div className="space-y-1.5 bg-zinc-50 dark:bg-zinc-800/40 p-2.5 rounded-xl border border-zinc-200/60 dark:border-zinc-800/60">
                    <div className="w-full h-1.5 rounded-full bg-zinc-200 dark:bg-zinc-700 overflow-hidden">
                      <div
                        className="h-full bg-gradient-to-r from-indigo-500 to-purple-600 rounded-full transition-all duration-500 ease-out"
                        style={{ width: `${Math.max(5, task.progressPercent)}%` }}
                      />
                    </div>
                    <p className="text-[11px] sm:text-xs text-indigo-600 dark:text-indigo-400 font-medium flex items-center gap-1.5">
                      <Loader2 className="w-3 h-3 animate-spin shrink-0" />
                      <span className="truncate">{task.currentStep || 'Hệ thống đang chuẩn bị nội dung...'}</span>
                    </p>
                  </div>
                )}

                {isFailed && task.errorMessage && (
                  <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900/40 text-xs text-rose-700 dark:text-rose-300 flex items-start gap-2">
                    <AlertTriangle className="w-4 h-4 text-rose-500 shrink-0 mt-0.5" />
                    <div>
                      <span className="font-semibold block">Chi tiết lỗi:</span>
                      <p className="mt-0.5 leading-relaxed">{task.errorMessage}</p>
                    </div>
                  </div>
                )}

                {/* Card Action Bar */}
                <div className="pt-2 border-t border-zinc-100 dark:border-zinc-800 flex items-center justify-between gap-2">
                  <div className="text-[11px] text-zinc-400 font-mono">
                    #{task.taskId.substring(0, 8)}
                  </div>

                  <div className="flex items-center gap-2">
                    {(isQueued || isProcessing) && (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() =>
                          setConfirmModalState({
                            isOpen: true,
                            type: 'cancel',
                            taskId: task.taskId,
                            title: task.title || 'Tác vụ AI',
                          })
                        }
                        disabled={cancellingTaskId === task.taskId}
                        className="text-xs text-rose-600 hover:text-rose-700 hover:bg-rose-50 border-rose-200 dark:border-rose-900/50 rounded-xl h-8 px-2.5"
                      >
                        <X className="w-3.5 h-3.5 mr-1" />
                        Hủy
                      </Button>
                    )}

                    {isGrading && isCompleted && task.targetExamId && (
                      <Link href={`/teacher/grading/exams/${task.targetExamId}`}>
                        <Button
                          variant="primary"
                          size="sm"
                          className="text-xs bg-amber-600 hover:bg-amber-700 text-white rounded-xl shadow-2xs flex items-center gap-1.5 h-8 px-3"
                        >
                          <Award className="w-3.5 h-3.5" />
                          Xem kết quả
                          <ArrowRight className="w-3.5 h-3.5" />
                        </Button>
                      </Link>
                    )}

                    {isQuizGen && isCompleted && (
                      <Button
                        variant="primary"
                        size="sm"
                        onClick={() => handleOpenReview(task)}
                        className="text-xs bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl shadow-2xs flex items-center gap-1.5 font-semibold h-8 px-3"
                      >
                        <Sparkles className="w-3.5 h-3.5" />
                        Duyệt câu hỏi ({task.totalItems})
                        <ArrowRight className="w-3.5 h-3.5" />
                      </Button>
                    )}

                    {(isCompleted || isFailed || isCancelled) && (
                      <button
                        type="button"
                        onClick={() =>
                          setConfirmModalState({
                            isOpen: true,
                            type: 'delete',
                            taskId: task.taskId,
                            title: task.title || 'Tác vụ AI',
                          })
                        }
                        disabled={deletingTaskId === task.taskId}
                        className="w-8 h-8 rounded-xl border border-zinc-200 dark:border-zinc-800 text-zinc-400 hover:text-rose-600 hover:border-rose-200 dark:hover:border-rose-900 hover:bg-rose-50/50 dark:hover:bg-rose-950/20 flex items-center justify-center transition-colors cursor-pointer"
                        title="Xóa tác vụ khỏi danh sách"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <AiTaskDetailModal
        reviewTask={reviewTask}
        onCloseReview={() => setReviewTask(null)}
        isLoadingDetail={isLoadingDetail}
        reviewQuestions={reviewQuestions}
        selectedQuestionIndices={selectedQuestionIndices}
        expandedIndices={expandedIndices}
        editingIndex={editingIndex}
        editedContent={editedContent}
        onEditedContentChange={setEditedContent}
        onCancelEdit={() => setEditingIndex(null)}
        onStartEdit={startEditingQuestion}
        onSaveEdit={saveEditedQuestion}
        onToggleSelect={toggleQuestionSelection}
        onToggleSelectAll={toggleSelectAll}
        onToggleExpand={toggleQuestionExpand}
        totalSelectedPoints={totalSelectedPoints}
        teacherExams={teacherExams}
        filteredTeacherExams={filteredTeacherExams}
        pagedTeacherExams={pagedTeacherExams}
        selectedExamId={selectedExamId}
        selectedExam={selectedExam}
        onSelectExamId={setSelectedExamId}
        isExamPickerOpen={isExamPickerOpen}
        onToggleExamPicker={setIsExamPickerOpen}
        examSearchQuery={examSearchQuery}
        onExamSearchChange={handleExamSearchChange}
        examPage={examPage}
        totalExamPages={totalExamPages}
        onExamPageChange={setExamPage}
        isCommitting={isCommitting}
        onCommitQuestions={handleCommitQuestions}
        confirmModalState={confirmModalState}
        onCloseConfirm={() => setConfirmModalState(null)}
        cancellingTaskId={cancellingTaskId}
        deletingTaskId={deletingTaskId}
        onConfirmAction={(state) => {
          if (state.type === 'cancel') {
            handleCancelTask(state.taskId);
          } else {
            handleDeleteTask(state.taskId);
          }
        }}
      />
    </div>
  );
}
