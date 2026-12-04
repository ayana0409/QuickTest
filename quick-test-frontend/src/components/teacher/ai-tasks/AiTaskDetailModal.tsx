'use client';

import React from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  ChevronUp,
  CheckSquare,
  Edit3,
  Loader2,
  Save,
  Search,
  Sparkles,
  Square,
  Trash2,
  X,
} from 'lucide-react';
import { Button } from '@/components/common/Button';
import { Modal } from '@/components/common/Modal';
import type { AiTaskConfirmModalState } from '@/hooks/useTeacherAiTasks';
import type { TeacherAiTaskDto } from '@/services/teacherAiTaskService';
import type { AiGeneratedQuestionDto } from '@/types/aiGenerate';
import type { ExamSummaryResponse } from '@/types/exam';
import { cn } from '@/lib/utils';

interface AiTaskDetailModalProps {
  reviewTask: TeacherAiTaskDto | null;
  onCloseReview: () => void;
  isLoadingDetail: boolean;
  reviewQuestions: AiGeneratedQuestionDto[];
  selectedQuestionIndices: Set<number>;
  expandedIndices: Set<number>;
  editingIndex: number | null;
  editedContent: string;
  onEditedContentChange: (value: string) => void;
  onCancelEdit: () => void;
  onStartEdit: (index: number, content: string) => void;
  onSaveEdit: (index: number) => void;
  onToggleSelect: (index: number) => void;
  onToggleSelectAll: () => void;
  onToggleExpand: (index: number) => void;
  totalSelectedPoints: number;
  teacherExams: ExamSummaryResponse[];
  filteredTeacherExams: ExamSummaryResponse[];
  pagedTeacherExams: ExamSummaryResponse[];
  selectedExamId: string;
  selectedExam: ExamSummaryResponse | undefined;
  onSelectExamId: (id: string) => void;
  isExamPickerOpen: boolean;
  onToggleExamPicker: (open: boolean) => void;
  examSearchQuery: string;
  onExamSearchChange: (q: string) => void;
  examPage: number;
  totalExamPages: number;
  onExamPageChange: (page: number) => void;
  isCommitting: boolean;
  onCommitQuestions: () => void;
  confirmModalState: AiTaskConfirmModalState | null;
  onCloseConfirm: () => void;
  cancellingTaskId: string | null;
  deletingTaskId: string | null;
  onConfirmAction: (state: AiTaskConfirmModalState) => void;
}

/**
 * Renders the AI Question Review & Commit modal along with the cancel/delete confirmation modal.
 */
export function AiTaskDetailModal({
  reviewTask,
  onCloseReview,
  isLoadingDetail,
  reviewQuestions,
  selectedQuestionIndices,
  expandedIndices,
  editingIndex,
  editedContent,
  onEditedContentChange,
  onCancelEdit,
  onStartEdit,
  onSaveEdit,
  onToggleSelect,
  onToggleSelectAll,
  onToggleExpand,
  totalSelectedPoints,
  teacherExams,
  filteredTeacherExams,
  pagedTeacherExams,
  selectedExamId,
  selectedExam,
  onSelectExamId,
  isExamPickerOpen,
  onToggleExamPicker,
  examSearchQuery,
  onExamSearchChange,
  examPage,
  totalExamPages,
  onExamPageChange,
  isCommitting,
  onCommitQuestions,
  confirmModalState,
  onCloseConfirm,
  cancellingTaskId,
  deletingTaskId,
  onConfirmAction,
}: AiTaskDetailModalProps) {
  return (
    <>
      {/* QUESTION REVIEW & COMMIT MODAL */}
      <Modal
        isOpen={!!reviewTask}
        onClose={() => {
          if (!isCommitting) onCloseReview();
        }}
        size="2xl"
        title={
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-lg bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0">
              <Sparkles className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm sm:text-base font-bold text-zinc-900 dark:text-zinc-100 truncate">
                Duyệt câu hỏi AI
              </h3>
              <p className="text-[11px] text-zinc-400 truncate">
                {reviewTask?.title || 'Tài liệu nguồn'}
              </p>
            </div>
          </div>
        }
        footer={
          <div className="flex items-center justify-between gap-3 w-full">
            <div className="text-xs text-zinc-500 dark:text-zinc-400 min-w-0 truncate">
              Đã chọn <strong className="text-indigo-600 dark:text-indigo-400">{selectedQuestionIndices.size}</strong>/{reviewQuestions.length} câu • <strong className="text-zinc-800 dark:text-zinc-200">{totalSelectedPoints.toFixed(1)}đ</strong>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <Button
                variant="outline"
                size="sm"
                onClick={onCloseReview}
                disabled={isCommitting}
                className="rounded-xl text-xs h-8 px-3"
              >
                Đóng
              </Button>
              <Button
                variant="primary"
                size="sm"
                onClick={onCommitQuestions}
                disabled={isCommitting || selectedQuestionIndices.size === 0 || !selectedExamId}
                className="rounded-xl text-xs bg-indigo-600 hover:bg-indigo-700 text-white font-semibold flex items-center gap-1.5 shadow-2xs h-8 px-3"
              >
                {isCommitting ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin mr-1" />
                    Đang lưu...
                  </>
                ) : (
                  <>
                    <Save className="w-3.5 h-3.5 mr-1" />
                    Lưu {selectedQuestionIndices.size} câu vào đề
                  </>
                )}
              </Button>
            </div>
          </div>
        }
      >
        {isLoadingDetail ? (
          <div className="py-16 flex flex-col items-center justify-center text-center">
            <Loader2 className="w-8 h-8 text-indigo-600 animate-spin mb-3" />
            <p className="text-xs text-zinc-500">Đang tải danh sách câu hỏi AI...</p>
          </div>
        ) : reviewQuestions.length === 0 ? (
          <div className="py-12 text-center text-zinc-500 text-xs">
            Không tìm thấy câu hỏi nào trong tác vụ này. Tác vụ có thể đã bị gián đoạn hoặc tài liệu không có nội dung phù hợp.
          </div>
        ) : (
          <div className="space-y-3.5">
            {/* Target Exam Accordion Bar */}
            <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50/70 dark:bg-zinc-800/40 p-3 space-y-2">
              <div className="flex items-center justify-between gap-2 flex-wrap">
                <div className="flex items-center gap-2 min-w-0">
                  <BookOpen className="w-4 h-4 text-indigo-500 shrink-0" />
                  <span className="text-xs font-bold text-zinc-900 dark:text-zinc-100">
                    Bộ câu hỏi đích lưu câu hỏi:
                  </span>
                </div>

                {selectedExam && (
                  <button
                    type="button"
                    onClick={() => onToggleExamPicker(!isExamPickerOpen)}
                    className="text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:underline cursor-pointer"
                  >
                    {isExamPickerOpen ? 'Thu gọn' : 'Đổi bộ câu hỏi khác'}
                  </button>
                )}
              </div>

              {/* Selected Exam Preview */}
              {selectedExam && !isExamPickerOpen && (
                <div className="p-2.5 rounded-lg bg-white dark:bg-zinc-900 border border-indigo-200 dark:border-indigo-900/60 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="text-xs font-bold text-zinc-900 dark:text-zinc-100 truncate">
                        {selectedExam.title}
                      </span>
                      {selectedExam.accessCode && (
                        <span className="px-1.5 py-0.5 rounded text-[10px] font-mono font-bold bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300">
                          #{selectedExam.accessCode}
                        </span>
                      )}
                      <span className="text-[10px] font-semibold px-2 py-0.2 rounded-full bg-amber-50 text-amber-700 dark:bg-amber-950/40 dark:text-amber-400 border border-amber-200">
                        Bản nháp
                      </span>
                    </div>
                    <span className="text-[11px] text-zinc-400 block mt-0.5">
                      Đang có {selectedExam.totalQuestions} câu hỏi
                    </span>
                  </div>

                  <div className="flex items-center gap-1 text-emerald-600 dark:text-emerald-400 text-xs font-semibold shrink-0">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>Đã chọn</span>
                  </div>
                </div>
              )}

              {/* No Exam Selected Notice */}
              {!selectedExam && !isExamPickerOpen && (
                <div
                  onClick={() => onToggleExamPicker(true)}
                  className="p-3 rounded-lg border border-dashed border-amber-300 dark:border-amber-800 bg-amber-50/50 dark:bg-amber-950/20 text-xs text-amber-800 dark:text-amber-300 flex items-center justify-between cursor-pointer hover:bg-amber-50 transition-all"
                >
                  <div className="flex items-center gap-2">
                    <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0" />
                    <span>Chưa chọn bộ câu hỏi đích. Bấm vào đây để chọn!</span>
                  </div>
                  <Button variant="primary" size="sm" className="text-xs h-7 px-2.5">
                    Chọn bộ câu hỏi
                  </Button>
                </div>
              )}

              {/* Exam Picker Box */}
              {isExamPickerOpen && (
                <div className="p-3 bg-white dark:bg-zinc-900 rounded-xl border border-zinc-200 dark:border-zinc-800 space-y-2.5">
                  <div className="relative">
                    <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-zinc-400" />
                    <input
                      type="text"
                      placeholder="Tìm theo mã hoặc tên bộ câu hỏi bản nháp..."
                      value={examSearchQuery}
                      onChange={(e) => onExamSearchChange(e.target.value)}
                      className="w-full text-xs rounded-xl pl-9 pr-8 py-1.5 border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800/80 text-zinc-900 dark:text-zinc-100 placeholder-zinc-400 outline-none focus:ring-2 focus:ring-indigo-500/30"
                    />
                    {examSearchQuery && (
                      <button
                        type="button"
                        onClick={() => onExamSearchChange('')}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-600"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    )}
                  </div>

                  {teacherExams.length === 0 ? (
                    <div className="py-4 text-center space-y-1 text-xs text-amber-700 dark:text-amber-400">
                      <p className="font-semibold">Không có bộ câu hỏi nào ở trạng thái Bản nháp</p>
                      <Link href="/teacher/exams/create" target="_blank">
                        <Button variant="outline" size="sm" className="mt-1 text-xs h-7 px-3">
                          + Tạo bộ câu hỏi mới
                        </Button>
                      </Link>
                    </div>
                  ) : filteredTeacherExams.length === 0 ? (
                    <div className="py-4 text-center text-xs text-zinc-400">
                      Không tìm thấy bộ câu hỏi bản nháp phù hợp.
                    </div>
                  ) : (
                    <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
                      {pagedTeacherExams.map((exam) => {
                        const isChosen = selectedExamId === exam.id;
                        return (
                          <div
                            key={exam.id}
                            onClick={() => {
                              onSelectExamId(exam.id);
                              onToggleExamPicker(false);
                            }}
                            className={cn(
                              'p-2.5 rounded-lg border text-xs cursor-pointer transition-all flex items-center justify-between gap-2',
                              isChosen
                                ? 'bg-indigo-50/80 dark:bg-indigo-950/40 border-indigo-500 ring-1 ring-indigo-500/20'
                                : 'bg-zinc-50/60 dark:bg-zinc-800/40 border-zinc-200 dark:border-zinc-800 hover:border-indigo-300 dark:hover:border-indigo-700'
                            )}
                          >
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <span className="font-bold text-zinc-900 dark:text-zinc-100 truncate">
                                  {exam.title}
                                </span>
                                {exam.accessCode && (
                                  <span className="px-1.5 py-0.2 rounded text-[10px] font-mono font-bold bg-zinc-200 dark:bg-zinc-700 text-indigo-700 dark:text-indigo-300">
                                    #{exam.accessCode}
                                  </span>
                                )}
                              </div>
                              <span className="text-[11px] text-zinc-400 block mt-0.5">
                                {exam.totalQuestions} câu hiện có
                              </span>
                            </div>

                            <span
                              className={cn(
                                'text-[11px] font-semibold shrink-0',
                                isChosen ? 'text-indigo-600 dark:text-indigo-400' : 'text-zinc-400'
                              )}
                            >
                              {isChosen ? 'Đang chọn' : 'Chọn'}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {totalExamPages > 1 && (
                    <div className="flex items-center justify-between pt-1 border-t border-zinc-100 dark:border-zinc-800 text-[11px]">
                      <span className="text-zinc-400">
                        {examPage + 1}/{totalExamPages}
                      </span>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          disabled={examPage === 0}
                          onClick={() => onExamPageChange(Math.max(0, examPage - 1))}
                          className="p-1 rounded hover:bg-zinc-100 dark:hover:bg-zinc-800 disabled:opacity-40"
                        >
                          <ChevronLeft className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          disabled={examPage >= totalExamPages - 1}
                          onClick={() => onExamPageChange(Math.min(totalExamPages - 1, examPage + 1))}
                          className="p-1 rounded hover:bg-zinc-100 dark:hover:bg-zinc-800 disabled:opacity-40"
                        >
                          <ChevronRight className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Questions Toolbar: Select All & Count */}
            <div className="p-2.5 rounded-xl bg-zinc-50 dark:bg-zinc-800/40 border border-zinc-200 dark:border-zinc-800 flex items-center justify-between gap-2">
              <span className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                Danh sách câu hỏi AI ({reviewQuestions.length} câu)
              </span>

              <button
                type="button"
                onClick={onToggleSelectAll}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-zinc-200 dark:border-zinc-700 text-xs font-medium text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors cursor-pointer"
              >
                {selectedQuestionIndices.size === reviewQuestions.length ? (
                  <>
                    <CheckSquare className="w-3.5 h-3.5 text-indigo-600 dark:text-indigo-400" />
                    <span>Bỏ chọn tất cả</span>
                  </>
                ) : (
                  <>
                    <Square className="w-3.5 h-3.5 text-zinc-400" />
                    <span>Chọn tất cả</span>
                  </>
                )}
              </button>
            </div>

            {/* Questions List */}
            <div className="space-y-2.5 max-h-[55vh] overflow-y-auto pr-1">
              {reviewQuestions.map((question, index) => {
                const isSelected = selectedQuestionIndices.has(index);
                const isExpanded = expandedIndices.has(index);
                const isEditing = editingIndex === index;

                return (
                  <div
                    key={index}
                    className={cn(
                      'rounded-xl border transition-all',
                      isSelected
                        ? 'border-indigo-300 dark:border-indigo-800 bg-indigo-50/20 dark:bg-indigo-950/10'
                        : 'border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 opacity-75'
                    )}
                  >
                    {/* Header item */}
                    <div className="p-3 flex items-start gap-2.5">
                      <button
                        type="button"
                        onClick={() => onToggleSelect(index)}
                        className="mt-0.5 text-indigo-600 dark:text-indigo-400 shrink-0 cursor-pointer"
                      >
                        {isSelected ? (
                          <CheckSquare className="w-4 h-4 text-indigo-600 dark:text-indigo-400" />
                        ) : (
                          <Square className="w-4 h-4 text-zinc-400" />
                        )}
                      </button>

                      <div className="flex-1 min-w-0 space-y-1.5">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span className="text-xs font-bold text-zinc-700 dark:text-zinc-300">
                            Câu {index + 1}:
                          </span>

                          <span className="text-[10px] font-semibold px-2 py-0.2 rounded-full bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-400 border border-zinc-200 dark:border-zinc-700">
                            {question.questionType === 'SINGLE_CHOICE' && 'Trắc nghiệm'}
                            {question.questionType === 'MULTIPLE_CHOICE' && 'Nhiều đáp án'}
                            {question.questionType === 'NUMERIC' && 'Điền số'}
                            {question.questionType === 'ESSAY_TEXT' && 'Tự luận'}
                          </span>

                          <span className="text-[10px] font-semibold px-1.5 py-0.2 rounded-full bg-indigo-50 dark:bg-indigo-950/40 text-indigo-600 dark:text-indigo-400 border border-indigo-200 dark:border-indigo-800">
                            {question.points || 1.0}đ
                          </span>

                          {question.difficulty && (
                            <span className="text-[10px] font-medium px-1.5 py-0.2 rounded-full bg-zinc-100 dark:bg-zinc-800 text-zinc-500">
                              {question.difficulty === 'EASY'
                                ? 'Dễ'
                                : question.difficulty === 'HARD'
                                  ? 'Khó'
                                  : 'TB'}
                            </span>
                          )}
                        </div>

                        {isEditing ? (
                          <div className="space-y-2 pt-1">
                            <textarea
                              rows={3}
                              value={editedContent}
                              onChange={(e) => onEditedContentChange(e.target.value)}
                              className="w-full text-xs rounded-xl p-2.5 border border-indigo-400 bg-white dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100 outline-none focus:ring-2 focus:ring-indigo-500/30"
                            />
                            <div className="flex items-center gap-2 justify-end">
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={onCancelEdit}
                                className="text-[11px] h-7 px-2 rounded-lg"
                              >
                                Hủy
                              </Button>
                              <Button
                                variant="primary"
                                size="sm"
                                onClick={() => onSaveEdit(index)}
                                className="text-[11px] h-7 px-2 rounded-lg bg-indigo-600 text-white"
                              >
                                Lưu
                              </Button>
                            </div>
                          </div>
                        ) : (
                          <p className="text-xs font-medium text-zinc-900 dark:text-zinc-100 leading-relaxed whitespace-pre-wrap">
                            {question.content}
                          </p>
                        )}
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        {!isEditing && (
                          <button
                            type="button"
                            onClick={() => onStartEdit(index, question.content)}
                            className="p-1 rounded-lg text-zinc-400 hover:text-indigo-600 hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
                            title="Sửa nội dung"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => onToggleExpand(index)}
                          className="p-1 rounded-lg text-zinc-400 hover:text-zinc-600 hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer"
                        >
                          {isExpanded ? (
                            <ChevronUp className="w-4 h-4" />
                          ) : (
                            <ChevronDown className="w-4 h-4" />
                          )}
                        </button>
                      </div>
                    </div>

                    {/* Expanded details */}
                    {isExpanded && (
                      <div className="px-3.5 pb-3 pt-1 border-t border-zinc-100 dark:border-zinc-800/80 space-y-2">
                        {question.options && question.options.length > 0 && (
                          <div className="space-y-1.5 pt-1">
                            <span className="text-[10px] font-semibold text-zinc-400 uppercase tracking-wider block">
                              Đáp án:
                            </span>
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
                              {question.options.map((opt, optIdx) => (
                                <div
                                  key={optIdx}
                                  className={cn(
                                    'p-2 rounded-lg text-xs flex items-start gap-2 border',
                                    opt.isCorrect
                                      ? 'bg-emerald-50/70 border-emerald-300 dark:bg-emerald-950/30 dark:border-emerald-800 text-emerald-900 dark:text-emerald-300 font-medium'
                                      : 'bg-zinc-50 dark:bg-zinc-800/50 border-zinc-200 dark:border-zinc-800 text-zinc-700 dark:text-zinc-300'
                                  )}
                                >
                                  {opt.isCorrect ? (
                                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                                  ) : (
                                    <div className="w-3.5 h-3.5 rounded-full border border-zinc-400 shrink-0 mt-0.5" />
                                  )}
                                  <span className="leading-snug">{opt.content}</span>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}

                        {question.questionType === 'ESSAY_TEXT' && (
                          <div className="space-y-1.5 pt-1 text-xs">
                            {question.sampleAnswer && (
                              <div className="p-2 rounded-lg bg-purple-50/60 dark:bg-purple-950/20 border border-purple-200 dark:border-purple-800 text-purple-900 dark:text-purple-300">
                                <span className="font-bold">Đáp án mẫu:</span>
                                <p className="mt-0.5 leading-relaxed whitespace-pre-wrap">
                                  {question.sampleAnswer}
                                </p>
                              </div>
                            )}
                            {question.gradingRubric && (
                              <div className="p-2 rounded-lg bg-amber-50/60 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-800 text-amber-900 dark:text-amber-300">
                                <span className="font-bold">Tiêu chí chấm điểm:</span>
                                <p className="mt-0.5 leading-relaxed whitespace-pre-wrap">
                                  {question.gradingRubric}
                                </p>
                              </div>
                            )}
                          </div>
                        )}

                        {question.explanation && (
                          <div className="p-2 rounded-lg bg-blue-50/60 dark:bg-blue-950/20 border border-blue-200 dark:border-blue-800 text-blue-900 dark:text-blue-300 text-xs">
                            <span className="font-bold">Giải thích:</span>
                            <p className="mt-0.5 leading-relaxed">{question.explanation}</p>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </Modal>

      {/* CUSTOM CONFIRMATION DIALOG (Apple/Linear tier) */}
      {confirmModalState?.isOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-in fade-in duration-200">
          <div className="w-full max-w-md rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 p-5 sm:p-6 shadow-xl space-y-4">
            <div className="flex items-start gap-3">
              <div
                className={cn(
                  'w-10 h-10 rounded-xl flex items-center justify-center shrink-0',
                  confirmModalState.type === 'cancel'
                    ? 'bg-amber-100 text-amber-600 dark:bg-amber-950/50 dark:text-amber-400'
                    : 'bg-rose-100 text-rose-600 dark:bg-rose-950/50 dark:text-rose-400'
                )}
              >
                {confirmModalState.type === 'cancel' ? (
                  <AlertTriangle className="w-5 h-5" />
                ) : (
                  <Trash2 className="w-5 h-5" />
                )}
              </div>
              <div className="space-y-1">
                <h3 className="text-base font-bold text-zinc-900 dark:text-zinc-100">
                  {confirmModalState.type === 'cancel' ? 'Dừng xử lý tác vụ?' : 'Xóa tác vụ khỏi lịch sử?'}
                </h3>
                <p className="text-xs text-zinc-500 dark:text-zinc-400 leading-relaxed">
                  {confirmModalState.type === 'cancel'
                    ? `Hệ thống sẽ ngừng xử lý tác vụ "${confirmModalState.title}". Thao tác này không thể hoàn tác.`
                    : `Tác vụ "${confirmModalState.title}" sẽ bị xóa vĩnh viễn khỏi danh sách lưu trữ của bạn.`}
                </p>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2.5 pt-2">
              <Button
                variant="outline"
                size="sm"
                onClick={onCloseConfirm}
                className="rounded-xl text-xs h-8 px-3"
              >
                Hủy bỏ
              </Button>
              <Button
                variant="primary"
                size="sm"
                onClick={() => onConfirmAction(confirmModalState)}
                disabled={
                  cancellingTaskId === confirmModalState.taskId ||
                  deletingTaskId === confirmModalState.taskId
                }
                className={cn(
                  'rounded-xl text-xs font-semibold h-8 px-3.5',
                  confirmModalState.type === 'cancel'
                    ? 'bg-amber-600 hover:bg-amber-700 text-white'
                    : 'bg-rose-600 hover:bg-rose-700 text-white'
                )}
              >
                {cancellingTaskId === confirmModalState.taskId ||
                deletingTaskId === confirmModalState.taskId ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin mr-1.5" />
                ) : null}
                {confirmModalState.type === 'cancel' ? 'Dừng tác vụ' : 'Xóa vĩnh viễn'}
              </Button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
