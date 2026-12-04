'use client';

import type { UseFormReturn } from 'react-hook-form';
import { Calendar, Camera, Clock, Eye, Lock, ShieldCheck } from 'lucide-react';
import { Button } from '@/components/common/Button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/common/Card';
import type { ExamSettingsFormData } from '@/hooks/useTeacherExamEditor';

interface ExamSettingsFormProps {
  form: UseFormReturn<ExamSettingsFormData>;
  isProctoringSettingEnabled: boolean;
  isSavingSettings: boolean;
  onSubmit: (data: ExamSettingsFormData) => Promise<void>;
}

/**
 * Renders the Settings tab form inside the Teacher Exam Editor page.
 */
export function ExamSettingsForm({
  form,
  isProctoringSettingEnabled,
  isSavingSettings,
  onSubmit,
}: ExamSettingsFormProps) {
  const {
    register,
    handleSubmit,
    watch,
    formState: { errors },
  } = form;

  return (
    <Card>
      <CardHeader>
        <div>
          <CardTitle>Cập nhật cài đặt bộ câu hỏi</CardTitle>
          <CardDescription>
            Thay đổi thông tin và các thiết lập làm bài
          </CardDescription>
        </div>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
          <div className="space-y-4">
            {/* Title */}
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400 mb-1.5">
                Tên bộ câu hỏi *
              </label>
              <input
                type="text"
                {...register('title', { required: 'Tên bộ câu hỏi là bắt buộc' })}
                className="w-full px-3.5 py-2.5 rounded-xl border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-sm focus:ring-2 focus:ring-indigo-500 focus:outline-none"
              />
              {errors.title && (
                <p className="text-xs text-rose-500 mt-1">{errors.title.message}</p>
              )}
            </div>

            {/* Description */}
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400 mb-1.5">
                Mô tả & Hướng dẫn làm bài
              </label>
              <textarea
                rows={4}
                {...register('description')}
                className="w-full px-3.5 py-2.5 rounded-xl border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-sm focus:ring-2 focus:ring-indigo-500 focus:outline-none"
              />
            </div>

            {/* Duration & Attempts */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400 mb-1.5 flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5 text-indigo-500" />
                  Thời lượng làm bài (Phút) *
                </label>
                <input
                  type="number"
                  min={1}
                  {...register('durationMinutes', {
                    required: 'Thời lượng là bắt buộc',
                    min: { value: 1, message: 'Tối thiểu 1 phút' },
                  })}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-sm focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400 mb-1.5">
                  Số lần làm bài tối đa
                </label>
                <input
                  type="number"
                  min={1}
                  max={10}
                  {...register('maxAttempts')}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-sm focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                />
              </div>
            </div>

            {/* Schedule Window */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-zinc-100 dark:border-zinc-800">
              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400 mb-1.5 flex items-center gap-1.5">
                  <Calendar className="w-3.5 h-3.5 text-emerald-500" />
                  Bắt đầu mở thi
                </label>
                <input
                  type="datetime-local"
                  {...register('startTime')}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-xs sm:text-sm focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold uppercase tracking-wider text-zinc-500 dark:text-zinc-400 mb-1.5 flex items-center gap-1.5">
                  <Calendar className="w-3.5 h-3.5 text-rose-500" />
                  Kết thúc đóng thi
                </label>
                <input
                  type="datetime-local"
                  {...register('endTime')}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-xs sm:text-sm focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                />
              </div>
            </div>

            {/* Shuffling Options */}
            <div className="pt-2 border-t border-zinc-100 dark:border-zinc-800 space-y-3">
              <label className="flex items-center gap-3 cursor-pointer">
                <input
                  type="checkbox"
                  {...register('shuffleQuestions')}
                  className="w-4 h-4 text-indigo-600 rounded focus:ring-indigo-500"
                />
                <span className="text-sm text-zinc-700 dark:text-zinc-300">
                  Tự động đảo thứ tự câu hỏi
                </span>
              </label>

              <label className="flex items-center gap-3 cursor-pointer">
                <input
                  type="checkbox"
                  {...register('shuffleOptions')}
                  className="w-4 h-4 text-indigo-600 rounded focus:ring-indigo-500"
                />
                <span className="text-sm text-zinc-700 dark:text-zinc-300">
                  Tự động đảo thứ tự các phương án lựa chọn
                </span>
              </label>
            </div>

            {/* Proctoring Configuration */}
            <div className="pt-3 border-t border-zinc-100 dark:border-zinc-800 space-y-4">
              <label className="flex items-start gap-3 p-3.5 rounded-xl border border-zinc-200 dark:border-zinc-800 hover:bg-zinc-50 dark:hover:bg-zinc-800/40 cursor-pointer transition-colors">
                <input
                  type="checkbox"
                  {...register('isProctoringEnabled')}
                  className="w-4 h-4 text-indigo-600 rounded focus:ring-indigo-500 mt-0.5 cursor-pointer"
                />
                <div>
                  <p className="text-sm font-semibold text-zinc-900 dark:text-zinc-100 flex items-center gap-1.5">
                    <ShieldCheck className="w-4 h-4 text-indigo-500" />
                    Bật giám sát trực tuyến
                  </p>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                    Tự động phát hiện vi phạm trong quá trình làm bài.
                  </p>
                </div>
              </label>

              <label
                className={`flex items-start gap-3 p-3.5 rounded-xl border transition-colors ${isProctoringSettingEnabled
                    ? 'border-zinc-200 dark:border-zinc-800 hover:bg-zinc-50 dark:hover:bg-zinc-800/40 cursor-pointer'
                    : 'border-zinc-200/60 dark:border-zinc-800/60 bg-zinc-50/50 dark:bg-zinc-900/30 opacity-60 cursor-not-allowed'
                  }`}
              >
                <input
                  type="checkbox"
                  disabled={!isProctoringSettingEnabled}
                  {...register('isCameraProctoringEnabled')}
                  className="w-4 h-4 text-indigo-600 rounded focus:ring-indigo-500 mt-0.5 cursor-pointer disabled:cursor-not-allowed"
                />
                <div>
                  <p className="text-sm font-semibold text-zinc-900 dark:text-zinc-100 flex items-center gap-1.5">
                    <Camera className="w-4 h-4 text-rose-500" />
                    Giám sát qua Camera
                  </p>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                    Yêu cầu người làm bài bật camera khi thực hiện. Tự động ghi lại hình ảnh nếu phát hiện không có người hoặc có người lạ.
                    {!isProctoringSettingEnabled && (
                      <span className="block text-amber-600 dark:text-amber-400 font-medium mt-0.5">
                        (Cần bật tính năng Giám sát trực tuyến ở trên trước)
                      </span>
                    )}
                  </p>
                </div>
              </label>

              {watch('isProctoringEnabled') && (
                <div className="p-4 rounded-xl bg-indigo-50/50 dark:bg-indigo-950/20 border border-indigo-100 dark:border-indigo-900/30 space-y-2">
                  <label className="block text-xs font-semibold uppercase tracking-wider text-zinc-700 dark:text-zinc-300">
                    Số lần vi phạm tối đa
                  </label>
                  <div className="flex items-center gap-3">
                    <input
                      type="number"
                      min={1}
                      max={50}
                      {...register('maxViolations', {
                        min: { value: 1, message: 'Tối thiểu 1 lần' },
                        valueAsNumber: true,
                      })}
                      className="w-28 px-3.5 py-2 rounded-xl border border-zinc-300 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-sm font-semibold text-zinc-900 dark:text-zinc-100 focus:ring-2 focus:ring-indigo-500 focus:outline-none"
                    />
                    <span className="text-xs text-zinc-600 dark:text-zinc-400">
                      lần cảnh báo. Nếu vượt quá số lần này, hệ thống sẽ tự động đình chỉ bài làm.
                    </span>
                  </div>
                </div>
              )}

              <label className="flex items-start gap-3 p-3.5 rounded-xl border border-zinc-200 dark:border-zinc-800 hover:bg-zinc-50 dark:hover:bg-zinc-800/40 cursor-pointer transition-colors">
                <input
                  type="checkbox"
                  {...register('showResultsToStudents')}
                  className="w-4 h-4 text-indigo-600 rounded focus:ring-indigo-500 mt-0.5 cursor-pointer"
                />
                <div>
                  <p className="text-sm font-semibold text-zinc-900 dark:text-zinc-100 flex items-center gap-1.5">
                    <Eye className="w-4 h-4 text-emerald-500" />
                    Công bố điểm và đáp án sau khi nộp bài
                  </p>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                    Cho phép người làm bài xem lại điểm từng câu và đáp án đúng sau khi nộp bài. Tắt tùy chọn này nếu muốn bảo mật bộ câu hỏi và chống lộ đáp án.
                  </p>
                </div>
              </label>

              <label className="flex items-start gap-3 p-3.5 rounded-xl border border-zinc-200 dark:border-zinc-800 hover:bg-zinc-50 dark:hover:bg-zinc-800/40 cursor-pointer transition-colors">
                <input
                  type="checkbox"
                  {...register('isPrivate')}
                  className="w-4 h-4 text-indigo-600 rounded focus:ring-indigo-500 mt-0.5 cursor-pointer"
                />
                <div>
                  <p className="text-sm font-semibold text-zinc-900 dark:text-zinc-100 flex items-center gap-1.5">
                    <Lock className="w-4 h-4 text-amber-500" />
                    Bộ câu hỏi riêng tư
                  </p>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400 mt-0.5">
                    Khi bật, chỉ người có mã tham gia mới có thể vào làm bài. Khi tắt, bộ câu hỏi sẽ có thể xuất hiện tại mục Khám phá công khai cho tất cả mọi người cùng thử sức.
                  </p>
                </div>
              </label>
            </div>
          </div>

          <div className="flex items-center justify-end gap-3 pt-4 border-t border-zinc-100 dark:border-zinc-800">
            <Button
              type="submit"
              isLoading={isSavingSettings}
            >
              Lưu thay đổi
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
