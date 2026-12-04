'use client';

import Link from 'next/link';
import {
  ArrowLeft,
  Clock,
  Copy,
  Check,
  Globe,
  Lock,
  Trash2,
  Settings,
  Layers,
  AlertTriangle,
  Info,
  RotateCcw,
  ShieldCheck,
} from 'lucide-react';
import { Button } from '@/components/common/Button';
import { Badge } from '@/components/common/Badge';
import { QuestionBuilder } from '@/components/exam/QuestionBuilder';
import { ExamSettingsForm } from '@/components/teacher/exams/ExamSettingsForm';
import { ExamEditorModals } from '@/components/teacher/exams/ExamEditorModals';
import { useTeacherExamEditor } from '@/hooks/useTeacherExamEditor';

export default function EditExamPage() {
  const {
    exam,
    isLoading,
    activeTab,
    setActiveTab,
    isCopied,
    isPublishing,
    isClosing,
    isSavingSettings,
    isDeleteModalOpen,
    setIsDeleteModalOpen,
    isDeleting,
    isRepublishModalOpen,
    setIsRepublishModalOpen,
    republishStartTime,
    setRepublishStartTime,
    republishEndTime,
    setRepublishEndTime,
    republishDuration,
    setRepublishDuration,
    isRepublishing,
    isDuplicateModalOpen,
    setIsDuplicateModalOpen,
    duplicateTitle,
    setDuplicateTitle,
    isDuplicating,
    form,
    isProctoringSettingEnabled,
    fetchExamDetail,
    handleCopyAccessCode,
    handlePublish,
    handleClose,
    handleDeleteExam,
    handleOpenRepublishModal,
    handleConfirmRepublish,
    handleOpenDuplicateModal,
    handleConfirmDuplicate,
    onSaveSettings,
  } = useTeacherExamEditor();

  if (isLoading) {
    return (
      <div className="max-w-6xl mx-auto py-16 space-y-4 text-center">
        <div className="w-10 h-10 border-2 border-indigo-600 border-t-transparent rounded-full animate-spin mx-auto" />
        <p className="text-sm text-zinc-500">Đang tải chi tiết bộ câu hỏi...</p>
      </div>
    );
  }

  if (!exam) {
    return (
      <div className="max-w-xl mx-auto py-16 text-center space-y-4">
        <AlertTriangle className="w-12 h-12 text-amber-500 mx-auto" />
        <h2 className="text-lg font-bold text-zinc-900 dark:text-zinc-100">
          Không tìm thấy bộ câu hỏi
        </h2>
        <p className="text-sm text-zinc-500">
          Bộ câu hỏi không tồn tại hoặc bạn không có quyền truy cập.
        </p>
        <Link href="/teacher/exams">
          <Button variant="outline">Quay lại danh sách</Button>
        </Link>
      </div>
    );
  }

  const isDraft = exam.status === 'DRAFT';
  const isPublished = exam.status === 'PUBLISHED';
  const isClosed = exam.status === 'CLOSED';

  return (
    <div className="max-w-6xl mx-auto space-y-6 pb-16">
      {/* Top Breadcrumbs and Action Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3.5 p-4 sm:p-5 rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200/80 dark:border-zinc-800 shadow-xs">
        <div className="space-y-1.5 min-w-0">
          <div className="flex items-center gap-2 text-xs text-zinc-500">
            <Link
              href="/teacher/exams"
              className="flex items-center gap-1 hover:text-zinc-900 dark:hover:text-zinc-200 transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Quản lý bộ câu hỏi</span>
            </Link>
            <span>/</span>
            <span className="font-medium text-zinc-700 dark:text-zinc-300 truncate max-w-[200px]">
              {exam.title}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-lg sm:text-xl font-bold tracking-tight text-zinc-900 dark:text-zinc-100 truncate">
              {exam.title}
            </h1>
            <Badge variant={exam.status} size="sm" dot>
              {exam.status === 'PUBLISHED'
                ? 'Đang mở'
                : exam.status === 'CLOSED'
                  ? 'Đã đóng'
                  : 'Bản nháp'}
            </Badge>

            <button
              type="button"
              onClick={handleCopyAccessCode}
              className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-lg bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 text-[11px] font-mono text-zinc-700 dark:text-zinc-300 border border-zinc-200/60 dark:border-zinc-700/60 transition-colors cursor-pointer"
              title="Sao chép mã tham gia"
            >
              <span className="font-semibold text-indigo-600 dark:text-indigo-400">{exam.accessCode}</span>
              {isCopied ? <Check className="w-3 h-3 text-emerald-500" /> : <Copy className="w-3 h-3 text-zinc-400" />}
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-3 text-xs text-zinc-500 dark:text-zinc-400 pt-0.5">
            <div className="flex items-center gap-1">
              <Clock className="w-3.5 h-3.5 text-zinc-400" />
              <span>{exam.durationMinutes}&apos;</span>
            </div>
            <div className="flex items-center gap-1">
              <Layers className="w-3.5 h-3.5 text-zinc-400" />
              <span>{exam.totalQuestions} câu hỏi • {exam.totalPoints}đ</span>
            </div>
            {exam.isProctoringEnabled && (
              <span className="inline-flex items-center gap-1 text-[11px] text-emerald-600 dark:text-emerald-400 font-medium">
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>Giám sát AI bật</span>
              </span>
            )}
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex items-center gap-1.5 shrink-0 pt-2 md:pt-0 border-t md:border-t-0 border-zinc-100 dark:border-zinc-800">
          {isPublished && (
            <Link href={`/teacher/exams/${exam.id}/proctoring`}>
              <button
                type="button"
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-semibold shadow-xs transition-colors cursor-pointer"
                title="Mở phòng giám sát trực tiếp"
              >
                <ShieldCheck className="w-3.5 h-3.5" />
                <span>Phòng giám sát</span>
              </button>
            </Link>
          )}

          {isDraft && (
            <button
              type="button"
              disabled={isPublishing}
              onClick={handlePublish}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 disabled:opacity-60 text-white text-xs font-semibold shadow-xs transition-colors cursor-pointer"
            >
              <Globe className="w-3.5 h-3.5" />
              <span>Xuất bản</span>
            </button>
          )}

          {isClosed && (
            <button
              type="button"
              onClick={handleOpenRepublishModal}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold shadow-xs transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Mở lại phòng</span>
            </button>
          )}

          <button
            type="button"
            onClick={handleOpenDuplicateModal}
            className="w-8 h-8 rounded-xl bg-zinc-100 hover:bg-zinc-200 text-zinc-600 dark:bg-zinc-800 dark:hover:bg-zinc-700 dark:text-zinc-300 flex items-center justify-center transition-colors cursor-pointer"
            title="Nhân bản bộ câu hỏi này"
          >
            <Copy className="w-3.5 h-3.5" />
          </button>

          {isPublished && (
            <button
              type="button"
              disabled={isClosing}
              onClick={handleClose}
              className="w-8 h-8 rounded-xl bg-zinc-100 hover:bg-amber-100 text-zinc-600 hover:text-amber-700 dark:bg-zinc-800 dark:hover:bg-amber-950/40 dark:text-zinc-300 dark:hover:text-amber-400 flex items-center justify-center transition-colors cursor-pointer"
              title="Đóng phòng làm bài"
            >
              <Lock className="w-3.5 h-3.5" />
            </button>
          )}

          {isDraft && (
            <button
              type="button"
              onClick={() => setIsDeleteModalOpen(true)}
              className="w-8 h-8 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-600 dark:bg-rose-950/40 dark:hover:bg-rose-900/60 dark:text-rose-400 flex items-center justify-center transition-colors cursor-pointer"
              title="Xóa đề nháp"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Tabs Navigation */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <div className="flex items-center p-1 rounded-xl bg-zinc-100 dark:bg-zinc-800/80 border border-zinc-200/60 dark:border-zinc-700/60 w-full sm:w-fit">
          <button
            type="button"
            onClick={() => setActiveTab('questions')}
            className={`flex-1 sm:flex-initial flex items-center justify-center gap-2 px-4 py-2 rounded-lg font-semibold text-xs sm:text-sm transition-all cursor-pointer ${
              activeTab === 'questions'
                ? 'bg-white dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100 shadow-xs'
                : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100'
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            <span>Soạn thảo câu hỏi</span>
            <span
              className={`px-1.5 py-0.5 rounded-full text-[10px] font-bold font-mono ${
                activeTab === 'questions'
                  ? 'bg-indigo-100 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-400'
                  : 'bg-zinc-200 dark:bg-zinc-700 text-zinc-600 dark:text-zinc-400'
              }`}
            >
              {exam.questions?.length || 0}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('settings')}
            className={`flex-1 sm:flex-initial flex items-center justify-center gap-2 px-4 py-2 rounded-lg font-semibold text-xs sm:text-sm transition-all cursor-pointer ${
              activeTab === 'settings'
                ? 'bg-white dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100 shadow-xs'
                : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100'
            }`}
          >
            <Settings className="w-3.5 h-3.5" />
            <span>Cài đặt thông số</span>
          </button>
        </div>

        {!isDraft && (
          <div className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200/60 dark:border-amber-900/40 text-[11px] text-amber-700 dark:text-amber-400">
            <Info className="w-3.5 h-3.5 shrink-0" />
            <span>
              {isClosed
                ? 'Phòng làm bài đã đóng. Bấm Mở lại để tiếp tục nhận bài làm.'
                : 'Bộ câu hỏi đã xuất bản, danh sách câu hỏi đã được khóa an toàn.'}
            </span>
          </div>
        )}
      </div>

      {/* Tab 1: Question Builder Canvas */}
      {activeTab === 'questions' && (
        <QuestionBuilder
          examId={exam.id}
          questions={exam.questions || []}
          isLocked={!isDraft}
          onQuestionsChange={fetchExamDetail}
        />
      )}

      {/* Tab 2: Settings Form */}
      {activeTab === 'settings' && (
        <ExamSettingsForm
          form={form}
          isProctoringSettingEnabled={isProctoringSettingEnabled}
          isSavingSettings={isSavingSettings}
          onSubmit={onSaveSettings}
        />
      )}

      <ExamEditorModals
        exam={exam}
        isDeleteModalOpen={isDeleteModalOpen}
        onCloseDelete={() => setIsDeleteModalOpen(false)}
        isDeleting={isDeleting}
        onConfirmDelete={handleDeleteExam}
        isRepublishModalOpen={isRepublishModalOpen}
        onCloseRepublish={() => setIsRepublishModalOpen(false)}
        republishStartTime={republishStartTime}
        onRepublishStartTimeChange={setRepublishStartTime}
        republishEndTime={republishEndTime}
        onRepublishEndTimeChange={setRepublishEndTime}
        republishDuration={republishDuration}
        onRepublishDurationChange={setRepublishDuration}
        isRepublishing={isRepublishing}
        onConfirmRepublish={handleConfirmRepublish}
        isDuplicateModalOpen={isDuplicateModalOpen}
        onCloseDuplicate={() => setIsDuplicateModalOpen(false)}
        duplicateTitle={duplicateTitle}
        onDuplicateTitleChange={setDuplicateTitle}
        isDuplicating={isDuplicating}
        onConfirmDuplicate={handleConfirmDuplicate}
      />
    </div>
  );
}
