'use client';

import {
  ShieldAlert,
  ShieldCheck,
  RotateCcw,
  Trash2,
  CheckCircle2,
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  Maximize2,
  FileText,
  Hash,
  Layers,
  Sparkles,
  Bot,
  History,
  Check,
  BookOpen,
  User,
} from 'lucide-react';
import type { QuestionType } from '@/types/exam';
import { useAdminModeration } from '@/hooks/useAdminModeration';
import { AdminModerationKpiAndFilters } from '@/components/admin/moderation/AdminModerationKpiAndFilters';
import { AdminModerationDetailModal } from '@/components/admin/moderation/AdminModerationDetailModal';

function getQuestionTypeBadge(type: QuestionType) {
  switch (type) {
    case 'SINGLE_CHOICE':
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold bg-indigo-500/10 text-indigo-700 dark:text-indigo-300 border border-indigo-200/50 dark:border-indigo-900/40 whitespace-nowrap">
          <CheckCircle2 className="w-3 h-3" /> Trắc nghiệm 1 đáp án
        </span>
      );
    case 'MULTIPLE_CHOICE':
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold bg-purple-500/10 text-purple-700 dark:text-purple-300 border border-purple-200/50 dark:border-purple-900/40 whitespace-nowrap">
          <Layers className="w-3 h-3" /> Nhiều đáp án
        </span>
      );
    case 'NUMERIC':
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold bg-cyan-500/10 text-cyan-700 dark:text-cyan-300 border border-cyan-200/50 dark:border-cyan-900/40 whitespace-nowrap">
          <Hash className="w-3 h-3" /> Điền số
        </span>
      );
    case 'ESSAY_TEXT':
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold bg-amber-500/10 text-amber-700 dark:text-amber-300 border border-amber-200/50 dark:border-amber-900/40 whitespace-nowrap">
          <FileText className="w-3 h-3" /> Tự luận
        </span>
      );
    default:
      return null;
  }
}

export default function AdminContentModerationPage() {
  const {
    questions,
    stats,
    isLoading,
    isStatsLoading,
    currentPage,
    setCurrentPage,
    totalPages,
    totalElements,
    searchKeyword,
    setSearchKeyword,
    setDebouncedSearch,
    filterWithImagesOnly,
    setFilterWithImagesOnly,
    filterSafetyStatus,
    setFilterSafetyStatus,
    filterQuestionType,
    setFilterQuestionType,
    lightbox,
    setLightbox,
    deleteModal,
    setDeleteModal,
    togglingId,
    aiJobStatus,
    isTriggeringAi,
    showResetCursorModal,
    setShowResetCursorModal,
    isResettingCursor,
    isFiltered,
    loadStats,
    loadQuestions,
    checkAiStatus,
    handleTriggerAiModeration,
    handleConfirmResetCursor,
    handleSearchSubmit,
    handleResetFilters,
    handleToggleSafety,
    handleOpenDeleteModal,
    handleConfirmDelete,
    handleOpenLightbox,
  } = useAdminModeration();

  return (
    <div className="max-w-7xl mx-auto space-y-6 pb-16 font-sans">
      {/* Top Header & Global Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-zinc-200/80 dark:border-zinc-800 pb-5">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-zinc-900 dark:text-zinc-100">
              Kiểm duyệt Câu hỏi
            </h1>
            {stats && (
              <span className="text-xs px-2 py-0.5 rounded-full font-medium bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-400 whitespace-nowrap">
                {stats.totalQuestions} câu hỏi
              </span>
            )}
          </div>
          <p className="text-xs sm:text-sm text-zinc-500 dark:text-zinc-400 mt-1">
            Giám sát ngân hàng câu hỏi, phát hiện và xử lý nội dung không phù hợp
          </p>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-auto flex-wrap">
          <button
            type="button"
            onClick={handleTriggerAiModeration}
            disabled={aiJobStatus?.running || isTriggeringAi}
            className="px-3.5 py-2 rounded-xl text-xs font-semibold bg-indigo-600 hover:bg-indigo-500 text-white shadow-sm shadow-indigo-600/20 active:scale-95 transition-all flex items-center gap-1.5 disabled:opacity-60 whitespace-nowrap"
            title="Tự động kiểm tra câu hỏi bằng AI"
          >
            <Sparkles className={`w-3.5 h-3.5 ${aiJobStatus?.running ? 'animate-spin' : ''}`} />
            <span>{aiJobStatus?.running ? 'Đang quét...' : 'Quét AI'}</span>
          </button>

          <button
            type="button"
            onClick={() => setShowResetCursorModal(true)}
            disabled={aiJobStatus?.running}
            className="p-2 sm:px-3 sm:py-2 rounded-xl text-xs font-medium border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 hover:bg-zinc-50 dark:hover:bg-zinc-800 text-zinc-700 dark:text-zinc-300 transition-colors shadow-2xs flex items-center gap-1.5 whitespace-nowrap disabled:opacity-50"
            title="Duyệt lại toàn bộ câu hỏi từ đầu"
          >
            <History className="w-3.5 h-3.5 text-zinc-500" />
            <span className="hidden md:inline">Duyệt lại</span>
          </button>

          <button
            type="button"
            onClick={() => {
              loadQuestions();
              loadStats();
              checkAiStatus();
            }}
            disabled={isLoading}
            className="p-2 sm:px-3 sm:py-2 rounded-xl text-xs font-medium border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 hover:bg-zinc-50 dark:hover:bg-zinc-800 text-zinc-700 dark:text-zinc-300 transition-colors shadow-2xs flex items-center gap-1.5 whitespace-nowrap"
            title="Làm mới dữ liệu"
          >
            <RotateCcw className={`w-3.5 h-3.5 text-zinc-500 ${isLoading ? 'animate-spin text-indigo-600' : ''}`} />
            <span className="hidden md:inline">Làm mới</span>
          </button>
        </div>
      </div>

      {/* AI Moderation Live Status Bar */}
      {aiJobStatus && (aiJobStatus.running || aiJobStatus.processedCount > 0) && (
        <div className="px-4 py-2.5 rounded-xl bg-indigo-50/50 dark:bg-indigo-950/20 border border-indigo-100 dark:border-indigo-900/50 text-xs flex items-center justify-between gap-3 flex-wrap">
          <div className="flex items-center gap-2">
            <Bot className="w-4 h-4 text-indigo-600 dark:text-indigo-400 shrink-0" />
            <span className="font-semibold text-zinc-800 dark:text-zinc-200">
              Kiểm tra AI:
            </span>
            {aiJobStatus.running ? (
              <span className="inline-flex items-center gap-1.5 font-medium text-amber-600 dark:text-amber-400">
                <span className="relative flex h-2 w-2">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-amber-400 opacity-75" />
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-amber-500" />
                </span>
                Đang quét câu hỏi...
              </span>
            ) : (
              <span className="text-zinc-600 dark:text-zinc-400">
                Lần quét gần nhất: <strong className="text-emerald-600 dark:text-emerald-400">{aiJobStatus.safeCount} an toàn</strong>,{' '}
                <strong className="text-rose-600 dark:text-rose-400">{aiJobStatus.unsafeCount} nghi vấn</strong>
              </span>
            )}
          </div>
        </div>
      )}

      {/* KPI Tabs & Filter Toolbar */}
      <AdminModerationKpiAndFilters
        stats={stats}
        isStatsLoading={isStatsLoading}
        filterSafetyStatus={filterSafetyStatus}
        setFilterSafetyStatus={setFilterSafetyStatus}
        searchKeyword={searchKeyword}
        setSearchKeyword={setSearchKeyword}
        setDebouncedSearch={setDebouncedSearch}
        filterWithImagesOnly={filterWithImagesOnly}
        setFilterWithImagesOnly={setFilterWithImagesOnly}
        filterQuestionType={filterQuestionType}
        setFilterQuestionType={setFilterQuestionType}
        setCurrentPage={setCurrentPage}
        isFiltered={isFiltered}
        handleSearchSubmit={handleSearchSubmit}
        handleResetFilters={handleResetFilters}
      />

      {/* Main Questions List */}
      {isLoading ? (
        <div className="py-20 text-center rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200/80 dark:border-zinc-800 shadow-2xs">
          <RotateCcw className="w-7 h-7 animate-spin mx-auto text-indigo-600 dark:text-indigo-400 mb-2" />
          <p className="text-xs sm:text-sm font-medium text-zinc-500 dark:text-zinc-400">
            Đang tải danh sách câu hỏi...
          </p>
        </div>
      ) : questions.length === 0 ? (
        <div className="py-16 text-center rounded-2xl bg-white dark:bg-zinc-900 border border-dashed border-zinc-300 dark:border-zinc-800 p-6 space-y-3">
          <div className="w-10 h-10 rounded-xl bg-emerald-500/10 text-emerald-600 mx-auto flex items-center justify-center">
            <CheckCircle2 className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-sm sm:text-base font-bold text-zinc-900 dark:text-zinc-100">
              Không có câu hỏi nào
            </h3>
            <p className="text-xs text-zinc-500 max-w-sm mx-auto mt-1">
              Không tìm thấy câu hỏi phù hợp với bộ lọc hoặc toàn bộ câu hỏi đã an toàn.
            </p>
          </div>
          {isFiltered && (
            <button
              type="button"
              onClick={handleResetFilters}
              className="px-3.5 py-1.5 rounded-xl text-xs font-semibold bg-zinc-100 hover:bg-zinc-200 dark:bg-zinc-800 dark:hover:bg-zinc-700 text-zinc-700 dark:text-zinc-300 transition-colors"
            >
              Xóa bộ lọc
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-4">
          {questions.map((question) => {
            const isProcessing = togglingId === question.id;
            return (
              <div
                key={question.id}
                className="p-4 sm:p-5 rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200/80 dark:border-zinc-800 shadow-2xs space-y-3.5 hover:shadow-xs transition-shadow"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-zinc-100 dark:border-zinc-800/80 pb-3">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    {getQuestionTypeBadge(question.questionType)}

                    <span className="px-2 py-0.5 rounded-md text-[11px] font-semibold bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-400 whitespace-nowrap">
                      {question.points}đ
                    </span>

                    {question.isSafe ? (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 whitespace-nowrap">
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                        An toàn
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold bg-amber-500/10 text-amber-600 dark:text-amber-400 whitespace-nowrap">
                        <span className="w-1.5 h-1.5 rounded-full bg-amber-500" />
                        Cần duyệt
                      </span>
                    )}

                    {question.attemptsCount > 0 && (
                      <span className="px-2 py-0.5 rounded-md text-[11px] font-medium bg-blue-500/10 text-blue-600 dark:text-blue-400 whitespace-nowrap">
                        {question.attemptsCount} lượt làm
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-2 text-xs text-zinc-400 flex-wrap">
                    {question.exam && (
                      <span className="inline-flex items-center gap-1 truncate max-w-[200px]" title={question.exam.title}>
                        <BookOpen className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
                        <span className="text-zinc-700 dark:text-zinc-300 font-medium truncate">
                          {question.exam.title}
                        </span>
                      </span>
                    )}
                    {question.teacher && (
                      <span className="inline-flex items-center gap-1 text-zinc-400">
                        <span>•</span>
                        <User className="w-3.5 h-3.5 shrink-0" />
                        <span className="text-zinc-600 dark:text-zinc-400">
                          {question.teacher.fullName || question.teacher.username}
                        </span>
                      </span>
                    )}
                  </div>
                </div>

                <div className="space-y-3">
                  {question.content ? (
                    <p className="text-xs sm:text-sm font-medium text-zinc-900 dark:text-zinc-100 leading-relaxed whitespace-pre-line">
                      {question.content}
                    </p>
                  ) : (
                    <p className="text-xs italic text-zinc-400">
                      (Câu hỏi không có nội dung chữ - dùng hình ảnh bên dưới làm đề bài)
                    </p>
                  )}

                  {question.imageUrl && (
                    <div className="relative inline-block max-w-sm rounded-xl overflow-hidden border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 p-1 group">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={question.imageUrl}
                        alt="Đề bài"
                        onClick={() => handleOpenLightbox(question.imageUrl!, 'Hình ảnh câu hỏi')}
                        className="w-full h-auto max-h-56 object-contain rounded-lg cursor-zoom-in"
                        loading="lazy"
                      />
                      <button
                        type="button"
                        onClick={() => handleOpenLightbox(question.imageUrl!, 'Hình ảnh câu hỏi')}
                        className="absolute bottom-2 right-2 p-1.5 rounded-lg bg-black/70 hover:bg-black/90 text-white backdrop-blur-xs transition-colors"
                        title="Phóng to"
                      >
                        <Maximize2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  )}
                </div>

                {(question.questionType === 'SINGLE_CHOICE' || question.questionType === 'MULTIPLE_CHOICE') && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                    {question.options?.map((option, idx) => {
                      const optionLabel = String.fromCharCode(65 + idx);
                      const isCorrect = option.isCorrect;
                      return (
                        <div
                          key={option.id || idx}
                          className={`p-2.5 rounded-xl border text-xs flex items-start gap-2.5 transition-colors ${isCorrect
                              ? 'bg-emerald-500/5 border-emerald-500/40 text-emerald-950 dark:text-emerald-200'
                              : 'bg-zinc-50/70 dark:bg-zinc-800/40 border-zinc-200/70 dark:border-zinc-800 text-zinc-800 dark:text-zinc-200'
                            }`}
                        >
                          <span
                            className={`w-5 h-5 rounded-md text-[11px] font-bold flex items-center justify-center shrink-0 ${isCorrect
                                ? 'bg-emerald-600 text-white shadow-2xs'
                                : 'bg-zinc-200 dark:bg-zinc-700 text-zinc-700 dark:text-zinc-300'
                              }`}
                          >
                            {optionLabel}
                          </span>

                          <div className="flex-1 min-w-0">
                            <span className="leading-snug break-words">
                              {option.content || <span className="italic text-zinc-400">(Xem hình ảnh)</span>}
                            </span>

                            {option.imageUrl && (
                              <div className="mt-1.5 relative inline-block rounded-lg overflow-hidden border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 p-0.5">
                                {/* eslint-disable-next-line @next/next/no-img-element */}
                                <img
                                  src={option.imageUrl}
                                  alt={`Đáp án ${optionLabel}`}
                                  onClick={() => handleOpenLightbox(option.imageUrl!, `Đáp án ${optionLabel}`)}
                                  className="h-20 w-auto object-contain rounded cursor-zoom-in"
                                  loading="lazy"
                                />
                              </div>
                            )}
                          </div>

                          {isCorrect && (
                            <CheckCircle2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}

                {question.questionType === 'NUMERIC' && (
                  <div className="p-3 rounded-xl bg-zinc-50 dark:bg-zinc-800/40 border border-zinc-200/80 dark:border-zinc-800 text-xs flex items-center justify-between">
                    <span className="text-zinc-500 font-medium">Đáp án số:</span>
                    <span className="font-bold text-cyan-600 dark:text-cyan-400 font-mono text-sm">
                      {question.sampleAnswer || 'N/A'} (±{question.numericTolerance ?? 0})
                    </span>
                  </div>
                )}

                {question.questionType === 'ESSAY_TEXT' && (question.gradingRubric || question.sampleAnswer) && (
                  <div className="p-3 rounded-xl bg-zinc-50 dark:bg-zinc-800/40 border border-zinc-200/80 dark:border-zinc-800 text-xs space-y-1.5">
                    {question.gradingRubric && (
                      <div>
                        <span className="font-semibold text-zinc-700 dark:text-zinc-300">Tiêu chí: </span>
                        <span className="text-zinc-600 dark:text-zinc-400">{question.gradingRubric}</span>
                      </div>
                    )}
                    {question.sampleAnswer && (
                      <div>
                        <span className="font-semibold text-zinc-700 dark:text-zinc-300">Bài giải mẫu: </span>
                        <span className="text-zinc-600 dark:text-zinc-400">{question.sampleAnswer}</span>
                      </div>
                    )}
                  </div>
                )}

                <div className="flex items-center justify-between gap-3 pt-3 border-t border-zinc-100 dark:border-zinc-800/80 flex-wrap sm:flex-nowrap">
                  <div className="text-xs text-zinc-400">
                    {question.isSafe && question.reviewedByName ? (
                      <span className="text-emerald-600 dark:text-emerald-400 flex items-center gap-1 font-medium">
                        <Check className="w-3.5 h-3.5" />
                        Duyệt bởi {question.reviewedByName}
                      </span>
                    ) : (
                      <span className="text-amber-600 dark:text-amber-400 flex items-center gap-1 font-medium">
                        <AlertTriangle className="w-3.5 h-3.5" />
                        Chưa duyệt
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-2 ml-auto">
                    <button
                      type="button"
                      onClick={() => handleToggleSafety(question)}
                      disabled={isProcessing}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold transition-all shadow-2xs active:scale-95 ${question.isSafe
                          ? 'bg-amber-500/10 hover:bg-amber-500/20 text-amber-600 dark:text-amber-400 border border-amber-500/30'
                          : 'bg-emerald-600 hover:bg-emerald-500 text-white'
                        }`}
                    >
                      {isProcessing ? (
                        <RotateCcw className="w-3.5 h-3.5 animate-spin" />
                      ) : question.isSafe ? (
                        <ShieldAlert className="w-3.5 h-3.5" />
                      ) : (
                        <ShieldCheck className="w-3.5 h-3.5" />
                      )}
                      <span>{question.isSafe ? 'Bỏ an toàn' : 'Duyệt an toàn'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleOpenDeleteModal(question)}
                      disabled={isProcessing}
                      className="p-1.5 rounded-xl text-zinc-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors"
                      title="Xóa câu hỏi này"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Pagination Controls */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between gap-4 pt-4 border-t border-zinc-200/80 dark:border-zinc-800 flex-wrap">
          <div className="text-xs text-zinc-400">
            Trang <strong className="text-zinc-800 dark:text-zinc-200">{currentPage + 1}</strong> / {totalPages} ({totalElements} câu hỏi)
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setCurrentPage((p) => Math.max(p - 1, 0))}
              disabled={currentPage === 0 || isLoading}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-xs font-semibold text-zinc-700 dark:text-zinc-300 hover:bg-zinc-50 dark:hover:bg-zinc-800 disabled:opacity-40 transition-colors shadow-2xs"
            >
              <ChevronLeft className="w-4 h-4" /> Trước
            </button>
            <button
              onClick={() => setCurrentPage((p) => Math.min(p + 1, totalPages - 1))}
              disabled={currentPage >= totalPages - 1 || isLoading}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-xs font-semibold text-zinc-700 dark:text-zinc-300 hover:bg-zinc-50 dark:hover:bg-zinc-800 disabled:opacity-40 transition-colors shadow-2xs"
            >
              Sau <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* Modals */}
      <AdminModerationDetailModal
        lightbox={lightbox}
        setLightbox={setLightbox}
        deleteModal={deleteModal}
        setDeleteModal={setDeleteModal}
        handleConfirmDelete={handleConfirmDelete}
        showResetCursorModal={showResetCursorModal}
        setShowResetCursorModal={setShowResetCursorModal}
        isResettingCursor={isResettingCursor}
        handleConfirmResetCursor={handleConfirmResetCursor}
      />
    </div>
  );
}
