'use client';

import { useEffect, useState, useRef, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import toast from 'react-hot-toast';
import { useExamStore, type CandidateAnswerState } from '@/stores/examStore';
import { candidateSessionService } from '@/services/candidateSession.service';
import { stopAllAppWebcams } from '@/lib/webcamManager';
import { exitFullscreenSafely, isExitingFullscreenSafely } from '@/lib/fullscreenManager';
import type {
  ViolationType,
  ViolationAlertResponse,
  ProctoringSettings,
} from '@/types/proctoring';
import { DEFAULT_PROCTORING_SETTINGS } from '@/types/proctoring';
import type { SaveAnswerRequest } from '@/types/candidateAnswer';

export const isUUID = (str: string) =>
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(str);

export const normalizeAnswers = (
  rawSavedAnswers?: Record<string, any>
): Record<string, CandidateAnswerState> => {
  if (!rawSavedAnswers || typeof rawSavedAnswers !== 'object') return {};

  const normalized: Record<string, CandidateAnswerState> = {};
  for (const [key, val] of Object.entries(rawSavedAnswers)) {
    if (!val) continue;

    const qId = String(val.questionId || key);
    const selectedOptionIds = Array.isArray(val.selectedOptionIds)
      ? val.selectedOptionIds.map((id: any) => String(id))
      : val.selectedOptionIds instanceof Set
      ? Array.from(val.selectedOptionIds).map((id: any) => String(id))
      : [];

    const textAnswer = typeof val.textAnswer === 'string' ? val.textAnswer : '';

    const item: CandidateAnswerState = {
      selectedOptionIds,
      textAnswer,
    };

    normalized[qId] = item;
    normalized[qId.toLowerCase()] = item;
    normalized[key.toLowerCase()] = item;
  }
  return normalized;
};

/**
 * Custom hook encapsulating the exam runner lifecycle: session loading/resumption,
 * guest onboarding, fullscreen enforcement, countdown timer, debounced auto-save,
 * violation reporting, and safe submission cleanup.
 */
export function useExamRunnerSession(attemptId: string) {
  const router = useRouter();

  const {
    examPaper,
    currentQuestionIndex,
    remainingSeconds,
    answers,
    isSaving,
    lastSavedAt,
    isSubmitting,
    violationCount,
    isDisqualified,
    initExam,
    loadSavedAnswers,
    setCurrentQuestionIndex,
    nextQuestion,
    prevQuestion,
    updateOptionAnswer,
    updateTextAnswer,
    decrementTimer,
    setSaving,
    markSaved,
    setSubmitting,
    recordViolation,
  } = useExamStore();

  const [isLoadingPaper, setIsLoadingPaper] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [showFullscreenPrompt, setShowFullscreenPrompt] = useState(false);
  const [showMobileNav, setShowMobileNav] = useState(false);

  const [showGuestModal, setShowGuestModal] = useState(false);
  const [isStartingGuestExam, setIsStartingGuestExam] = useState(false);

  const [warningModalOpen, setWarningModalOpen] = useState(false);
  const [warningMessage, setWarningMessage] = useState<string>('');
  const [isSubmitModalOpen, setIsSubmitModalOpen] = useState(false);
  const [hasSubmitted, setHasSubmitted] = useState(false);
  const isSubmissionStartedRef = useRef(false);

  const [isCameraReady, setIsCameraReady] = useState(false);

  const [proctoringSettings, setProctoringSettings] = useState<ProctoringSettings>({
    ...DEFAULT_PROCTORING_SETTINGS,
    enabled: false,
  });

  useEffect(() => {
    if (examPaper) {
      const isEnabled = Boolean(examPaper.isProctoringEnabled);
      setProctoringSettings((prev) => ({
        ...prev,
        enabled: isEnabled,
      }));
    }
  }, [examPaper?.isProctoringEnabled]);

  const autoSaveTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pendingSavePayloadRef = useRef<SaveAnswerRequest | null>(null);

  const stopAllWebcamHardwareTracks = useCallback(() => {
    try {
      stopAllAppWebcams();
      if (typeof document !== 'undefined') {
        const videoElements = document.querySelectorAll('video');
        videoElements.forEach((vid) => {
          try {
            vid.pause();
            if (vid.srcObject && vid.srcObject instanceof MediaStream) {
              vid.srcObject.getTracks().forEach((track) => {
                track.stop();
                track.enabled = false;
              });
              vid.srcObject = null;
            }
          } catch {}
        });
      }
    } catch (err) {
      console.warn('[ExamRunner] Error stopping camera tracks:', err);
    }
  }, []);

  const isCameraRequired = Boolean(
    examPaper?.isProctoringEnabled && examPaper?.isCameraProctoringEnabled
  );

  const isExamActive =
    !isLoadingPaper &&
    !loadError &&
    !showGuestModal &&
    !isDisqualified &&
    !isSubmitting &&
    !hasSubmitted &&
    (!isCameraRequired || isCameraReady);

  const handleGuestInfoConfirm = async (name: string, identifier: string) => {
    setIsStartingGuestExam(true);
    try {
      if (!isUUID(attemptId)) {
        const paper = await candidateSessionService.startExam({
          accessCode: attemptId.toUpperCase(),
          guestName: name,
          guestIdentifier: identifier,
        });
        setShowGuestModal(false);
        if (paper && paper.attemptId) {
          initExam(paper);
          if (typeof window !== 'undefined') {
            window.history.replaceState(null, '', `/exam/${paper.attemptId}`);
          }
          try {
            const resumeData = await candidateSessionService.resumeSession(paper.attemptId);
            const activePaper = resumeData.paper || resumeData.examPaper || paper;
            initExam(activePaper);
            const redisAnswers = normalizeAnswers(resumeData.savedAnswers);
            loadSavedAnswers(redisAnswers);
          } catch {
            // Paper already initialized
          }
        }
      } else {
        const response = await candidateSessionService.resumeSession(attemptId);
        setShowGuestModal(false);
        const paper = response.paper || response.examPaper;
        if (paper) {
          initExam(paper);
          const redisAnswers = normalizeAnswers(response.savedAnswers);
          loadSavedAnswers(redisAnswers);
        }
      }
    } catch (err) {
      console.error('Failed to initialize guest exam session:', err);
    } finally {
      setIsStartingGuestExam(false);
    }
  };

  // Initial load & session resumption
  useEffect(() => {
    let isMounted = true;

    const loadExamSession = async () => {
      setIsLoadingPaper(true);
      setLoadError(null);
      try {
        if (!isUUID(attemptId)) {
          const token =
            typeof window !== 'undefined'
              ? localStorage.getItem('token') || localStorage.getItem('accessToken')
              : null;
          const guestName =
            typeof window !== 'undefined'
              ? localStorage.getItem('quicktest_guest_name')
              : null;
          const guestId =
            typeof window !== 'undefined'
              ? localStorage.getItem('quicktest_guest_id')
              : null;

          if (!token && (!guestName || !guestId)) {
            setIsLoadingPaper(false);
            setShowGuestModal(true);
            return;
          }

          const paper = await candidateSessionService.startExam({
            accessCode: attemptId.toUpperCase(),
            guestName: !token ? (guestName || undefined) : undefined,
            guestIdentifier: !token ? (guestId || undefined) : undefined,
          });
          if (!isMounted) return;

          if (paper && paper.attemptId) {
            try {
              const resumeData = await candidateSessionService.resumeSession(paper.attemptId);
              const activePaper = resumeData.paper || resumeData.examPaper || paper;
              initExam(activePaper);

              const redisAnswers = normalizeAnswers(resumeData.savedAnswers);
              const localBackupStr =
                typeof window !== 'undefined'
                  ? localStorage.getItem(`quicktest_exam_answers_${paper.attemptId}`)
                  : null;
              const localBackup = localBackupStr ? JSON.parse(localBackupStr) : {};
              const merged = { ...localBackup, ...redisAnswers };

              loadSavedAnswers(merged);
            } catch {
              initExam(paper);
            }

            if (typeof window !== 'undefined') {
              window.history.replaceState(null, '', `/exam/${paper.attemptId}`);
            }
          } else {
            throw new Error('Không thể khởi tạo bài làm với mã này.');
          }
        } else {
          const response = await candidateSessionService.resumeSession(attemptId);
          if (!isMounted) return;

          const paper = response.paper || response.examPaper;
          if (paper) {
            initExam(paper);

            const redisAnswers = normalizeAnswers(response.savedAnswers);
            const localBackupStr =
              typeof window !== 'undefined'
                ? localStorage.getItem(`quicktest_exam_answers_${attemptId}`)
                : null;
            const localBackup = localBackupStr ? JSON.parse(localBackupStr) : {};
            const merged = { ...localBackup, ...redisAnswers };

            loadSavedAnswers(merged);
          } else {
            throw new Error('Không tìm thấy dữ liệu câu hỏi cho phiên làm bài này.');
          }
        }
      } catch (err: unknown) {
        console.error('Failed to load exam session:', err);
        if (!isMounted) return;

        const axiosErr = err as {
          response?: { status?: number; data?: { message?: string } };
          message?: string;
        };
        const backendMessage = axiosErr?.response?.data?.message;
        const statusCode = axiosErr?.response?.status;

        if (
          isUUID(attemptId) &&
          statusCode === 400 &&
          backendMessage?.toLowerCase().includes('not in progress')
        ) {
          router.replace(`/exam/${attemptId}/result`);
          return;
        }

        setLoadError(
          backendMessage ||
            axiosErr?.message ||
            'Không thể tải phiên làm bài. Phiên thi có thể đã kết thúc hoặc không hợp lệ.'
        );
      } finally {
        if (isMounted) {
          setIsLoadingPaper(false);
          setShowFullscreenPrompt(false);
        }
      }
    };

    loadExamSession();

    return () => {
      isMounted = false;
      if (autoSaveTimerRef.current) {
        clearTimeout(autoSaveTimerRef.current);
      }
    };
  }, [attemptId, initExam, loadSavedAnswers, router]);

  // Terminate webcam & fullscreen immediately when disqualified or submitted
  useEffect(() => {
    if (isDisqualified || hasSubmitted || isSubmitting) {
      setShowFullscreenPrompt(false);
      setWarningModalOpen(false);
      exitFullscreenSafely();
      stopAllWebcamHardwareTracks();
    }
  }, [isDisqualified, hasSubmitted, isSubmitting, stopAllWebcamHardwareTracks]);

  // Ensure webcam tracks are stopped when leaving page
  useEffect(() => {
    return () => {
      stopAllWebcamHardwareTracks();
      exitFullscreenSafely();
    };
  }, [stopAllWebcamHardwareTracks]);

  // Fullscreen state tracking
  useEffect(() => {
    const handleFullscreenChange = () => {
      const isNowFull = !!document.fullscreenElement;
      setIsFullscreen(isNowFull);

      if (isNowFull || isExitingFullscreenSafely()) {
        setShowFullscreenPrompt(false);
        return;
      }

      if (
        proctoringSettings.enabled &&
        proctoringSettings.detectFullscreenExit &&
        !isDisqualified &&
        !isSubmitting &&
        isExamActive
      ) {
        setShowFullscreenPrompt(true);
      }
    };

    document.addEventListener('fullscreenchange', handleFullscreenChange);
    return () => {
      document.removeEventListener('fullscreenchange', handleFullscreenChange);
    };
  }, [
    proctoringSettings.enabled,
    proctoringSettings.detectFullscreenExit,
    isDisqualified,
    isSubmitting,
    isExamActive,
  ]);

  const ensureFullscreenIfProctoring = useCallback(() => {
    if (
      proctoringSettings.enabled &&
      typeof document !== 'undefined' &&
      !document.fullscreenElement &&
      typeof document.documentElement?.requestFullscreen === 'function'
    ) {
      document.documentElement.requestFullscreen().catch(() => {});
    }
  }, [proctoringSettings.enabled]);

  const handleEnterFullscreen = async () => {
    try {
      if (
        typeof document !== 'undefined' &&
        !document.fullscreenElement &&
        typeof document.documentElement?.requestFullscreen === 'function'
      ) {
        await document.documentElement.requestFullscreen();
      }
    } catch (err) {
      console.warn('Fullscreen request denied by user/browser:', err);
    } finally {
      setShowFullscreenPrompt(false);
    }
  };

  const handleToggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement) {
        await document.documentElement.requestFullscreen();
      } else {
        await document.exitFullscreen();
      }
    } catch (err) {
      console.warn('Error toggling fullscreen:', err);
    }
  };

  // Countdown timer (1s interval)
  useEffect(() => {
    if (!isExamActive || remainingSeconds <= 0) return;

    const timerId = setInterval(() => {
      decrementTimer();
    }, 1000);

    return () => clearInterval(timerId);
  }, [isExamActive, remainingSeconds, decrementTimer]);

  const submitAndNavigate = useCallback(async () => {
    if (isSubmissionStartedRef.current || isDisqualified) return;
    isSubmissionStartedRef.current = true;

    setHasSubmitted(true);
    setSubmitting(true);
    setIsSubmitModalOpen(false);
    setWarningModalOpen(false);
    setShowFullscreenPrompt(false);

    await exitFullscreenSafely();
    stopAllWebcamHardwareTracks();

    const activeAttemptId = examPaper?.attemptId || attemptId;

    if (autoSaveTimerRef.current) {
      clearTimeout(autoSaveTimerRef.current);
      autoSaveTimerRef.current = null;
    }

    if (pendingSavePayloadRef.current) {
      try {
        await candidateSessionService.autoSaveAnswer(
          activeAttemptId,
          pendingSavePayloadRef.current
        );
      } catch {
        // Continue with submission regardless
      }
      pendingSavePayloadRef.current = null;
    }

    try {
      await candidateSessionService.submitExam(activeAttemptId);
    } catch (err) {
      console.error('Submit exam error:', err);
    }
    router.push(`/exam/${activeAttemptId}/result`);
  }, [attemptId, examPaper?.attemptId, isDisqualified, router, setSubmitting, stopAllWebcamHardwareTracks]);

  const handleAutoSubmitOnExpire = useCallback(async () => {
    await submitAndNavigate();
  }, [submitAndNavigate]);

  const handleExamClosed = useCallback(
    async (reasonMessage?: string) => {
      if (isSubmissionStartedRef.current || isSubmitting || isDisqualified) return;
      toast.error(
        reasonMessage || 'Phiên làm bài đã kết thúc! Hệ thống đang tự động nộp bài...',
        { id: 'exam-closed-toast', duration: 4000, icon: '🛑' }
      );
      await submitAndNavigate();
    },
    [isDisqualified, isSubmitting, submitAndNavigate]
  );

  const scheduleAutoSave = useCallback(
    (payload: SaveAnswerRequest) => {
      pendingSavePayloadRef.current = payload;
      setSaving(true);

      if (autoSaveTimerRef.current) {
        clearTimeout(autoSaveTimerRef.current);
      }

      autoSaveTimerRef.current = setTimeout(async () => {
        if (!pendingSavePayloadRef.current) return;

        const activeAttemptId = examPaper?.attemptId || attemptId;
        try {
          await candidateSessionService.autoSaveAnswer(
            activeAttemptId,
            pendingSavePayloadRef.current
          );
          markSaved();
        } catch (err: any) {
          console.warn('[AutoSave] Failed to save answer payload silently:', err);
          setSaving(false);
          const status = err?.response?.status;
          const errorMsg = err?.response?.data?.message || err?.message || '';
          if (
            status === 409 ||
            (typeof errorMsg === 'string' && errorMsg.includes('SESSION_EVICTED'))
          ) {
            if (typeof window !== 'undefined') {
              window.dispatchEvent(
                new CustomEvent('quicktest:session-evicted', {
                  detail: {
                    message:
                      typeof errorMsg === 'string'
                        ? errorMsg.replace('SESSION_EVICTED:', '').trim()
                        : undefined,
                  },
                })
              );
            }
          } else if (
            typeof errorMsg === 'string' &&
            (errorMsg.toLowerCase().includes('closed') ||
              errorMsg.toLowerCase().includes('đã đóng') ||
              errorMsg.toLowerCase().includes('kết thúc'))
          ) {
            handleExamClosed('Phiên làm bài đã kết thúc! Hệ thống đang tự động nộp bài...');
          } else if (
            typeof errorMsg === 'string' &&
            (errorMsg.toLowerCase().includes('disqualified') ||
              errorMsg.toLowerCase().includes('đình chỉ'))
          ) {
            recordViolation(999, true);
          }
        }
      }, 800);
    },
    [attemptId, examPaper, setSaving, markSaved, handleExamClosed, recordViolation]
  );

  // Sync answers state to localStorage backup
  useEffect(() => {
    const activeAttemptId = examPaper?.attemptId || attemptId;
    if (activeAttemptId && Object.keys(answers).length > 0) {
      try {
        localStorage.setItem(
          `quicktest_exam_answers_${activeAttemptId}`,
          JSON.stringify(answers)
        );
      } catch {
        // Ignored
      }
    }
  }, [answers, attemptId, examPaper?.attemptId]);

  // Flush pending save immediately on page exit or tab switch
  useEffect(() => {
    const handleExit = () => {
      if (pendingSavePayloadRef.current) {
        const activeAttemptId = examPaper?.attemptId || attemptId;
        candidateSessionService
          .autoSaveAnswer(activeAttemptId, pendingSavePayloadRef.current)
          .catch(() => {});
        pendingSavePayloadRef.current = null;
      }
    };

    window.addEventListener('pagehide', handleExit);
    window.addEventListener('beforeunload', handleExit);

    return () => {
      handleExit();
      window.removeEventListener('pagehide', handleExit);
      window.removeEventListener('beforeunload', handleExit);
    };
  }, [attemptId, examPaper?.attemptId]);

  const handleOptionSelect = (optionId: string, isMultiple: boolean) => {
    if (!examPaper) return;
    ensureFullscreenIfProctoring();
    const currentQuestion = examPaper.questions[currentQuestionIndex];
    if (!currentQuestion) return;

    updateOptionAnswer(currentQuestion.id, optionId, isMultiple);

    const existing = answers[currentQuestion.id]?.selectedOptionIds || [];
    let updated: string[] = [];
    if (isMultiple) {
      updated = existing.includes(optionId)
        ? existing.filter((id) => id !== optionId)
        : [...existing, optionId];
    } else {
      updated = [optionId];
    }

    scheduleAutoSave({
      questionId: currentQuestion.id,
      selectedOptionIds: updated,
    });
  };

  const handleTextChange = (text: string) => {
    if (!examPaper) return;
    ensureFullscreenIfProctoring();
    const currentQuestion = examPaper.questions[currentQuestionIndex];
    if (!currentQuestion) return;

    updateTextAnswer(currentQuestion.id, text);

    scheduleAutoSave({
      questionId: currentQuestion.id,
      textAnswer: text,
    });
  };

  const handleClientViolation = (type: ViolationType, description: string) => {
    if (type === 'MULTI_SCREEN_DETECTED') {
      return;
    }
    setWarningMessage(description);
    setWarningModalOpen(true);
  };

  const handleServerAlert = (alert: ViolationAlertResponse) => {
    recordViolation(alert.violationCount, alert.disqualified);

    if (alert.disqualified) {
      setWarningModalOpen(false);
    } else if (alert.violationType !== 'MULTI_SCREEN_DETECTED') {
      setWarningMessage(alert.message || 'Cảnh báo gián đoạn quá trình làm bài.');
      setWarningModalOpen(true);
    }
  };

  const handleCameraViolation = async (
    type: ViolationType,
    description: string,
    evidenceUrl?: string
  ) => {
    const activeAttemptId = examPaper?.attemptId || attemptId;
    try {
      const alert = await candidateSessionService.reportViolation(activeAttemptId, {
        violationType: type,
        description,
        evidenceUrl,
      });
      if (alert) {
        handleServerAlert(alert);
      } else {
        handleClientViolation(type, description);
      }
    } catch (err) {
      console.error('[ExamRunner] Failed to report camera violation:', err);
      handleClientViolation(type, description);
    }
  };

  return {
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
    isCameraReady,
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
    handleOpenSubmitModal: () => setIsSubmitModalOpen(true),
    handleConfirmSubmit: submitAndNavigate,
  };
}
