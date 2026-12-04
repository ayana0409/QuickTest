'use client';

import { useEffect, useState, useCallback, useRef } from 'react';
import { useRouter } from 'next/navigation';
import toast from 'react-hot-toast';
import { teacherAiTaskService, type TeacherAiTaskDto } from '@/services/teacherAiTaskService';
import { aiGenerateService } from '@/services/aiGenerateService';
import { examService } from '@/services/exam.service';
import type { ExamSummaryResponse } from '@/types/exam';
import type { AiGeneratedQuestionDto } from '@/types/aiGenerate';

export type AiTaskTypeFilter = 'ALL' | 'AI_QUIZ_GEN' | 'AI_GRADING';
export type AiTaskStatusFilter = 'ALL' | 'ACTIVE' | 'COMPLETED' | 'FAILED';

export interface AiTaskConfirmModalState {
  isOpen: boolean;
  type: 'cancel' | 'delete';
  taskId: string;
  title: string;
}

const EXAM_PAGE_SIZE = 4;

/**
 * Custom hook managing teacher AI background task polling, filtering,
 * cancellation/deletion, and question review/commit workflow.
 */
export function useTeacherAiTasks() {
  const router = useRouter();

  const [tasks, setTasks] = useState<TeacherAiTaskDto[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [typeFilter, setTypeFilter] = useState<AiTaskTypeFilter>('ALL');
  const [statusFilter, setStatusFilter] = useState<AiTaskStatusFilter>('ALL');
  const [searchQuery, setSearchQuery] = useState('');

  const [cancellingTaskId, setCancellingTaskId] = useState<string | null>(null);
  const [deletingTaskId, setDeletingTaskId] = useState<string | null>(null);
  const [confirmModalState, setConfirmModalState] = useState<AiTaskConfirmModalState | null>(null);

  const [reviewTask, setReviewTask] = useState<TeacherAiTaskDto | null>(null);
  const [reviewQuestions, setReviewQuestions] = useState<AiGeneratedQuestionDto[]>([]);
  const [selectedQuestionIndices, setSelectedQuestionIndices] = useState<Set<number>>(new Set());
  const [expandedIndices, setExpandedIndices] = useState<Set<number>>(new Set());
  const [editingIndex, setEditingIndex] = useState<number | null>(null);
  const [editedContent, setEditedContent] = useState('');
  const [isLoadingDetail, setIsLoadingDetail] = useState(false);

  const [teacherExams, setTeacherExams] = useState<ExamSummaryResponse[]>([]);
  const [selectedExamId, setSelectedExamId] = useState<string>('');
  const [isCommitting, setIsCommitting] = useState(false);
  const [isExamPickerOpen, setIsExamPickerOpen] = useState(false);
  const [examSearchQuery, setExamSearchQuery] = useState('');
  const [examPage, setExamPage] = useState(0);

  const pollingTimerRef = useRef<NodeJS.Timeout | null>(null);

  const fetchTasks = useCallback(async (isSilent = false) => {
    if (!isSilent) setIsRefreshing(true);
    try {
      const data = await teacherAiTaskService.getMyTasks();
      setTasks(data || []);
      setLoadError(null);
    } catch (err: any) {
      if (!isSilent) {
        setLoadError(err?.message || 'Không thể tải danh sách tác vụ AI');
      }
    } finally {
      setIsLoading(false);
      if (!isSilent) setIsRefreshing(false);
    }
  }, []);

  const fetchTeacherExams = useCallback(async () => {
    try {
      const res = await examService.getTeacherExams({ size: 100, status: 'DRAFT', sort: 'createdAt,desc' });
      const sorted = (res.content || [])
        .filter((e) => e.status === 'DRAFT')
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
      setTeacherExams(sorted);
    } catch (err) {
      console.error('Failed to load teacher exams:', err);
    }
  }, []);

  useEffect(() => {
    fetchTasks();
    fetchTeacherExams();
  }, [fetchTasks, fetchTeacherExams]);

  const hasActiveTasks = tasks.some(
    (t) => t.status === 'QUEUED' || t.status === 'PROCESSING'
  );

  useEffect(() => {
    if (pollingTimerRef.current) {
      clearInterval(pollingTimerRef.current);
    }

    const pollInterval = hasActiveTasks ? 3500 : 15000;
    pollingTimerRef.current = setInterval(() => {
      fetchTasks(true);
    }, pollInterval);

    return () => {
      if (pollingTimerRef.current) {
        clearInterval(pollingTimerRef.current);
      }
    };
  }, [hasActiveTasks, fetchTasks]);

  const handleCancelTask = async (taskId: string) => {
    setCancellingTaskId(taskId);
    try {
      await teacherAiTaskService.cancelTask(taskId);
      await fetchTasks(true);
    } catch {
      // Handled by axios interceptor
    } finally {
      setCancellingTaskId(null);
      setConfirmModalState(null);
    }
  };

  const handleDeleteTask = async (taskId: string) => {
    setDeletingTaskId(taskId);
    try {
      await teacherAiTaskService.deleteTask(taskId);
      setTasks((prev) => prev.filter((t) => t.taskId !== taskId));
    } catch {
      // Handled by axios interceptor
    } finally {
      setDeletingTaskId(null);
      setConfirmModalState(null);
    }
  };

  const handleOpenReview = async (task: TeacherAiTaskDto) => {
    setReviewTask(task);
    setIsLoadingDetail(true);
    const isTargetDraft =
      task.targetExamId && teacherExams.some((e) => e.id === task.targetExamId && e.status === 'DRAFT');
    const defaultExamId = isTargetDraft ? (task.targetExamId || '') : '';
    setSelectedExamId(defaultExamId);
    setIsExamPickerOpen(!defaultExamId);
    setExamSearchQuery('');
    setExamPage(0);

    try {
      const detail = await teacherAiTaskService.getTaskDetail(task.taskId);
      const questions = detail.questions || [];
      setReviewQuestions(questions);
      setSelectedQuestionIndices(new Set(questions.map((_, i) => i)));
      setExpandedIndices(new Set(questions.map((_, i) => i)));
    } catch {
      setReviewTask(null);
    } finally {
      setIsLoadingDetail(false);
    }
  };

  const toggleQuestionSelection = (index: number) => {
    setSelectedQuestionIndices((prev) => {
      const next = new Set(prev);
      if (next.has(index)) {
        next.delete(index);
      } else {
        next.add(index);
      }
      return next;
    });
  };

  const toggleSelectAll = () => {
    if (selectedQuestionIndices.size === reviewQuestions.length) {
      setSelectedQuestionIndices(new Set());
    } else {
      setSelectedQuestionIndices(new Set(reviewQuestions.map((_, i) => i)));
    }
  };

  const toggleQuestionExpand = (index: number) => {
    setExpandedIndices((prev) => {
      const next = new Set(prev);
      if (next.has(index)) next.delete(index);
      else next.add(index);
      return next;
    });
  };

  const startEditingQuestion = (index: number, content: string) => {
    setEditingIndex(index);
    setEditedContent(content);
  };

  const saveEditedQuestion = (index: number) => {
    if (!editedContent.trim()) {
      toast.error('Nội dung câu hỏi không được để trống!');
      return;
    }
    setReviewQuestions((prev) => {
      const next = [...prev];
      next[index] = { ...next[index], content: editedContent.trim() };
      return next;
    });
    setEditingIndex(null);
  };

  const handleCommitQuestions = async () => {
    if (!selectedExamId) {
      toast.error('Vui lòng chọn bộ câu hỏi đích để lưu các câu hỏi!');
      return;
    }

    const selectedQuestions = reviewQuestions.filter((_, i) => selectedQuestionIndices.has(i));
    if (selectedQuestions.length === 0) {
      toast.error('Vui lòng chọn ít nhất 1 câu hỏi để thêm vào bộ câu hỏi!');
      return;
    }

    setIsCommitting(true);
    try {
      await aiGenerateService.commitQuestionsToExam(selectedExamId, selectedQuestions);
      setReviewTask(null);
      await fetchTasks(true);
      router.push(`/teacher/exams/${selectedExamId}/edit`);
    } catch {
      // Handled by axios interceptor
    } finally {
      setIsCommitting(false);
    }
  };

  const filteredTasks = tasks.filter((t) => {
    if (typeFilter !== 'ALL' && t.type !== typeFilter) return false;
    if (statusFilter === 'ACTIVE' && t.status !== 'QUEUED' && t.status !== 'PROCESSING') return false;
    if (statusFilter === 'COMPLETED' && t.status !== 'COMPLETED') return false;
    if (statusFilter === 'FAILED' && t.status !== 'FAILED' && t.status !== 'CANCELLED') return false;
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const matchTitle = (t.title || '').toLowerCase().includes(q);
      const matchExam = (t.targetExamTitle || '').toLowerCase().includes(q);
      if (!matchTitle && !matchExam) return false;
    }
    return true;
  });

  const totalCount = tasks.length;
  const activeCount = tasks.filter((t) => t.status === 'QUEUED' || t.status === 'PROCESSING').length;
  const completedCount = tasks.filter((t) => t.status === 'COMPLETED').length;
  const failedCount = tasks.filter((t) => t.status === 'FAILED' || t.status === 'CANCELLED').length;

  const selectedQuestionsList = reviewQuestions.filter((_, i) => selectedQuestionIndices.has(i));
  const totalSelectedPoints = selectedQuestionsList.reduce((sum, q) => sum + (q.points || 1.0), 0);

  const filteredTeacherExams = teacherExams.filter((exam) => {
    if (exam.status !== 'DRAFT') return false;
    if (!examSearchQuery.trim()) return true;
    const q = examSearchQuery.trim().toLowerCase();
    const matchCode = (exam.accessCode || '').toLowerCase().includes(q);
    const matchTitle = (exam.title || '').toLowerCase().includes(q);
    return matchCode || matchTitle;
  });

  const totalExamPages = Math.ceil(filteredTeacherExams.length / EXAM_PAGE_SIZE);
  const pagedTeacherExams = filteredTeacherExams.slice(
    examPage * EXAM_PAGE_SIZE,
    (examPage + 1) * EXAM_PAGE_SIZE
  );

  const selectedExam = teacherExams.find((e) => e.id === selectedExamId);

  const handleExamSearchChange = (query: string) => {
    setExamSearchQuery(query);
    setExamPage(0);
  };

  return {
    tasks,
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
  };
}
