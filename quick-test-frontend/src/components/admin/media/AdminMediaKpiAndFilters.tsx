'use client';

import React from 'react';
import {
  Camera,
  Search,
  Trash2,
  Clock,
  Layers,
  X,
  Check,
  Sparkles,
} from 'lucide-react';
import type { AdminProctoringMediaStats } from '@/types/proctoringMedia';

interface AdminMediaKpiAndFiltersProps {
  stats: AdminProctoringMediaStats | null;
  isStatsLoading: boolean;
  searchKeyword: string;
  setSearchKeyword: (val: string) => void;
  selectedViolationType: string;
  setSelectedViolationType: (val: string) => void;
  selectedTimePreset: string;
  setSelectedTimePreset: React.Dispatch<React.SetStateAction<string>>;
  setCurrentPage: (page: number) => void;
  handleResetFilters: () => void;
  isAllCurrentPageSelected: boolean;
  toggleSelectAllCurrentPage: () => void;
  selectedCount: number;
  onOpenBatchDelete: () => void;
}

/**
 * KPI overview cards, search/filter bar, and multi-select toolbar for Admin Proctoring Media.
 */
export function AdminMediaKpiAndFilters({
  stats,
  isStatsLoading,
  searchKeyword,
  setSearchKeyword,
  selectedViolationType,
  setSelectedViolationType,
  selectedTimePreset,
  setSelectedTimePreset,
  setCurrentPage,
  handleResetFilters,
  isAllCurrentPageSelected,
  toggleSelectAllCurrentPage,
  selectedCount,
  onOpenBatchDelete,
}: AdminMediaKpiAndFiltersProps) {
  return (
    <>
      {/* 3. Overview KPI Cards (2x2 on mobile, 4-col on desktop) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        {/* Card 1: Total Images */}
        <button
          type="button"
          onClick={() => {
            setSelectedTimePreset('ALL');
            setSelectedViolationType('ALL');
            setCurrentPage(0);
          }}
          className={`p-3.5 sm:p-4 rounded-2xl border text-left transition-all duration-200 shadow-2xs flex flex-col justify-between ${
            selectedTimePreset === 'ALL' && selectedViolationType === 'ALL'
              ? 'border-indigo-500 bg-indigo-50/20 dark:bg-indigo-950/20 ring-2 ring-indigo-500/20'
              : 'border-zinc-200/80 dark:border-zinc-800 bg-white dark:bg-zinc-900 hover:border-indigo-300 dark:hover:border-indigo-800/60'
          }`}
        >
          <div className="flex items-center justify-between w-full">
            <span className="text-[11px] sm:text-xs font-semibold text-zinc-500 dark:text-zinc-400 truncate">
              Tổng số ảnh lưu
            </span>
            <div className="w-6 h-6 sm:w-7 sm:h-7 rounded-lg bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0">
              <Camera className="w-3.5 h-3.5" />
            </div>
          </div>
          <div className="mt-2">
            <div className="text-lg sm:text-2xl font-bold tracking-tight text-zinc-900 dark:text-zinc-100 font-mono">
              {isStatsLoading ? '...' : (stats?.totalMediaCount ?? 0).toLocaleString('vi-VN')}
            </div>
            <div className="text-[10px] sm:text-[11px] text-zinc-400 truncate mt-0.5">
              {stats?.singleSnapshotCount ?? 0} chụp • {stats?.burstAnimationCount ?? 0} động
            </div>
          </div>
        </button>

        {/* Card 2: Recent 7 Days */}
        <button
          type="button"
          onClick={() => {
            setSelectedTimePreset((prev) => (prev === '7_DAYS' ? 'ALL' : '7_DAYS'));
            setCurrentPage(0);
          }}
          className={`p-3.5 sm:p-4 rounded-2xl border text-left transition-all duration-200 shadow-2xs flex flex-col justify-between ${
            selectedTimePreset === '7_DAYS'
              ? 'border-emerald-500 bg-emerald-50/20 dark:bg-emerald-950/20 ring-2 ring-emerald-500/20'
              : 'border-zinc-200/80 dark:border-zinc-800 bg-white dark:bg-zinc-900 hover:border-emerald-300 dark:hover:border-emerald-800/60'
          }`}
        >
          <div className="flex items-center justify-between w-full">
            <span className="text-[11px] sm:text-xs font-semibold text-emerald-600 dark:text-emerald-400 truncate">
              Ảnh mới (7 ngày)
            </span>
            <div className="w-6 h-6 sm:w-7 sm:h-7 rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
              <Sparkles className="w-3.5 h-3.5" />
            </div>
          </div>
          <div className="mt-2">
            <div className="text-lg sm:text-2xl font-bold tracking-tight text-emerald-600 dark:text-emerald-400 font-mono">
              {isStatsLoading ? '...' : (stats?.recent7DaysCount ?? 0).toLocaleString('vi-VN')}
            </div>
            <div className="text-[10px] sm:text-[11px] text-zinc-400 truncate mt-0.5">
              Trong tuần gần nhất
            </div>
          </div>
        </button>

        {/* Card 3: Older than 30 Days */}
        <button
          type="button"
          onClick={() => {
            setSelectedTimePreset((prev) => (prev === 'OLDER_30' ? 'ALL' : 'OLDER_30'));
            setCurrentPage(0);
          }}
          className={`p-3.5 sm:p-4 rounded-2xl border text-left transition-all duration-200 shadow-2xs flex flex-col justify-between ${
            selectedTimePreset === 'OLDER_30'
              ? 'border-amber-500 bg-amber-50/20 dark:bg-amber-950/20 ring-2 ring-amber-500/20'
              : 'border-zinc-200/80 dark:border-zinc-800 bg-white dark:bg-zinc-900 hover:border-amber-300 dark:hover:border-amber-800/60'
          }`}
        >
          <div className="flex items-center justify-between w-full">
            <span className="text-[11px] sm:text-xs font-semibold text-amber-600 dark:text-amber-400 truncate">
              Ảnh cũ (&gt; 30 ngày)
            </span>
            <div className="w-6 h-6 sm:w-7 sm:h-7 rounded-lg bg-amber-500/10 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
              <Clock className="w-3.5 h-3.5" />
            </div>
          </div>
          <div className="mt-2">
            <div className="text-lg sm:text-2xl font-bold tracking-tight text-amber-600 dark:text-amber-400 font-mono">
              {isStatsLoading ? '...' : (stats?.olderThan30DaysCount ?? 0).toLocaleString('vi-VN')}
            </div>
            <div className="text-[10px] sm:text-[11px] text-zinc-400 truncate mt-0.5">
              Nên dọn dẹp bộ nhớ
            </div>
          </div>
        </button>

        {/* Card 4: Exams Count */}
        <div className="p-3.5 sm:p-4 rounded-2xl border border-zinc-200/80 dark:border-zinc-800 bg-white dark:bg-zinc-900 shadow-2xs flex flex-col justify-between">
          <div className="flex items-center justify-between w-full">
            <span className="text-[11px] sm:text-xs font-semibold text-zinc-500 dark:text-zinc-400 truncate">
              Bộ câu hỏi có vi phạm
            </span>
            <div className="w-6 h-6 sm:w-7 sm:h-7 rounded-lg bg-purple-500/10 text-purple-600 dark:text-purple-400 flex items-center justify-center shrink-0">
              <Layers className="w-3.5 h-3.5" />
            </div>
          </div>
          <div className="mt-2">
            <div className="text-lg sm:text-2xl font-bold tracking-tight text-zinc-900 dark:text-zinc-100 font-mono">
              {isStatsLoading ? '...' : (stats?.examsWithMediaCount ?? 0).toLocaleString('vi-VN')}
            </div>
            <div className="text-[10px] sm:text-[11px] text-zinc-400 truncate mt-0.5">
              Phòng làm bài ghi nhận ảnh
            </div>
          </div>
        </div>
      </div>

      {/* 4. Filter & Action Bar */}
      <div className="p-3.5 sm:p-4 rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200/80 dark:border-zinc-800 shadow-2xs space-y-2.5">
        {/* Row 1: Search Box */}
        <div className="relative w-full">
          <Search className="w-4 h-4 text-zinc-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            placeholder="Tìm theo tên người làm bài, email hoặc tên bộ câu hỏi..."
            value={searchKeyword}
            onChange={(e) => setSearchKeyword(e.target.value)}
            className="w-full pl-9 pr-9 py-2 text-xs sm:text-sm bg-zinc-50/70 dark:bg-zinc-800/50 border border-zinc-200 dark:border-zinc-700 rounded-xl text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 focus:outline-hidden focus:ring-2 focus:ring-indigo-500"
          />
          {searchKeyword && (
            <button
              type="button"
              onClick={() => setSearchKeyword('')}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-200 p-1"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {/* Row 2: 2 Filter Selects */}
        <div className="grid grid-cols-2 sm:flex sm:items-center gap-2 w-full">
          <select
            value={selectedViolationType}
            onChange={(e) => {
              setSelectedViolationType(e.target.value);
              setCurrentPage(0);
            }}
            className="w-full sm:w-auto px-2.5 py-2 bg-zinc-50 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 rounded-xl text-xs font-medium text-zinc-700 dark:text-zinc-300 focus:outline-hidden focus:ring-2 focus:ring-indigo-500"
          >
            <option value="ALL">Tất cả tình huống</option>
            <option value="NO_FACE_DETECTED">Không thấy mặt người làm bài</option>
            <option value="MULTIPLE_FACES">Nhiều người trong camera</option>
          </select>

          <select
            value={selectedTimePreset}
            onChange={(e) => {
              setSelectedTimePreset(e.target.value);
              setCurrentPage(0);
            }}
            className="w-full sm:w-auto px-2.5 py-2 bg-zinc-50 dark:bg-zinc-800 border border-zinc-200 dark:border-zinc-700 rounded-xl text-xs font-medium text-zinc-700 dark:text-zinc-300 focus:outline-hidden focus:ring-2 focus:ring-indigo-500"
          >
            <option value="ALL">Tất cả thời gian</option>
            <option value="TODAY">Hôm nay</option>
            <option value="7_DAYS">7 ngày qua</option>
            <option value="OLDER_30">Cũ hơn 30 ngày</option>
            <option value="OLDER_90">Cũ hơn 90 ngày</option>
          </select>

          {(searchKeyword || selectedViolationType !== 'ALL' || selectedTimePreset !== 'ALL') && (
            <button
              type="button"
              onClick={handleResetFilters}
              className="text-xs font-semibold text-rose-600 dark:text-rose-400 hover:underline px-2 py-1 ml-auto"
            >
              Đặt lại
            </button>
          )}
        </div>

        {/* Row 3: Multi-selection Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-zinc-100 dark:border-zinc-800/80 text-xs text-zinc-500">
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={toggleSelectAllCurrentPage}
              className="flex items-center gap-1.5 font-medium hover:text-zinc-900 dark:hover:text-zinc-100 transition-colors"
            >
              <div
                className={`w-4 h-4 rounded border flex items-center justify-center transition-colors ${
                  isAllCurrentPageSelected
                    ? 'bg-indigo-600 border-indigo-600 text-white'
                    : 'border-zinc-300 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800'
                }`}
              >
                {isAllCurrentPageSelected && <Check className="w-3 h-3 stroke-[3]" />}
              </div>
              <span className="text-xs">Chọn tất cả</span>
            </button>

            {selectedCount > 0 && (
              <span className="text-indigo-600 dark:text-indigo-400 font-semibold bg-indigo-500/10 px-2 py-0.5 rounded-full text-[11px]">
                Đã chọn {selectedCount} ảnh
              </span>
            )}
          </div>

          {selectedCount > 0 && (
            <button
              type="button"
              onClick={onOpenBatchDelete}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 dark:bg-rose-950/40 dark:hover:bg-rose-900/60 text-rose-700 dark:text-rose-300 border border-rose-200 dark:border-rose-900/60 text-xs font-semibold transition-colors"
            >
              <Trash2 className="w-3.5 h-3.5 text-rose-600 dark:text-rose-400" />
              <span>Xóa các ảnh đã chọn ({selectedCount})</span>
            </button>
          )}
        </div>
      </div>
    </>
  );
}
