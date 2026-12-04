'use client';

import {
  Key,
  CheckCircle2,
  PlayCircle,
  TrendingUp,
} from 'lucide-react';
import type { AiSystemStatusResponse } from '@/services/aiManagementService';

interface AdminAiKpiCardsProps {
  status: AiSystemStatusResponse | null;
  keysCount: number;
}

/**
 * Top 4 KPI summary cards for the Admin AI Dashboard page.
 */
export function AdminAiKpiCards({ status, keysCount }: AdminAiKpiCardsProps) {
  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
      {/* KPI 1: Ready Models */}
      <div className="p-4 rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200/80 dark:border-zinc-800 shadow-2xs flex flex-col justify-between">
        <div className="flex items-center justify-between">
          <span className="text-[11px] sm:text-xs font-medium text-zinc-500 dark:text-zinc-400">
            Mô hình sẵn sàng
          </span>
          <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
            <CheckCircle2 className="w-4 h-4" />
          </div>
        </div>
        <div className="mt-2 sm:mt-3">
          <div className="flex items-baseline gap-1.5">
            <span className="text-xl sm:text-2xl font-bold text-zinc-900 dark:text-zinc-100">
              {status ? status.availableSlots : 0}
            </span>
            <span className="text-xs text-zinc-400">/ {status ? status.totalSlots : 0} kênh</span>
          </div>
          <p className="text-[11px] text-zinc-400 mt-1 truncate">
            {status?.exhaustedSlots ? `${status.exhaustedSlots} kênh tạm dừng` : 'Hoạt động ổn định'}
          </p>
        </div>
      </div>

      {/* KPI 2: Total Capacity */}
      <div className="p-4 rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200/80 dark:border-zinc-800 shadow-2xs flex flex-col justify-between">
        <div className="flex items-center justify-between">
          <span className="text-[11px] sm:text-xs font-medium text-zinc-500 dark:text-zinc-400">
            Công suất tải
          </span>
          <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 flex items-center justify-center">
            <TrendingUp className="w-4 h-4" />
          </div>
        </div>
        <div className="mt-2 sm:mt-3">
          <div className="flex items-baseline gap-1">
            <span className="text-xl sm:text-2xl font-bold text-zinc-900 dark:text-zinc-100">
              {status ? status.totalCapacityRpm : 0}
            </span>
            <span className="text-xs text-zinc-400">lượt/phút</span>
          </div>
          <p className="text-[11px] text-zinc-400 mt-1 truncate">
            Phân phối tự động
          </p>
        </div>
      </div>

      {/* KPI 3: Background Jobs */}
      <div className="p-4 rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200/80 dark:border-zinc-800 shadow-2xs flex flex-col justify-between">
        <div className="flex items-center justify-between">
          <span className="text-[11px] sm:text-xs font-medium text-zinc-500 dark:text-zinc-400">
            Tiến trình chạy
          </span>
          <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg bg-amber-500/10 text-amber-600 dark:text-amber-400 flex items-center justify-center">
            <PlayCircle className="w-4 h-4" />
          </div>
        </div>
        <div className="mt-2 sm:mt-3">
          <div className="flex items-baseline gap-1">
            <span className="text-xl sm:text-2xl font-bold text-zinc-900 dark:text-zinc-100">
              {status?.activeBackgroundJobsCount ?? 0}
            </span>
            <span className="text-xs text-zinc-400">tác vụ</span>
          </div>
          <p className="text-[11px] text-zinc-400 mt-1 truncate">
            {(status?.activeBackgroundJobsCount ?? 0) > 0 ? 'Đang chấm / tạo đề' : 'Không có tác vụ chờ'}
          </p>
        </div>
      </div>

      {/* KPI 4: Configured Keys */}
      <div className="p-4 rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200/80 dark:border-zinc-800 shadow-2xs flex flex-col justify-between">
        <div className="flex items-center justify-between">
          <span className="text-[11px] sm:text-xs font-medium text-zinc-500 dark:text-zinc-400">
            Khóa API đã lưu
          </span>
          <div className="w-7 h-7 sm:w-8 sm:h-8 rounded-lg bg-purple-500/10 text-purple-600 dark:text-purple-400 flex items-center justify-center">
            <Key className="w-4 h-4" />
          </div>
        </div>
        <div className="mt-2 sm:mt-3">
          <div className="flex items-baseline gap-1">
            <span className="text-xl sm:text-2xl font-bold text-zinc-900 dark:text-zinc-100">
              {keysCount || (status?.totalConfiguredKeys ?? 0)}
            </span>
            <span className="text-xs text-zinc-400">khóa</span>
          </div>
          <p className="text-[11px] text-zinc-400 mt-1 truncate">
            {status?.configSource === 'DATABASE' ? 'Từ cơ sở dữ liệu' : 'Từ tệp cấu hình'}
          </p>
        </div>
      </div>
    </div>
  );
}
