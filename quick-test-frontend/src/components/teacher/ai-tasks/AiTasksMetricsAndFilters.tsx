'use client';

import {
  AlertTriangle,
  Award,
  CheckCircle2,
  Clock,
  Layers,
  Search,
  Sparkles,
  X,
} from 'lucide-react';
import type { AiTaskStatusFilter, AiTaskTypeFilter } from '@/hooks/useTeacherAiTasks';
import { cn } from '@/lib/utils';

interface AiTasksMetricsAndFiltersProps {
  totalCount: number;
  activeCount: number;
  completedCount: number;
  failedCount: number;
  typeFilter: AiTaskTypeFilter;
  onTypeFilterChange: (type: AiTaskTypeFilter) => void;
  statusFilter: AiTaskStatusFilter;
  onStatusFilterChange: (status: AiTaskStatusFilter) => void;
  searchQuery: string;
  onSearchChange: (q: string) => void;
}

/**
 * Renders the 4 summary metric cards and segmented filter/search toolbar
 * for the Teacher AI Tasks monitor page.
 */
export function AiTasksMetricsAndFilters({
  totalCount,
  activeCount,
  completedCount,
  failedCount,
  typeFilter,
  onTypeFilterChange,
  statusFilter,
  onStatusFilterChange,
  searchQuery,
  onSearchChange,
}: AiTasksMetricsAndFiltersProps) {
  return (
    <>
      {/* Metrics Grid: 2x2 on Mobile, 4 columns on Desktop */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-4">
        {/* Total Tasks */}
        <div className="p-3 sm:p-4 rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200/80 dark:border-zinc-800 shadow-2xs flex flex-col justify-between min-w-0">
          <div className="flex items-center justify-between gap-1.5 mb-1.5">
            <span className="text-[11px] sm:text-xs font-semibold text-zinc-500 dark:text-zinc-400 leading-snug">
              Tổng tác vụ
            </span>
            <div className="flex-shrink-0 w-7 h-7 sm:w-8 sm:h-8 rounded-lg flex items-center justify-center bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300">
              <Layers className="w-4 h-4" />
            </div>
          </div>
          <div>
            <div className="text-xl sm:text-2xl font-bold tracking-tight text-zinc-900 dark:text-zinc-100 leading-tight">
              {totalCount}
            </div>
            <p className="hidden sm:block text-[11px] text-zinc-400 dark:text-zinc-500 mt-1 leading-snug truncate">
              Lưu trữ 48 giờ gần nhất
            </p>
          </div>
        </div>

        {/* In Progress */}
        <div className="p-3 sm:p-4 rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200/80 dark:border-zinc-800 shadow-2xs flex flex-col justify-between min-w-0">
          <div className="flex items-center justify-between gap-1.5 mb-1.5">
            <span className="text-[11px] sm:text-xs font-semibold text-amber-600 dark:text-amber-400 leading-snug">
              Đang xử lý / Chờ
            </span>
            <div className="flex-shrink-0 w-7 h-7 sm:w-8 sm:h-8 rounded-lg flex items-center justify-center bg-amber-50 dark:bg-amber-950/40 text-amber-600 dark:text-amber-400 relative">
              {activeCount > 0 && <span className="absolute -top-0.5 -right-0.5 w-2 h-2 rounded-full bg-amber-500 animate-ping" />}
              <Clock className="w-4 h-4" />
            </div>
          </div>
          <div>
            <div className="text-xl sm:text-2xl font-bold tracking-tight text-amber-600 dark:text-amber-400 leading-tight">
              {activeCount}
            </div>
            <p className="hidden sm:block text-[11px] text-zinc-400 dark:text-zinc-500 mt-1 leading-snug truncate">
              Đang chạy ngầm
            </p>
          </div>
        </div>

        {/* Completed */}
        <div className="p-3 sm:p-4 rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200/80 dark:border-zinc-800 shadow-2xs flex flex-col justify-between min-w-0">
          <div className="flex items-center justify-between gap-1.5 mb-1.5">
            <span className="text-[11px] sm:text-xs font-semibold text-emerald-600 dark:text-emerald-400 leading-snug">
              Đã hoàn thành
            </span>
            <div className="flex-shrink-0 w-7 h-7 sm:w-8 sm:h-8 rounded-lg flex items-center justify-center bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400">
              <CheckCircle2 className="w-4 h-4" />
            </div>
          </div>
          <div>
            <div className="text-xl sm:text-2xl font-bold tracking-tight text-emerald-600 dark:text-emerald-400 leading-tight">
              {completedCount}
            </div>
            <p className="hidden sm:block text-[11px] text-zinc-400 dark:text-zinc-500 mt-1 leading-snug truncate">
              Sẵn sàng xem & duyệt
            </p>
          </div>
        </div>

        {/* Failed / Cancelled */}
        <div className="p-3 sm:p-4 rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200/80 dark:border-zinc-800 shadow-2xs flex flex-col justify-between min-w-0">
          <div className="flex items-center justify-between gap-1.5 mb-1.5">
            <span className="text-[11px] sm:text-xs font-semibold text-rose-600 dark:text-rose-400 leading-snug">
              Thất bại / Hủy
            </span>
            <div className="flex-shrink-0 w-7 h-7 sm:w-8 sm:h-8 rounded-lg flex items-center justify-center bg-rose-50 dark:bg-rose-950/40 text-rose-600 dark:text-rose-400">
              <AlertTriangle className="w-4 h-4" />
            </div>
          </div>
          <div>
            <div className="text-xl sm:text-2xl font-bold tracking-tight text-rose-600 dark:text-rose-400 leading-tight">
              {failedCount}
            </div>
            <p className="hidden sm:block text-[11px] text-zinc-400 dark:text-zinc-500 mt-1 leading-snug truncate">
              Đã dừng tác vụ
            </p>
          </div>
        </div>
      </div>

      {/* Filter and Search Bar: Apple Segmented Control + Responsive Search */}
      <div className="p-3 sm:p-4 rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200/80 dark:border-zinc-800 shadow-2xs flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
        {/* Type Tabs: Apple Segmented Control */}
        <div className="flex items-center p-1 rounded-xl bg-zinc-100 dark:bg-zinc-800/80 border border-zinc-200/60 dark:border-zinc-700/60 w-full md:w-auto">
          <button
            type="button"
            onClick={() => onTypeFilterChange('ALL')}
            className={cn(
              'flex-1 md:flex-initial flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer',
              typeFilter === 'ALL'
                ? 'bg-white dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100 shadow-2xs'
                : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100'
            )}
          >
            <span>Tất cả</span>
            <span
              className={cn(
                'px-1.5 py-0.2 rounded-full text-[10px] font-bold font-mono',
                typeFilter === 'ALL'
                  ? 'bg-zinc-100 dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100'
                  : 'bg-zinc-200/70 dark:bg-zinc-700 text-zinc-500 dark:text-zinc-400'
              )}
            >
              {totalCount}
            </span>
          </button>
          <button
            type="button"
            onClick={() => onTypeFilterChange('AI_QUIZ_GEN')}
            className={cn(
              'flex-1 md:flex-initial flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer',
              typeFilter === 'AI_QUIZ_GEN'
                ? 'bg-white dark:bg-zinc-900 text-purple-600 dark:text-purple-400 shadow-2xs'
                : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100'
            )}
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>Soạn đề</span>
          </button>
          <button
            type="button"
            onClick={() => onTypeFilterChange('AI_GRADING')}
            className={cn(
              'flex-1 md:flex-initial flex items-center justify-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer',
              typeFilter === 'AI_GRADING'
                ? 'bg-white dark:bg-zinc-900 text-amber-600 dark:text-amber-400 shadow-2xs'
                : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100'
            )}
          >
            <Award className="w-3.5 h-3.5" />
            <span>Chấm thi</span>
          </button>
        </div>

        {/* Status Dropdown & Search Input */}
        <div className="flex items-center gap-2 flex-1 md:max-w-md">
          <div className="relative shrink-0">
            <select
              value={statusFilter}
              onChange={(e) => onStatusFilterChange(e.target.value as AiTaskStatusFilter)}
              className="px-2.5 py-1.5 text-xs bg-zinc-50 dark:bg-zinc-800/60 border border-zinc-200 dark:border-zinc-700/80 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 text-zinc-900 dark:text-zinc-100 cursor-pointer font-medium"
            >
              <option value="ALL">Tất cả trạng thái</option>
              <option value="ACTIVE">Đang xử lý / Chờ</option>
              <option value="COMPLETED">Đã hoàn thành</option>
              <option value="FAILED">Thất bại / Hủy</option>
            </select>
          </div>

          <div className="relative flex-1">
            <Search className="w-3.5 h-3.5 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              placeholder="Tìm theo tên file, bộ câu hỏi..."
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              className="w-full pl-8 pr-7 py-1.5 text-xs bg-zinc-50 dark:bg-zinc-800/60 border border-zinc-200 dark:border-zinc-700/80 rounded-xl focus:outline-none focus:ring-2 focus:ring-indigo-500 text-zinc-900 dark:text-zinc-100 placeholder-zinc-400"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => onSearchChange('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-200"
              >
                <X className="w-3 h-3" />
              </button>
            )}
          </div>
        </div>
      </div>
    </>
  );
}
