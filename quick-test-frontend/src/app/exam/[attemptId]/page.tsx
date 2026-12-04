'use client';

import { use } from 'react';
import {
  RefreshCw,
  ChevronLeft,
  ChevronRight,
  Send,
  Maximize2,
  ListChecks,
} from 'lucide-react';
import { isUUID, useExamRunnerSession } from '@/hooks/useExamRunnerSession';
import { ProctoringShield } from '@/components/exam/ProctoringShield';
import { CameraProctoringMonitor } from '@/components/exam/CameraProctoringMonitor';
import { exitFullscreenSafely } from '@/lib/fullscreenManager';
import { ExamTopBar } from '@/components/exam/ExamTopBar';
import { QuestionNavigator } from '@/components/exam/QuestionNavigator';
import { QuestionCard } from '@/components/exam/QuestionCard';
import { ExamWarningModal } from '@/components/exam/ExamWarningModal';
import { ExamDisqualifiedOverlay } from '@/components/exam/ExamDisqualifiedOverlay';
import { SubmitConfirmModal } from '@/components/exam/SubmitConfirmModal';
import { GuestInfoModal } from '@/components/exam/GuestInfoModal';
import type { QuestionInPaper } from '@/types/exam';

interface ExamRunnerPageProps {
  params: Promise<{ attemptId: string }>;
}

/**
 * Exam Runner Page:
 * Production-ready full-screen exam interface featuring real-time proctoring shields,
 * debounced auto-saving, anti-cheat detection, full keyboard/clipboard blocking,
 * question navigation grid, and strict submission validation.
 */
export default function ExamRunnerPage({ params }: ExamRunnerPageProps) {
  const resolvedParams = use(params);
  const attemptId = resolvedParams.attemptId;

  const {
    router,
    examPaper,
    currentQuestionIndex,
    remainingSeconds,
    answers,
    isSaving,
    lastSavedAt,
    isSubmitting,
    violationCount,
    isDisqualified,
    setCurrentQuestionIndex,
    nextQuestion,
    prevQuestion,
    isLoadingPaper,
    loadError,
    isFullscreen,
    showFullscreenPrompt,
    setShowFullscreenPrompt,
    showMobileNav,
    setShowMobileNav,
    showGuestModal,
    isStartingGuestExam,
    warningModalOpen,
    setWarningModalOpen,
    warningMessage,
    isSubmitModalOpen,
    setIsSubmitModalOpen,
    hasSubmitted,
    setIsCameraReady,
    proctoringSettings,
    isCameraRequired,
    isExamActive,
    handleGuestInfoConfirm,
    handleEnterFullscreen,
    handleToggleFullscreen,
    handleAutoSubmitOnExpire,
    handleExamClosed,
    handleOptionSelect,
    handleTextChange,
    handleClientViolation,
    handleServerAlert,
    handleCameraViolation,
    handleOpenSubmitModal,
    handleConfirmSubmit,
  } = useExamRunnerSession(attemptId);







  // 8. Loading & Error Views
  if (loadError) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#0D1117] text-zinc-100 p-6 select-none">
        <div className="max-w-md w-full rounded-2xl bg-[#161B22] border border-zinc-800 p-6 text-center space-y-4">
          <h2 className="text-lg font-bold text-[#E6EDF3]">Không thể mở phiên làm bài</h2>
          <p className="text-sm text-zinc-400">{loadError}</p>
          <div className="flex items-center justify-center gap-3 pt-2">
            {isUUID(attemptId) && (
              <button
                type="button"
                onClick={() => router.push(`/exam/${attemptId}/result`)}
                className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-sm font-medium text-white transition"
              >
                Xem kết quả bài thi
              </button>
            )}
            <button
              type="button"
              onClick={() => router.push('/student')}
              className="px-4 py-2 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-sm font-medium text-zinc-200 transition"
            >
              Về trang chủ
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (isLoadingPaper || !examPaper) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#0D1117] text-zinc-100 select-none">
        <div className="flex flex-col items-center gap-4 text-center p-6">
          <div className="relative w-16 h-16 rounded-2xl bg-indigo-500/10 border border-indigo-500/30 flex items-center justify-center">
            <RefreshCw className="w-8 h-8 text-indigo-400 animate-spin" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-[#E6EDF3] tracking-tight">
              Đang chuẩn bị nội dung làm bài
            </h2>
            <p className="text-xs text-zinc-400 mt-1 max-w-sm">
              Hệ thống đang kết nối phòng làm bài và tải lại các câu trả lời đã lưu của bạn...
            </p>
          </div>
        </div>

        {/* Guest Candidate Credentials Prompt */}
        <GuestInfoModal
          isOpen={showGuestModal}
          accessCode={!isUUID(attemptId) ? attemptId : undefined}
          isLoading={isStartingGuestExam}
          onConfirm={handleGuestInfoConfirm}
          onCancel={() => router.push('/exam')}
        />
      </div>
    );
  }

  // Calculate unanswered questions for submit confirmation modal
  const unansweredIndices = examPaper.questions
    .map((q, idx) => {
      const ans = answers[q.id];
      if (!ans) return idx;
      if (q.questionType === 'SINGLE_CHOICE' || q.questionType === 'MULTIPLE_CHOICE') {
        return ans.selectedOptionIds && ans.selectedOptionIds.length > 0 ? -1 : idx;
      }
      if (q.questionType === 'NUMERIC' || q.questionType === 'ESSAY_TEXT') {
        return ans.textAnswer && ans.textAnswer.trim().length > 0 ? -1 : idx;
      }
      return idx;
    })
    .filter((idx) => idx !== -1);

  const answeredCount = examPaper.questions.length - unansweredIndices.length;
  const currentQuestion: QuestionInPaper = examPaper.questions[currentQuestionIndex];
  const currentAnswer = answers[currentQuestion?.id] || {};
  const isFirstQuestion = currentQuestionIndex === 0;
  const isLastQuestion = currentQuestionIndex === examPaper.questions.length - 1;

  return (
    <ProctoringShield
      attemptId={examPaper?.attemptId || attemptId}
      examId={examPaper?.examId}
      realtimeToken={examPaper?.realtimeToken}
      realtimeWsUrl={examPaper?.realtimeWsUrl}
      isExamActive={isExamActive}
      isSubmitting={isSubmitting || hasSubmitted}
      settings={proctoringSettings}
      onViolation={handleClientViolation}
      onServerAlert={handleServerAlert}
      onExamClosed={handleExamClosed}
    >
      <div className="min-h-screen flex flex-col bg-[#0D1117] text-[#E6EDF3]">
        {/* Fixed Top Bar */}
        <ExamTopBar
          examTitle={examPaper.examTitle}
          candidateName={examPaper.candidateName}
          remainingSeconds={remainingSeconds}
          totalDurationSeconds={examPaper.durationMinutes * 60}
          isSaving={isSaving}
          lastSavedAt={lastSavedAt}
          isSubmitting={isSubmitting}
          onSubmitClick={handleOpenSubmitModal}
          onTimerExpire={handleAutoSubmitOnExpire}
          onToggleFullscreen={handleToggleFullscreen}
          isFullscreen={isFullscreen}
          proctoringSettings={proctoringSettings}
        />

        {/* Main Workspace */}
        <main className="flex-1 max-w-7xl w-full mx-auto p-3 sm:p-6 lg:p-8 overflow-x-hidden">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-6 lg:gap-8 items-start">
            {/* Left Column: Active Question Workspace */}
            <div className="lg:col-span-8 xl:col-span-9 flex flex-col space-y-4 sm:space-y-6 min-w-0">
              {/* Question Card */}
              {currentQuestion && (
                <QuestionCard
                  question={currentQuestion}
                  questionNumber={currentQuestionIndex + 1}
                  selectedOptionIds={currentAnswer.selectedOptionIds || []}
                  textAnswer={currentAnswer.textAnswer || ''}
                  onOptionSelect={handleOptionSelect}
                  onTextChange={handleTextChange}
                />
              )}

              {/* Bottom Question Controls / Navigation Bar */}
              <div className="flex items-center justify-between gap-2 sm:gap-4 p-2.5 sm:p-4 rounded-2xl bg-[#161B22] border border-[#30363D] shadow-xl max-w-full">
                <button
                  type="button"
                  onClick={prevQuestion}
                  disabled={isFirstQuestion}
                  className="py-2 px-3 sm:py-2.5 sm:px-4 rounded-xl bg-[#0D1117] hover:bg-[#21262D] text-zinc-300 border border-[#30363D] text-xs sm:text-sm font-medium transition-colors flex items-center gap-1.5 sm:gap-2 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed focus:outline-none focus:ring-2 focus:ring-indigo-500 shrink-0"
                >
                  <ChevronLeft className="w-4 h-4 shrink-0" />
                  <span className="hidden sm:inline">Câu trước</span>
                  <span className="sm:hidden">Trước</span>
                </button>

                {/* Question index indicator / Mobile drawer trigger */}
                <button
                  type="button"
                  onClick={() => setShowMobileNav(true)}
                  className="py-1.5 px-2.5 sm:py-2 sm:px-3 rounded-xl bg-[#0D1117] hover:bg-[#21262D] text-zinc-300 border border-[#30363D] text-xs font-mono font-medium transition-colors flex items-center gap-1.5 cursor-pointer hover:border-indigo-500/40"
                  title="Bấm để mở danh sách toàn bộ câu hỏi"
                >
                  <ListChecks className="w-3.5 h-3.5 text-indigo-400 shrink-0" />
                  <span>
                    Câu <strong className="text-[#E6EDF3] font-bold">{currentQuestionIndex + 1}</strong>
                    <span className="text-zinc-500">/{examPaper.questions.length}</span>
                  </span>
                </button>

                {isLastQuestion ? (
                  <button
                    type="button"
                    onClick={handleOpenSubmitModal}
                    disabled={isSubmitting}
                    className="py-2 px-3 sm:py-2.5 sm:px-5 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-semibold text-xs sm:text-sm shadow-md shadow-emerald-600/20 hover:shadow-emerald-600/30 transition-all flex items-center gap-1.5 sm:gap-2 cursor-pointer disabled:opacity-50 shrink-0"
                  >
                    <Send className="w-4 h-4 shrink-0" />
                    <span>Nộp bài</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={nextQuestion}
                    className="py-2 px-3 sm:py-2.5 sm:px-5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-semibold text-xs sm:text-sm shadow-md shadow-indigo-600/20 hover:shadow-indigo-600/30 transition-all flex items-center gap-1.5 sm:gap-2 cursor-pointer focus:outline-none focus:ring-2 focus:ring-indigo-400 shrink-0"
                  >
                    <span className="hidden sm:inline">Câu tiếp theo</span>
                    <span className="sm:hidden">Tiếp</span>
                    <ChevronRight className="w-4 h-4 shrink-0" />
                  </button>
                )}
              </div>
            </div>

            {/* Right Column: Question Navigator Sidebar (Visible on desktop) */}
            <div className="hidden lg:block lg:col-span-4 xl:col-span-3 lg:sticky lg:top-24">
              <QuestionNavigator
                questions={examPaper.questions}
                currentIndex={currentQuestionIndex}
                answers={answers}
                onSelectQuestion={setCurrentQuestionIndex}
                onSubmitClick={handleOpenSubmitModal}
                isSubmitting={isSubmitting}
              />
            </div>
          </div>
        </main>

        {/* Mobile Question Navigator Drawer / Modal */}
        {showMobileNav && (
          <div
            role="dialog"
            aria-modal="true"
            className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/80 backdrop-blur-sm p-0 sm:p-4 select-none animate-in fade-in duration-200"
            onClick={() => setShowMobileNav(false)}
          >
            <div
              className="w-full max-w-lg bg-[#161B22] border-t sm:border border-[#30363D] rounded-t-3xl sm:rounded-2xl p-4 sm:p-5 shadow-2xl max-h-[85vh] flex flex-col animate-in slide-in-from-bottom duration-250"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex-1 overflow-y-auto pr-1">
                <QuestionNavigator
                  questions={examPaper.questions}
                  currentIndex={currentQuestionIndex}
                  answers={answers}
                  onSelectQuestion={(idx) => {
                    setCurrentQuestionIndex(idx);
                    setShowMobileNav(false);
                  }}
                  onSubmitClick={() => {
                    setShowMobileNav(false);
                    handleOpenSubmitModal();
                  }}
                  onClose={() => setShowMobileNav(false)}
                  isSubmitting={isSubmitting}
                  className="border-0 p-0 shadow-none bg-transparent"
                />
              </div>
            </div>
          </div>
        )}

        {/* Mandatory Fullscreen Re-entry Prompt (Only when candidate exited fullscreen during active exam) */}
        {showFullscreenPrompt && !isDisqualified && !isFullscreen && isExamActive && (
          <div
            role="dialog"
            aria-modal="true"
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 backdrop-blur-2xl p-4 select-none animate-in fade-in"
          >
            <div className="relative w-full max-w-md rounded-2xl bg-[#161B22] border border-[#30363D] shadow-2xl p-6 sm:p-8 text-center text-zinc-100">
              <div className="mx-auto mb-4 w-14 h-14 rounded-2xl bg-rose-500/15 border border-rose-500/30 flex items-center justify-center text-rose-400">
                <Maximize2 className="w-7 h-7" />
              </div>

              <h2 className="text-xl font-bold text-[#E6EDF3] tracking-tight mb-2">
                Bạn đã thoát chế độ Toàn màn hình
              </h2>

              <p className="text-xs sm:text-sm text-zinc-300 leading-relaxed mb-6 font-normal">
                Yêu cầu làm bài ở chế độ Toàn màn hình để bảo đảm sự tập trung cao nhất. Vui lòng quay lại toàn màn hình để tiếp tục làm bài.
              </p>

              <button
                type="button"
                onClick={handleEnterFullscreen}
                className="w-full py-3.5 px-6 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-semibold text-sm shadow-lg shadow-indigo-600/30 transition-all flex items-center justify-center gap-2 cursor-pointer"
              >
                <Maximize2 className="w-4 h-4" />
                Quay lại Toàn màn hình
              </button>
            </div>
          </div>
        )}

        {/* Proctoring Warning Modal (Non-dismissable until acknowledged) */}
        <ExamWarningModal
          isOpen={warningModalOpen && !isDisqualified && !isSubmitting && !hasSubmitted}
          violationCount={violationCount}
          maxAllowed={examPaper.maxViolations || 5}
          message={warningMessage}
          onAcknowledge={() => setWarningModalOpen(false)}
        />

        {/* Disqualified Overlay (Total Blockade) */}
        <ExamDisqualifiedOverlay
          isOpen={isDisqualified}
          reason="Bạn đã gián đoạn làm bài quá số lần quy định hoặc người quản trị đã yêu cầu dừng phiên làm bài."
          onExit={async () => {
            await exitFullscreenSafely();
            router.push('/');
          }}
        />

        {/* Submit Confirmation Modal */}
        <SubmitConfirmModal
          isOpen={isSubmitModalOpen}
          onClose={() => setIsSubmitModalOpen(false)}
          onConfirm={handleConfirmSubmit}
          totalQuestions={examPaper.questions.length}
          answeredCount={answeredCount}
          unansweredIndices={unansweredIndices}
          onJumpToQuestion={setCurrentQuestionIndex}
          isSubmitting={isSubmitting || hasSubmitted}
        />

        {/* Guest Candidate Info Modal (Re-authentication) */}
        <GuestInfoModal
          isOpen={showGuestModal}
          accessCode={!isUUID(attemptId) ? attemptId : undefined}
          isLoading={isStartingGuestExam}
          onConfirm={handleGuestInfoConfirm}
          onCancel={() => router.push('/exam')}
        />

        {/* Camera Proctoring Monitor & Mandatory Gate */}
        {isCameraRequired && !isDisqualified && !isSubmitting && !hasSubmitted && (
          <CameraProctoringMonitor
            attemptId={examPaper?.attemptId || attemptId}
            isCameraProctoringEnabled={Boolean(examPaper?.isCameraProctoringEnabled)}
            isTerminated={isDisqualified || isSubmitting || hasSubmitted}
            onViolation={handleCameraViolation}
            onCameraGatePassed={() => {
              setIsCameraReady(true);
              setShowFullscreenPrompt(false);
            }}
            onCameraReadyChange={setIsCameraReady}
          />
        )}
      </div>
    </ProctoringShield>
  );
}
