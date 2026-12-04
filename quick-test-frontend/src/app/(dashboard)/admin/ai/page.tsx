'use client';

import {
  RefreshCw,
  Plus,
  Key,
  Activity,
  CheckCircle2,
  AlertTriangle,
  Clock,
  Zap,
  Trash2,
  Edit2,
  X,
  Sliders,
  AlertCircle,
  Copy,
  Check,
} from 'lucide-react';
import type { AiSlotMetricDto } from '@/services/aiManagementService';
import { useAdminAiPool } from '@/hooks/useAdminAiPool';
import { AdminAiKpiCards } from '@/components/admin/ai/AdminAiKpiCards';
import { AdminAiKeyModal } from '@/components/admin/ai/AdminAiKeyModal';

/** Format masked key to show only last 4 characters. */
function formatMaskedKey(masked: string) {
  if (!masked) return '••••';
  const lastChars = masked.slice(-4);
  return `••••${lastChars}`;
}

export default function AdminAiDashboardPage() {
  const {
    activeTab,
    setActiveTab,
    status,
    keysList,
    isRefreshing,
    isReloadingPool,
    copiedKeyId,
    isModalOpen,
    setIsModalOpen,
    editingKey,
    keyFormData,
    setKeyFormData,
    showRawKey,
    setShowRawKey,
    deletingKeyId,
    setDeletingKeyId,
    isCancellingJob,
    fetchAll,
    handleReloadPool,
    handleOpenCreateModal,
    handleOpenEditModal,
    handleSaveKey,
    handleToggleKey,
    handleToggleModel,
    handleDeleteKey,
    handleCancelJob,
    handleClearAllJobs,
    handleCopyKey,
    handleAddModelToForm,
    handleRemoveModelFromForm,
    handleUpdateModelInForm,
  } = useAdminAiPool();

  return (
    <div className="min-h-screen bg-zinc-50/70 dark:bg-[#09090b] text-zinc-900 dark:text-zinc-100 p-4 sm:p-6 lg:p-8 space-y-6 max-w-7xl mx-auto">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-zinc-200/80 dark:border-zinc-800/80 pb-5">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-zinc-900 dark:text-zinc-100">
              Quản lý Dịch vụ AI
            </h1>
            <span
              className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-medium border ${status?.availableSlots && status.availableSlots > 0
                  ? 'bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-500/20'
                  : 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20'
                }`}
            >
              <span
                className={`w-1.5 h-1.5 rounded-full ${status?.availableSlots && status.availableSlots > 0 ? 'bg-emerald-500' : 'bg-amber-500 animate-pulse'
                  }`}
              />
              <span className="hidden xs:inline">
                {status?.availableSlots && status.availableSlots > 0 ? 'Hoạt động tốt' : 'Đang nạp'}
              </span>
            </span>
          </div>
          <p className="text-xs sm:text-sm text-zinc-500 dark:text-zinc-400">
            Giám sát tải mô hình, điều phối khóa API và theo dõi tiến trình tạo đề, chấm bài.
          </p>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-auto">
          <button
            type="button"
            onClick={() => fetchAll(false)}
            disabled={isRefreshing}
            className="p-2 sm:px-3 sm:py-2 rounded-xl text-xs font-medium bg-white dark:bg-zinc-900 hover:bg-zinc-100 dark:hover:bg-zinc-800 text-zinc-700 dark:text-zinc-300 border border-zinc-200 dark:border-zinc-800 transition-colors shadow-2xs flex items-center gap-1.5"
            title="Làm mới số liệu"
            aria-label="Làm mới số liệu"
          >
            <RefreshCw className={`w-4 h-4 text-zinc-500 ${isRefreshing ? 'animate-spin text-indigo-600' : ''}`} />
            <span className="hidden md:inline">{isRefreshing ? 'Đang tải...' : 'Làm mới'}</span>
          </button>

          <button
            type="button"
            onClick={handleReloadPool}
            disabled={isReloadingPool}
            className="p-2 sm:px-3 sm:py-2 rounded-xl text-xs font-medium bg-white dark:bg-zinc-900 hover:bg-zinc-100 dark:hover:bg-zinc-800 text-amber-600 dark:text-amber-400 border border-zinc-200 dark:border-zinc-800 transition-colors shadow-2xs flex items-center gap-1.5"
            title="Đồng bộ danh sách khóa vào bộ nhớ đệm"
            aria-label="Đồng bộ bộ nhớ đệm"
          >
            <Zap className={`w-4 h-4 text-amber-500 ${isReloadingPool ? 'animate-bounce' : ''}`} />
            <span className="hidden md:inline">{isReloadingPool ? 'Đang đồng bộ...' : 'Đồng bộ'}</span>
          </button>

          <button
            type="button"
            onClick={handleOpenCreateModal}
            className="px-3.5 py-2 rounded-xl text-xs font-semibold bg-indigo-600 hover:bg-indigo-500 text-white shadow-sm shadow-indigo-600/20 transition-all flex items-center gap-1.5 active:scale-95"
          >
            <Plus className="w-4 h-4" />
            <span>Thêm Khóa</span>
          </button>
        </div>
      </div>

      {/* KPI Top Summary Cards */}
      <AdminAiKpiCards status={status} keysCount={keysList.length} />

      {/* Navigation Tabs */}
      <div className="flex items-center gap-1 border-b border-zinc-200/80 dark:border-zinc-800 overflow-x-auto no-scrollbar">
        <button
          type="button"
          onClick={() => setActiveTab('metrics')}
          className={`relative flex items-center gap-2 px-4 py-2.5 text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap shrink-0 ${activeTab === 'metrics'
              ? 'text-indigo-600 dark:text-indigo-400'
              : 'text-zinc-500 dark:text-zinc-400 hover:text-zinc-800 dark:hover:text-zinc-200'
            }`}
        >
          <Activity className="w-4 h-4 shrink-0" />
          <span>Giám sát</span>
          <span className="px-1.5 py-0.5 rounded-full text-[10px] font-bold bg-zinc-200 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-400 whitespace-nowrap shrink-0">
            {status?.slots?.length || 0}
          </span>
          {activeTab === 'metrics' && (
            <span className="absolute bottom-0 left-0 right-0 h-0.5 bg-indigo-600 dark:bg-indigo-400 rounded-full" />
          )}
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('keys')}
          className={`relative flex items-center gap-2 px-4 py-2.5 text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap shrink-0 ${activeTab === 'keys'
              ? 'text-indigo-600 dark:text-indigo-400'
              : 'text-zinc-500 dark:text-zinc-400 hover:text-zinc-800 dark:hover:text-zinc-200'
            }`}
        >
          <Sliders className="w-4 h-4 shrink-0" />
          <span>Khóa API</span>
          <span className="px-1.5 py-0.5 rounded-full text-[10px] font-bold bg-zinc-200 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-400 whitespace-nowrap shrink-0">
            {keysList.length}
          </span>
          {activeTab === 'keys' && (
            <span className="absolute bottom-0 left-0 right-0 h-0.5 bg-indigo-600 dark:bg-indigo-400 rounded-full" />
          )}
        </button>
      </div>

      {/* TAB 1: METRICS & LIVE SLOTS */}
      {activeTab === 'metrics' && (
        <div className="space-y-6">
          {status && status.activeBackgroundJobs && status.activeBackgroundJobs.length > 0 && (
            <div className="p-4 sm:p-5 rounded-2xl bg-amber-500/5 border border-amber-500/30 space-y-4">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <div className="flex items-center gap-2.5">
                  <div className="w-7 h-7 rounded-lg bg-amber-500/10 text-amber-600 flex items-center justify-center animate-spin">
                    <RefreshCw className="w-3.5 h-3.5" />
                  </div>
                  <div>
                    <h3 className="text-xs sm:text-sm font-bold text-zinc-900 dark:text-zinc-100 flex items-center gap-2">
                      Tiến trình đang chạy ({status.activeBackgroundJobs.length})
                    </h3>
                    <p className="text-[11px] text-zinc-500 dark:text-zinc-400">
                      Tác vụ chấm bài tự luận hoặc tạo bộ câu hỏi tự động
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleClearAllJobs}
                  className="px-2.5 py-1 text-xs font-semibold text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-950/40 hover:bg-rose-100 dark:hover:bg-rose-900/60 border border-rose-200 dark:border-rose-800/80 rounded-lg transition-colors flex items-center gap-1.5"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>Dừng tất cả</span>
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {status.activeBackgroundJobs.map((job) => {
                  const isQueued = job.status === 'QUEUED';
                  const isQuizGen = job.type === 'AI_QUIZ_GEN';
                  const pct = job.totalAnswers > 0 ? Math.round((job.processedAnswers / job.totalAnswers) * 100) : 0;
                  return (
                    <div
                      key={job.jobId}
                      className="p-3 sm:p-4 rounded-xl border border-zinc-200/90 dark:border-zinc-800 bg-white dark:bg-zinc-900/80 space-y-2.5 shadow-2xs"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0 flex-1">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="text-xs font-semibold text-zinc-900 dark:text-zinc-100 truncate">
                              {job.examTitle || (isQuizGen ? 'Bộ câu hỏi chưa đặt tên' : 'Bài làm')}
                            </span>
                            <span
                              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold border ${isQueued
                                  ? 'bg-zinc-100 text-zinc-600 border-zinc-200 dark:bg-zinc-800 dark:text-zinc-400 dark:border-zinc-700'
                                  : isQuizGen
                                    ? 'bg-purple-500/10 text-purple-600 dark:text-purple-400 border-purple-500/20'
                                    : 'bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20'
                                }`}
                            >
                              {isQueued ? 'Chờ xử lý' : isQuizGen ? 'Tạo câu hỏi' : 'Chấm bài'}
                            </span>
                          </div>
                          <p className="text-[11px] text-zinc-400 font-mono mt-0.5">
                            {isQueued ? 'Đang đợi lượt' : `Bắt đầu: ${new Date(job.startedAt).toLocaleTimeString('vi-VN')}`}
                          </p>
                        </div>
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-bold text-zinc-700 dark:text-zinc-300">
                            {isQueued ? '0%' : isQuizGen ? 'Đang chạy' : `${pct}%`}
                          </span>
                          <button
                            type="button"
                            onClick={() => handleCancelJob(job.jobId)}
                            disabled={isCancellingJob === job.jobId}
                            title="Hủy tiến trình"
                            className="p-1 text-zinc-400 hover:text-rose-600 rounded transition-colors disabled:opacity-50"
                          >
                            <X className="w-4 h-4" />
                          </button>
                        </div>
                      </div>

                      <div className="w-full bg-zinc-100 dark:bg-zinc-800 h-1.5 rounded-full overflow-hidden">
                        <div
                          className={`h-1.5 rounded-full transition-all duration-300 ease-out ${isQueued
                              ? 'bg-zinc-300 dark:bg-zinc-700'
                              : isQuizGen
                                ? 'bg-purple-500 animate-pulse'
                                : 'bg-amber-500'
                            }`}
                          style={{ width: isQueued ? '10%' : isQuizGen ? '100%' : `${Math.min(100, Math.max(5, pct))}%` }}
                        />
                      </div>

                      <div className="flex items-center justify-between text-[11px] text-zinc-400">
                        <span>
                          {isQuizGen
                            ? `Mục tiêu: ${job.totalAnswers} câu hỏi`
                            : isQueued
                              ? `Số bài: ${job.totalAnswers}`
                              : `Đã chấm: ${job.processedAnswers} / ${job.totalAnswers}`}
                        </span>
                        <span>{job.totalQuestions ? `${job.totalQuestions} câu tự luận` : ''}</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* Slots Grid */}
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-base sm:text-lg font-bold text-zinc-900 dark:text-zinc-100 flex items-center gap-2">
                  <span>Kênh Xử lý AI</span>
                  <span className="text-xs px-2 py-0.5 rounded-full font-medium bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-400 whitespace-nowrap shrink-0">
                    {status?.slots?.length || 0} kênh
                  </span>
                </h2>
                <p className="text-xs text-zinc-500 dark:text-zinc-400">
                  Các kênh phân tải đang sẵn sàng phục vụ tác vụ
                </p>
              </div>
            </div>

            {status?.slots && status.slots.length > 0 ? (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {status.slots.map((slot: AiSlotMetricDto) => {
                  const isCooldown = slot.isExhausted || slot.cooldownRemainingSeconds > 0;
                  const rpmPercent = slot.rpmMax > 0 ? Math.min(100, Math.round((slot.rpmCurrent / slot.rpmMax) * 100)) : 0;

                  return (
                    <div
                      key={slot.slotIndex}
                      className={`p-4 sm:p-5 rounded-2xl bg-white dark:bg-zinc-900 border transition-all shadow-2xs hover:shadow-sm ${isCooldown
                          ? 'border-rose-500/40 bg-rose-500/5'
                          : 'border-zinc-200/80 dark:border-zinc-800'
                        }`}
                    >
                      <div className="space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[11px] font-semibold text-zinc-400 uppercase tracking-wider">
                            Kênh #{slot.slotIndex + 1}
                          </span>
                          {isCooldown ? (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/20">
                              <Clock className="w-3 h-3 animate-spin" />
                              Tạm dừng {slot.cooldownRemainingSeconds}s
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
                              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                              Sẵn sàng
                            </span>
                          )}
                        </div>

                        <div>
                          <h3 className="text-sm font-bold text-zinc-900 dark:text-zinc-100 truncate">
                            {slot.modelName}
                          </h3>
                          <p className="text-xs text-zinc-500 dark:text-zinc-400 flex items-center gap-1.5 mt-0.5 truncate">
                            <Key className="w-3 h-3 text-zinc-400 shrink-0" />
                            <span className="font-medium text-zinc-700 dark:text-zinc-300 truncate">
                              {slot.keyName}
                            </span>
                            <span className="font-mono text-zinc-400 text-[11px]">
                              ({formatMaskedKey(slot.maskedKey)})
                            </span>
                          </p>
                        </div>
                      </div>

                      <div className="space-y-1.5 pt-3 mt-3 border-t border-zinc-100 dark:border-zinc-800/80">
                        <div className="flex items-center justify-between text-xs">
                          <span className="text-zinc-500 font-medium">Tải yêu cầu</span>
                          <span className="font-bold text-zinc-900 dark:text-zinc-100 font-mono text-[11px]">
                            {slot.rpmCurrent} / {slot.rpmMax} RPM
                          </span>
                        </div>
                        <div className="w-full bg-zinc-100 dark:bg-zinc-800 h-2 rounded-full overflow-hidden">
                          <div
                            className={`h-2 rounded-full transition-all duration-300 ${rpmPercent >= 90
                                ? 'bg-rose-500'
                                : rpmPercent >= 70
                                  ? 'bg-amber-500'
                                  : 'bg-indigo-600 dark:bg-indigo-500'
                              }`}
                            style={{ width: `${Math.min(100, Math.max(4, rpmPercent))}%` }}
                          />
                        </div>
                      </div>

                      <div className="pt-3 mt-3 border-t border-zinc-100 dark:border-zinc-800/80 flex items-center justify-between text-xs">
                        <span className="flex items-center gap-1 text-emerald-600 dark:text-emerald-400">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span className="font-semibold">{slot.successCount}</span>
                          <span className="text-zinc-400 text-[11px]">thành công</span>
                        </span>
                        <span className="flex items-center gap-1 text-zinc-500">
                          <AlertCircle className={`w-3.5 h-3.5 ${slot.failureCount > 0 ? 'text-rose-500' : 'text-zinc-400'}`} />
                          <span className={`font-semibold ${slot.failureCount > 0 ? 'text-rose-600 dark:text-rose-400' : ''}`}>
                            {slot.failureCount}
                          </span>
                          <span className="text-zinc-400 text-[11px]">lỗi</span>
                        </span>
                      </div>

                      {slot.lastError && (
                        <div className="mt-2.5 p-2 rounded-lg bg-rose-500/10 border border-rose-500/20 text-[11px] text-rose-600 dark:text-rose-400 line-clamp-2">
                          <span className="font-semibold">Lỗi:</span> {slot.lastError}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="text-center py-12 bg-white dark:bg-zinc-900 rounded-2xl border border-dashed border-zinc-300 dark:border-zinc-800">
                <AlertTriangle className="w-8 h-8 text-amber-500 mx-auto mb-2" />
                <h3 className="text-sm font-bold text-zinc-900 dark:text-zinc-100">
                  Chưa có kênh AI nào hoạt động
                </h3>
                <p className="text-xs text-zinc-500 max-w-sm mx-auto mt-1">
                  Vui lòng thêm API Key mới để kích hoạt các kênh phân tải.
                </p>
                <button
                  type="button"
                  onClick={handleOpenCreateModal}
                  className="mt-3 inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-semibold bg-indigo-600 text-white"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Thêm Khóa ngay
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: KEYS CONFIGURATION */}
      {activeTab === 'keys' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-base sm:text-lg font-bold text-zinc-900 dark:text-zinc-100 flex items-center gap-2">
                <span>Khóa API</span>
                <span className="text-xs px-2 py-0.5 rounded-full font-medium bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-400 whitespace-nowrap shrink-0">
                  {keysList.length} khóa
                </span>
              </h2>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                Danh sách khóa và giới hạn mô hình kết nối
              </p>
            </div>
          </div>

          <div className="space-y-3">
            {keysList.map((keyItem) => (
              <div
                key={keyItem.id}
                className="p-4 sm:p-5 rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200/80 dark:border-zinc-800 shadow-2xs space-y-3 hover:shadow-xs transition-shadow"
              >
                <div className="flex items-center justify-between gap-3 flex-wrap sm:flex-nowrap">
                  <div className="min-w-0 flex items-center gap-2 flex-wrap">
                    <div className="w-7 h-7 rounded-lg bg-purple-500/10 text-purple-600 dark:text-purple-400 flex items-center justify-center shrink-0">
                      <Key className="w-4 h-4" />
                    </div>
                    <h3 className="text-sm sm:text-base font-bold text-zinc-900 dark:text-zinc-100 truncate">
                      {keyItem.name}
                    </h3>
                    <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-lg bg-zinc-100 dark:bg-zinc-800 text-xs font-mono text-zinc-500 dark:text-zinc-400 whitespace-nowrap shrink-0">
                      <span>{formatMaskedKey(keyItem.maskedKey)}</span>
                      <button
                        type="button"
                        onClick={() => handleCopyKey(keyItem.maskedKey, keyItem.id)}
                        title="Sao chép mã ẩn"
                        className="p-0.5 hover:text-zinc-800 dark:hover:text-zinc-200 transition-colors"
                      >
                        {copiedKeyId === keyItem.id ? (
                          <Check className="w-3 h-3 text-emerald-500" />
                        ) : (
                          <Copy className="w-3 h-3" />
                        )}
                      </button>
                    </span>
                  </div>

                  <div className="flex items-center gap-2 shrink-0 ml-auto sm:ml-0">
                    <button
                      type="button"
                      onClick={() => handleToggleKey(keyItem.id)}
                      className={`relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent transition-colors duration-200 ease-in-out focus:outline-hidden ${keyItem.isActive ? 'bg-indigo-600' : 'bg-zinc-300 dark:bg-zinc-700'
                        }`}
                      title={keyItem.isActive ? 'Bấm để tắt khóa này' : 'Bấm để bật khóa này'}
                      aria-label="Bật tắt khóa"
                    >
                      <span
                        className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-md ring-0 transition duration-200 ease-in-out ${keyItem.isActive ? 'translate-x-5' : 'translate-x-0'
                          }`}
                      />
                    </button>

                    <button
                      type="button"
                      onClick={() => handleOpenEditModal(keyItem)}
                      className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-800 dark:hover:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
                      title="Chỉnh sửa khóa"
                    >
                      <Edit2 className="w-4 h-4" />
                    </button>

                    <button
                      type="button"
                      onClick={() => setDeletingKeyId(keyItem.id)}
                      className="p-1.5 rounded-lg text-zinc-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/40 transition-colors"
                      title="Xóa khóa"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                <div className="pt-3 border-t border-zinc-100 dark:border-zinc-800/80">
                  <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-2">
                    {keyItem.models.map((model) => (
                      <div
                        key={model.id}
                        className="w-full flex items-center justify-between px-3 py-2 rounded-xl bg-zinc-100/70 dark:bg-zinc-800/50 border border-zinc-200/60 dark:border-zinc-700/50 text-xs transition-colors hover:border-zinc-300 dark:hover:border-zinc-600"
                      >
                        <span className="font-semibold text-zinc-800 dark:text-zinc-200 truncate pr-2">
                          {model.modelName}
                        </span>

                        <div className="flex items-center gap-2 shrink-0">
                          <span className="text-[11px] text-zinc-400 font-mono">
                            {model.rpm} RPM
                          </span>

                          <button
                            type="button"
                            onClick={() => handleToggleModel(model.id)}
                            className={`relative inline-flex h-4 w-7 shrink-0 cursor-pointer rounded-full border border-transparent transition-colors duration-200 ${model.isActive ? 'bg-indigo-600' : 'bg-zinc-300 dark:bg-zinc-600'
                              }`}
                            title={model.isActive ? 'Tắt mô hình này' : 'Bật mô hình này'}
                          >
                            <span
                              className={`inline-block h-3 w-3 transform rounded-full bg-white transition duration-200 ${model.isActive ? 'translate-x-3' : 'translate-x-0'
                                }`}
                            />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            ))}

            {keysList.length === 0 && (
              <div className="text-center py-12 bg-white dark:bg-zinc-900 rounded-2xl border border-dashed border-zinc-300 dark:border-zinc-800">
                <Key className="w-8 h-8 text-zinc-400 mx-auto mb-2" />
                <p className="text-sm font-semibold text-zinc-700 dark:text-zinc-300">
                  Chưa có Khóa API nào được lưu
                </p>
                <p className="text-xs text-zinc-500 mt-1">
                  Thêm khóa API mới để hệ thống hoạt động ổn định và chủ động điều phối.
                </p>
                <button
                  type="button"
                  onClick={handleOpenCreateModal}
                  className="mt-3 inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-semibold bg-indigo-600 text-white"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Thêm Khóa ngay
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Modals */}
      <AdminAiKeyModal
        isModalOpen={isModalOpen}
        setIsModalOpen={setIsModalOpen}
        editingKey={editingKey}
        keyFormData={keyFormData}
        setKeyFormData={setKeyFormData}
        showRawKey={showRawKey}
        setShowRawKey={setShowRawKey}
        handleSaveKey={handleSaveKey}
        handleAddModelToForm={handleAddModelToForm}
        handleRemoveModelFromForm={handleRemoveModelFromForm}
        handleUpdateModelInForm={handleUpdateModelInForm}
        deletingKeyId={deletingKeyId}
        setDeletingKeyId={setDeletingKeyId}
        handleDeleteKey={handleDeleteKey}
      />
    </div>
  );
}
