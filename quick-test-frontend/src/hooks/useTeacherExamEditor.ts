'use client';

import { useEffect, useState, useCallback } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { useForm } from 'react-hook-form';
import toast from 'react-hot-toast';
import { examService } from '@/services/exam.service';
import { formatDateTimeForPayload } from '@/lib/utils';
import { useAuthStore } from '@/stores/authStore';
import { connectWebSocket, subscribeTopic } from '@/lib/socket';
import type { ExamDetailResponse, ExamUpdateRequest } from '@/types/exam';

export interface ExamSettingsFormData {
  title: string;
  description?: string;
  durationMinutes: number;
  maxAttempts: number;
  shuffleQuestions: boolean;
  shuffleOptions: boolean;
  isProctoringEnabled: boolean;
  isCameraProctoringEnabled: boolean;
  showResultsToStudents: boolean;
  maxViolations: number;
  isPrivate: boolean;
  startTime?: string;
  endTime?: string;
}

/**
 * Custom hook managing the Teacher Exam Editor page state: exam loading,
 * WebSocket media sync, settings form submission, and publish/close/republish/duplicate/delete actions.
 */
export function useTeacherExamEditor() {
  const params = useParams();
  const router = useRouter();
  const examId = params?.id as string;

  const [exam, setExam] = useState<ExamDetailResponse | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'questions' | 'settings'>('questions');
  const [isCopied, setIsCopied] = useState(false);

  const [isPublishing, setIsPublishing] = useState(false);
  const [isClosing, setIsClosing] = useState(false);
  const [isSavingSettings, setIsSavingSettings] = useState(false);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  const [isRepublishModalOpen, setIsRepublishModalOpen] = useState(false);
  const [republishStartTime, setRepublishStartTime] = useState<string>('');
  const [republishEndTime, setRepublishEndTime] = useState<string>('');
  const [republishDuration, setRepublishDuration] = useState<number>(45);
  const [isRepublishing, setIsRepublishing] = useState(false);

  const [isDuplicateModalOpen, setIsDuplicateModalOpen] = useState(false);
  const [duplicateTitle, setDuplicateTitle] = useState<string>('');
  const [isDuplicating, setIsDuplicating] = useState(false);

  const form = useForm<ExamSettingsFormData>();
  const { reset, watch, setValue } = form;

  const isProctoringSettingEnabled = watch('isProctoringEnabled');
  useEffect(() => {
    if (!isProctoringSettingEnabled) {
      setValue('isCameraProctoringEnabled', false);
    }
  }, [isProctoringSettingEnabled, setValue]);

  const fetchExamDetail = useCallback(async () => {
    if (!examId) return;
    try {
      const data = await examService.getExamDetail(examId);
      setExam(data);
      reset({
        title: data.title,
        description: data.description || '',
        durationMinutes: data.durationMinutes,
        maxAttempts: data.maxAttempts || 1,
        shuffleQuestions: data.shuffleQuestions,
        shuffleOptions: data.shuffleOptions,
        isProctoringEnabled: data.isProctoringEnabled ?? false,
        isCameraProctoringEnabled: data.isCameraProctoringEnabled ?? false,
        showResultsToStudents: data.showResultsToStudents ?? true,
        maxViolations: data.maxViolations ?? 5,
        isPrivate: data.isPrivate ?? true,
        startTime: data.startTime ? data.startTime.slice(0, 16) : '',
        endTime: data.endTime ? data.endTime.slice(0, 16) : '',
      });
    } catch {
      // Error toast is handled automatically by axios interceptor
    } finally {
      setIsLoading(false);
    }
  }, [examId, reset]);

  useEffect(() => {
    fetchExamDetail();
  }, [fetchExamDetail]);

  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);

  useEffect(() => {
    if (!examId || !isAuthenticated) return;

    let sub: { unsubscribe: () => void } | null = null;

    connectWebSocket(undefined, () => {
      sub = subscribeTopic(`/topic/exams/${examId}/questions`, (message: any) => {
        try {
          const payload = typeof message?.body === 'string' ? JSON.parse(message.body) : message;
          if (payload?.type === 'QUESTION_MEDIA_UPLOADED') {
            fetchExamDetail();
          }
        } catch (err) {
          console.error('Error handling live question update:', err);
        }
      });
    });

    return () => {
      if (sub && typeof sub.unsubscribe === 'function') {
        sub.unsubscribe();
      }
    };
  }, [examId, isAuthenticated, fetchExamDetail]);

  useEffect(() => {
    const hasPendingMedia = exam?.questions?.some(
      (q) =>
        q.imageUrl?.startsWith('pending:') ||
        q.options?.some((opt) => opt.imageUrl?.startsWith('pending:'))
    );

    if (!hasPendingMedia) return;

    const interval = setInterval(() => {
      fetchExamDetail();
    }, 3000);

    return () => clearInterval(interval);
  }, [exam?.questions, fetchExamDetail]);

  const handleCopyAccessCode = () => {
    if (!exam?.accessCode) return;
    navigator.clipboard.writeText(exam.accessCode);
    setIsCopied(true);
    toast.success(`Đã sao chép mã tham gia: ${exam.accessCode}`);
    setTimeout(() => setIsCopied(false), 2500);
  };

  const handlePublish = async () => {
    if (!exam) return;
    if (!exam.questions || exam.questions.length === 0) {
      toast.error('Bộ câu hỏi cần có ít nhất 1 câu hỏi trước khi xuất bản.');
      return;
    }

    setIsPublishing(true);
    try {
      const updated = await examService.publishExam(exam.id);
      setExam(updated);
    } catch {
      // Handled by Axios Interceptor
    } finally {
      setIsPublishing(false);
    }
  };

  const handleClose = async () => {
    if (!exam) return;
    setIsClosing(true);
    try {
      const updated = await examService.closeExam(exam.id);
      setExam(updated);
    } catch {
      // Handled by Axios Interceptor
    } finally {
      setIsClosing(false);
    }
  };

  const handleDeleteExam = async () => {
    if (!exam) return;
    setIsDeleting(true);
    try {
      await examService.deleteExam(exam.id);
      router.push('/teacher/exams');
    } catch {
      // Handled by Axios Interceptor
    } finally {
      setIsDeleting(false);
      setIsDeleteModalOpen(false);
    }
  };

  const handleOpenRepublishModal = () => {
    if (!exam) return;
    setRepublishDuration(exam.durationMinutes || 45);

    const tomorrow = new Date(Date.now() + 24 * 60 * 60 * 1000);
    const tzOffset = tomorrow.getTimezoneOffset() * 60000;
    const localISOTomorrow = new Date(tomorrow.getTime() - tzOffset).toISOString().slice(0, 16);
    setRepublishEndTime(localISOTomorrow);

    const now = new Date();
    const localISONow = new Date(now.getTime() - tzOffset).toISOString().slice(0, 16);
    setRepublishStartTime(localISONow);
    setIsRepublishModalOpen(true);
  };

  const handleConfirmRepublish = async () => {
    if (!exam) return;

    if (republishEndTime) {
      const endTimestamp = new Date(republishEndTime).getTime();
      if (endTimestamp <= Date.now()) {
        toast.error('Thời gian kết thúc phải sau thời điểm hiện tại.');
        return;
      }
    }

    setIsRepublishing(true);
    try {
      const updated = await examService.republishExam(exam.id, {
        startTime: republishStartTime ? formatDateTimeForPayload(republishStartTime) : null,
        endTime: republishEndTime ? formatDateTimeForPayload(republishEndTime) : null,
        durationMinutes: Number(republishDuration) || undefined,
      });
      setExam(updated);
      reset({
        title: updated.title,
        description: updated.description || '',
        durationMinutes: updated.durationMinutes,
        maxAttempts: updated.maxAttempts || 1,
        shuffleQuestions: updated.shuffleQuestions,
        shuffleOptions: updated.shuffleOptions,
        startTime: updated.startTime ? updated.startTime.slice(0, 16) : '',
        endTime: updated.endTime ? updated.endTime.slice(0, 16) : '',
      });
      setIsRepublishModalOpen(false);
    } catch {
      // Handled by Axios Interceptor
    } finally {
      setIsRepublishing(false);
    }
  };

  const handleOpenDuplicateModal = () => {
    if (!exam) return;
    const titleBase = exam.title.replace(/^\[Bản sao\]\s*/, '');
    setDuplicateTitle(`[Bản sao] ${titleBase}`);
    setIsDuplicateModalOpen(true);
  };

  const handleConfirmDuplicate = async () => {
    if (!exam) return;
    setIsDuplicating(true);
    try {
      const cloned = await examService.duplicateExam(exam.id, {
        title: duplicateTitle.trim() || undefined,
      });
      setIsDuplicateModalOpen(false);
      if (cloned.status === 'CLONING') {
        router.push('/teacher/exams');
      } else {
        router.push(`/teacher/exams/${cloned.id}/edit`);
      }
    } catch {
      // Handled by Axios Interceptor
    } finally {
      setIsDuplicating(false);
    }
  };

  const onSaveSettings = async (data: ExamSettingsFormData) => {
    if (!exam) return;
    setIsSavingSettings(true);
    try {
      const payload: ExamUpdateRequest = {
        title: data.title.trim(),
        description: data.description?.trim() || null,
        durationMinutes: Number(data.durationMinutes),
        maxAttempts: Number(data.maxAttempts) || 1,
        shuffleQuestions: Boolean(data.shuffleQuestions),
        shuffleOptions: Boolean(data.shuffleOptions),
        isProctoringEnabled: Boolean(data.isProctoringEnabled),
        isCameraProctoringEnabled: Boolean(data.isProctoringEnabled && data.isCameraProctoringEnabled),
        showResultsToStudents: Boolean(data.showResultsToStudents),
        maxViolations: Number(data.maxViolations) || 5,
        isPrivate: data.isPrivate !== undefined ? Boolean(data.isPrivate) : true,
        startTime: formatDateTimeForPayload(data.startTime),
        endTime: formatDateTimeForPayload(data.endTime),
      };
      const updated = await examService.updateExam(exam.id, payload);
      setExam(updated);
    } catch {
      // Handled by Axios Interceptor
    } finally {
      setIsSavingSettings(false);
    }
  };

  return {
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
  };
}
