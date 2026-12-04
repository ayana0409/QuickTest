import { apiClient } from '@/lib/axios';
import type { ApiResponse } from '@/types/auth';
import type {
  ExamSummaryResponse,
  ExamDetailResponse,
  ExamCreateRequest,
  ExamUpdateRequest,
  ExamRepublishRequest,
  ExamDuplicateRequest,
  PageResponse,
  ExamStatus,
  PublicExamCardResponse,
  TeacherDashboardStats,
} from '@/types/exam';
import type {
  QuestionResponse,
  QuestionCreateRequest,
  QuestionUpdateRequest,
  MediaUploadResponse,
  TeacherMediaSignatureResponse,
  QuestionBankItem,
  QuestionImportRequest,
} from '@/types/question';

/**
 * Filter parameters for querying question bank items.
 */
export interface GetQuestionBankParams {
  page?: number;
  size?: number;
  sort?: string;
  search?: string;
  excludeExamId?: string;
}

/**
 * Filter parameters for querying teacher exams.
 */
export interface GetTeacherExamsParams {
  page?: number;
  size?: number;
  sort?: string;
  search?: string;
  status?: ExamStatus | 'ALL';
}

/**
 * Service providing typed API communication with Teacher Exam & Question backend endpoints.
 */
export const examService = {
  /**
   * Fetch paginated list of exams created by the authenticated teacher with optional search and status.
   */
  async getTeacherExams(params?: GetTeacherExamsParams): Promise<PageResponse<ExamSummaryResponse>> {
    const apiParams: Record<string, any> = { ...params };
    if (apiParams.status === 'ALL') {
      delete apiParams.status;
    }
    if (typeof apiParams.search === 'string') {
      const trimmed = apiParams.search.trim();
      if (trimmed) {
        apiParams.search = trimmed;
      } else {
        delete apiParams.search;
      }
    }
    const response = await apiClient.get<ApiResponse<PageResponse<ExamSummaryResponse>>>('/teacher/exams', {
      params: apiParams,
    });
    return response.data.data;
  },

  /**
   * Retrieve full details of an exam (including complete questions hierarchy).
   */
  async getExamDetail(id: string): Promise<ExamDetailResponse> {
    const response = await apiClient.get<ApiResponse<ExamDetailResponse>>(`/teacher/exams/${id}`);
    return response.data.data;
  },

  /**
   * Create a new exam in DRAFT status.
   */
  async createExam(payload: ExamCreateRequest): Promise<ExamDetailResponse> {
    const response = await apiClient.post<ApiResponse<ExamDetailResponse>>('/teacher/exams', payload, {
      successMessage: 'Khởi tạo bộ câu hỏi mới thành công!',
    });
    return response.data.data;
  },

  /**
   * Update configuration and settings of an existing exam.
   */
  async updateExam(id: string, payload: ExamUpdateRequest): Promise<ExamDetailResponse> {
    const response = await apiClient.put<ApiResponse<ExamDetailResponse>>(`/teacher/exams/${id}`, payload, {
      successMessage: 'Cập nhật thông tin bộ câu hỏi thành công!',
    });
    return response.data.data;
  },

  /**
   * Publish an exam, transitioning status from DRAFT to PUBLISHED.
   */
  async publishExam(id: string): Promise<ExamDetailResponse> {
    const response = await apiClient.patch<ApiResponse<ExamDetailResponse>>(
      `/teacher/exams/${id}/publish`,
      undefined,
      {
        successMessage: 'Xuất bản bộ câu hỏi thành công! Người tham gia có thể bắt đầu làm bài.',
      }
    );
    return response.data.data;
  },

  /**
   * Close an active exam, transitioning status to CLOSED.
   */
  async closeExam(id: string): Promise<ExamDetailResponse> {
    const response = await apiClient.patch<ApiResponse<ExamDetailResponse>>(
      `/teacher/exams/${id}/close`,
      undefined,
      {
        successMessage: 'Đã đóng bộ câu hỏi thành công.',
      }
    );
    return response.data.data;
  },

  /**
   * Republish a closed exam, transitioning status from CLOSED to PUBLISHED.
   */
  async republishExam(id: string, payload?: ExamRepublishRequest): Promise<ExamDetailResponse> {
    const response = await apiClient.patch<ApiResponse<ExamDetailResponse>>(
      `/teacher/exams/${id}/republish`,
      payload || {},
      {
        successMessage: 'Mở lại bộ câu hỏi thành công! Người tham gia có thể tiếp tục làm bài.',
      }
    );
    return response.data.data;
  },

  /**
   * Delete an exam (only allowed for DRAFT exams).
   */
  async deleteExam(id: string): Promise<void> {
    await apiClient.delete<ApiResponse<void>>(`/teacher/exams/${id}`, {
      successMessage: 'Đã xóa bộ câu hỏi thành công.',
    });
  },

  /**
   * Add a new question to an exam.
   */
  async addQuestion(examId: string, payload: QuestionCreateRequest): Promise<QuestionResponse> {
    const response = await apiClient.post<ApiResponse<QuestionResponse>>(
      `/teacher/exams/${examId}/questions`,
      payload,
      {
        successMessage: 'Thêm câu hỏi mới vào bộ câu hỏi thành công!',
      }
    );
    return response.data.data;
  },

  /**
   * Add a new question to an exam with asynchronous media upload queue.
   */
  async addQuestionWithMedia(
    examId: string,
    payload: QuestionCreateRequest,
    questionImage?: File | null,
    optionImages?: Record<number, File | null>
  ): Promise<QuestionResponse> {
    const formData = new FormData();
    formData.append(
      'question',
      new Blob([JSON.stringify(payload)], { type: 'application/json' })
    );

    if (questionImage) {
      formData.append('questionImage', questionImage);
    }

    if (optionImages) {
      Object.entries(optionImages).forEach(([idxStr, file]) => {
        if (file) {
          formData.append('optionImages', file);
          formData.append('optionIndices', idxStr);
        }
      });
    }

    const response = await apiClient.post<ApiResponse<QuestionResponse>>(
      `/teacher/exams/${examId}/questions/with-media`,
      formData,
      {
        timeout: 90000,
        successMessage: 'Thêm câu hỏi thành công! Ảnh đang được xử lý trong nền.',
      }
    );
    return response.data.data;
  },

  /**
   * Update an existing question.
   */
  async updateQuestion(questionId: string, payload: QuestionUpdateRequest): Promise<QuestionResponse> {
    const response = await apiClient.put<ApiResponse<QuestionResponse>>(
      `/teacher/questions/${questionId}`,
      payload,
      {
        successMessage: 'Cập nhật câu hỏi thành công!',
      }
    );
    return response.data.data;
  },

  /**
   * Update an existing question with asynchronous media upload queue.
   */
  async updateQuestionWithMedia(
    questionId: string,
    payload: QuestionUpdateRequest,
    questionImage?: File | null,
    optionImages?: Record<number, File | null>
  ): Promise<QuestionResponse> {
    const formData = new FormData();
    formData.append(
      'question',
      new Blob([JSON.stringify(payload)], { type: 'application/json' })
    );

    if (questionImage) {
      formData.append('questionImage', questionImage);
    }

    if (optionImages) {
      Object.entries(optionImages).forEach(([idxStr, file]) => {
        if (file) {
          formData.append('optionImages', file);
          formData.append('optionIndices', idxStr);
        }
      });
    }

    const response = await apiClient.put<ApiResponse<QuestionResponse>>(
      `/teacher/questions/${questionId}/with-media`,
      formData,
      {
        timeout: 90000,
        successMessage: 'Cập nhật câu hỏi thành công! Ảnh đang được xử lý trong nền.',
      }
    );
    return response.data.data;
  },

  /**
   * Delete a question from an exam.
   */
  async deleteQuestion(questionId: string): Promise<void> {
    await apiClient.delete<ApiResponse<void>>(`/teacher/questions/${questionId}`, {
      successMessage: 'Đã gỡ bỏ câu hỏi khỏi bộ câu hỏi.',
    });
  },

  /**
   * Upload and attach an image directly to a question.
   */
  async uploadQuestionImage(questionId: string, file: File): Promise<QuestionResponse> {
    const formData = new FormData();
    formData.append('file', file);
    const response = await apiClient.put<ApiResponse<QuestionResponse>>(
      `/teacher/questions/${questionId}/image`,
      formData,
      {
        successMessage: 'Cập nhật hình ảnh câu hỏi thành công!',
      }
    );
    return response.data.data;
  },

  /**
   * Single synchronous image upload to Cloudinary storage.
   */
  async uploadMedia(file: File, folderType = 'questions'): Promise<MediaUploadResponse> {
    const formData = new FormData();
    formData.append('file', file);
    formData.append('folderType', folderType);
    const response = await apiClient.post<ApiResponse<MediaUploadResponse>>(
      '/teacher/media/upload',
      formData,
      {
        successMessage: 'Tải ảnh minh họa lên thành công!',
      }
    );
    return response.data.data;
  },

  /**
   * Requests a short-lived signed upload signature from the backend for direct
   * browser-to-Cloudinary image uploads without buffering bytes in JVM memory.
   */
  async getMediaUploadSignature(
    folderType: 'questions' | 'options' = 'questions'
  ): Promise<TeacherMediaSignatureResponse> {
    const response = await apiClient.post<ApiResponse<TeacherMediaSignatureResponse>>(
      '/teacher/media/upload-signature',
      null,
      { params: { folderType }, showSuccessToast: false }
    );
    return response.data.data;
  },

  /**
   * Validates file size/type client-side and uploads an image directly to Cloudinary
   * using a backend-issued signature.
   */
  async uploadMediaDirect(
    file: File,
    folderType: 'questions' | 'options' = 'questions'
  ): Promise<{ url: string; publicId: string }> {
    const maxBytes = 3 * 1024 * 1024;
    if (file.size > maxBytes) {
      throw new Error(`Ảnh "${file.name}" vượt quá giới hạn 3MB sau khi nén.`);
    }

    const allowedExt = ['jpg', 'jpeg', 'png', 'webp', 'gif'];
    const ext = file.name.split('.').pop()?.toLowerCase() || '';
    const mimeOk = file.type.startsWith('image/');
    if (!mimeOk && !allowedExt.includes(ext)) {
      throw new Error(`Định dạng ảnh "${file.name}" không được hỗ trợ.`);
    }

    const sig = await this.getMediaUploadSignature(folderType);
    const formData = new FormData();
    formData.append('file', file);
    formData.append('api_key', sig.apiKey);
    formData.append('timestamp', sig.timestamp.toString());
    formData.append('signature', sig.signature);
    formData.append('folder', sig.folder);
    formData.append('allowed_formats', sig.allowedFormats);
    formData.append('transformation', sig.transformation);

    const uploadUrl = `https://api.cloudinary.com/v1_1/${sig.cloudName}/image/upload`;
    const res = await fetch(uploadUrl, {
      method: 'POST',
      body: formData,
    });

    if (!res.ok) {
      const errText = await res.text();
      throw new Error(`Tải ảnh "${file.name}" lên Cloudinary thất bại: ${errText}`);
    }

    const data = await res.json();
    return {
      url: data.secure_url,
      publicId: data.public_id,
    };
  },

  /**
   * Duplicate an existing exam with new access code, questions, and options.
   * If the exam has images, duplicates them asynchronously via background worker.
   */
  async duplicateExam(id: string, payload?: ExamDuplicateRequest): Promise<ExamDetailResponse> {
    const response = await apiClient.post<ApiResponse<ExamDetailResponse>>(
      `/teacher/exams/${id}/duplicate`,
      payload ?? {}
    );
    return response.data.data;
  },

  /**
   * Fetch paginated list of questions from teacher's question bank.
   * Can exclude a target exam and filter by search keyword.
   */
  async getQuestionBank(params?: GetQuestionBankParams): Promise<PageResponse<QuestionBankItem>> {
    const apiParams: Record<string, any> = { ...params };
    if (typeof apiParams.search === 'string') {
      const trimmed = apiParams.search.trim();
      if (trimmed) {
        apiParams.search = trimmed;
      } else {
        delete apiParams.search;
      }
    }
    const response = await apiClient.get<ApiResponse<PageResponse<QuestionBankItem>>>(
      '/teacher/question-bank',
      { params: apiParams }
    );
    return response.data.data;
  },

  /**
   * Import selected questions from question bank into a target exam.
   */
  async importQuestionsFromBank(examId: string, questionIds: string[]): Promise<QuestionResponse[]> {
    const response = await apiClient.post<ApiResponse<QuestionResponse[]>>(
      `/teacher/exams/${examId}/questions/import`,
      { questionIds } as QuestionImportRequest,
      {
        successMessage: `Đã nhập thành công ${questionIds.length} câu hỏi vào bộ câu hỏi!`,
      }
    );
    return response.data.data;
  },

  /**
   * Fetch up to 10 random public exams for landing page without requiring authentication.
   */
  async getPublicRandomExams(): Promise<PublicExamCardResponse[]> {
    const response = await apiClient.get<ApiResponse<PublicExamCardResponse[]>>(
      '/public/exams',
      { silent: true }
    );
    return response.data.data || [];
  },

  /**
   * Fetch aggregated dashboard metrics, 7-day trend, priority exams, and alerts for the teacher.
   */
  async getTeacherDashboard(refresh = false): Promise<TeacherDashboardStats> {
    const response = await apiClient.get<ApiResponse<TeacherDashboardStats>>(
      '/teacher/dashboard',
      {
        params: refresh ? { refresh: true } : undefined,
        silent: true,
      }
    );
    return response.data.data;
  },
};
