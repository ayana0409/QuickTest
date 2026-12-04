'use client';

import React from 'react';
import {
  ShieldAlert,
  ShieldCheck,
  Search,
  Image as ImageIcon,
  X,
  HelpCircle,
} from 'lucide-react';
import type { AdminModerationStats } from '@/types/admin';
import type { QuestionType } from '@/types/exam';

interface AdminModerationKpiAndFiltersProps {
  stats: AdminModerationStats | null;
  isStatsLoading: boolean;
  filterSafetyStatus: 'ALL' | 'UNSAFE' | 'SAFE';
  setFilterSafetyStatus: (status: 'ALL' | 'UNSAFE' | 'SAFE') => void;
  searchKeyword: string;
  setSearchKeyword: (val: string) => void;
  setDebouncedSearch: (val: string) => void;
  filterWithImagesOnly: boolean;
  setFilterWithImagesOnly: React.Dispatch<React.SetStateAction<boolean>>;
  filterQuestionType: QuestionType | 'ALL';
  setFilterQuestionType: (type: QuestionType | 'ALL') => void;
  setCurrentPage: (page: number) => void;
  isFiltered: boolean;
  handleSearchSubmit: (e: React.FormEvent) => void;
  handleResetFilters: () => void;
}

/**
 * Interactive KPI filter tabs and search/type filter bar for Admin Content Moderation.
 */
export function AdminModerationKpiAndFilters({
  stats,
  isStatsLoading,
  filterSafetyStatus,
  setFilterSafetyStatus,
  searchKeyword,
  setSearchKeyword,
  setDebouncedSearch,
  filterWithImagesOnly,
  setFilterWithImagesOnly,
  filterQuestionType,
  setFilterQuestionType,
  setCurrentPage,
  isFiltered,
  handleSearchSubmit,
  handleResetFilters,
}: AdminModerationKpiAndFiltersProps) {
  return (
    <>
      {/* Interactive Metric Filter Tabs (3 in 1: KPI Cards + Filter Tabs) */}
      <div className="grid grid-cols-3 gap-2 sm:gap-3">
        <button
          type="button"
          onClick={() => {
            setFilterSafetyStatus('ALL');
            setCurrentPage(0);
          }}
          className={`p-3 sm:p-4 rounded-2xl border text-left transition-all duration-200 shadow-2xs flex flex-col justify-between ${
            filterSafetyStatus === 'ALL'
              ? 'border-indigo-600 bg-white dark:bg-zinc-900 ring-2 ring-indigo-500/20'
              : 'border-zinc-200/80 dark:border-zinc-800 bg-white dark:bg-zinc-900 hover:border-zinc-300 dark:hover:border-zinc-700'
          }`}
        >
          <div className="flex items-center justify-between w-full">
            <span className="text-[11px] sm:text-xs font-medium text-zinc-500 dark:text-zinc-400 truncate">
              Tất cả
            </span>
            <div className="w-6 h-6 sm:w-7 sm:h-7 rounded-lg bg-blue-500/10 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
              <HelpCircle className="w-3.5 h-3.5" />
            </div>
          </div>
          <div className="mt-1 sm:mt-2">
            <span className="text-lg sm:text-2xl font-bold text-zinc-900 dark:text-zinc-100">
              {isStatsLoading ? '...' : (stats?.totalQuestions ?? 0)}
            </span>
          </div>
        </button>

        <button
          type="button"
          onClick={() => {
            setFilterSafetyStatus('UNSAFE');
            setCurrentPage(0);
          }}
          className={`p-3 sm:p-4 rounded-2xl border text-left transition-all duration-200 shadow-2xs flex flex-col justify-between ${
            filterSafetyStatus === 'UNSAFE'
              ? 'border-amber-500 bg-amber-50/20 dark:bg-amber-950/20 ring-2 ring-amber-500/20'
              : 'border-zinc-200/80 dark:border-zinc-800 bg-white dark:bg-zinc-900 hover:border-amber-300 dark:hover:border-amber-800/60'
          }`}
        >
          <div className="flex items-center justify-between w-full">
            <span className="text-[11px] sm:text-xs font-semibold text-amber-600 dark:text-amber-400 truncate">
              Cần duyệt
            </span>
            <div className="w-6 h-6 sm:w-7 sm:h-7 rounded-lg bg-amber-500/10 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
              <ShieldAlert className="w-3.5 h-3.5" />
            </div>
          </div>
          <div className="mt-1 sm:mt-2">
            <span className="text-lg sm:text-2xl font-bold text-amber-600 dark:text-amber-400">
              {isStatsLoading ? '...' : (stats?.unreviewedQuestions ?? 0)}
            </span>
          </div>
        </button>

        <button
          type="button"
          onClick={() => {
            setFilterSafetyStatus('SAFE');
            setCurrentPage(0);
          }}
          className={`p-3 sm:p-4 rounded-2xl border text-left transition-all duration-200 shadow-2xs flex flex-col justify-between ${
            filterSafetyStatus === 'SAFE'
              ? 'border-emerald-500 bg-emerald-50/20 dark:bg-emerald-950/20 ring-2 ring-emerald-500/20'
              : 'border-zinc-200/80 dark:border-zinc-800 bg-white dark:bg-zinc-900 hover:border-emerald-300 dark:hover:border-emerald-800/60'
          }`}
        >
          <div className="flex items-center justify-between w-full">
            <span className="text-[11px] sm:text-xs font-semibold text-emerald-600 dark:text-emerald-400 truncate">
              An toàn
            </span>
            <div className="w-6 h-6 sm:w-7 sm:h-7 rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
              <ShieldCheck className="w-3.5 h-3.5" />
            </div>
          </div>
          <div className="mt-1 sm:mt-2">
            <span className="text-lg sm:text-2xl font-bold text-emerald-600 dark:text-emerald-400">
              {isStatsLoading ? '...' : (stats?.safeQuestions ?? 0)}
            </span>
          </div>
        </button>
      </div>

      {/* Filter Toolbar */}
      <div className="p-3 sm:p-4 rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200/80 dark:border-zinc-800 shadow-2xs flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        <form onSubmit={handleSearchSubmit} className="flex-1 relative">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-zinc-400" />
          <input
            type="text"
            value={searchKeyword}
            onChange={(e) => setSearchKeyword(e.target.value)}
            placeholder="Tìm theo nội dung, mã bộ câu hỏi, đáp án..."
            className="w-full pl-9 pr-9 py-2 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50/70 dark:bg-zinc-800/50 text-xs sm:text-sm text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 focus:outline-hidden focus:ring-2 focus:ring-indigo-500"
          />
          {searchKeyword && (
            <button
              type="button"
              onClick={() => {
                setSearchKeyword('');
                setDebouncedSearch('');
                setCurrentPage(0);
              }}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-600 p-0.5"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </form>

        <div className="flex items-center gap-2 flex-wrap">
          <button
            type="button"
            onClick={() => {
              setFilterWithImagesOnly((prev) => !prev);
              setCurrentPage(0);
            }}
            className={`px-3 py-2 rounded-xl text-xs font-semibold border transition-all flex items-center gap-1.5 whitespace-nowrap ${
              filterWithImagesOnly
                ? 'bg-indigo-600 text-white border-indigo-600 shadow-2xs'
                : 'bg-zinc-50 dark:bg-zinc-800/70 border-zinc-200 dark:border-zinc-700 text-zinc-600 dark:text-zinc-300 hover:bg-zinc-100'
            }`}
          >
            <ImageIcon className="w-3.5 h-3.5" />
            <span>Có ảnh</span>
          </button>

          <select
            value={filterQuestionType}
            onChange={(e) => {
              setFilterQuestionType(e.target.value as QuestionType | 'ALL');
              setCurrentPage(0);
            }}
            className="px-3 py-2 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800/70 text-xs font-medium text-zinc-700 dark:text-zinc-300 focus:outline-hidden focus:ring-2 focus:ring-indigo-500"
          >
            <option value="ALL">Tất cả loại câu</option>
            <option value="SINGLE_CHOICE">Trắc nghiệm 1 đáp án</option>
            <option value="MULTIPLE_CHOICE">Nhiều đáp án</option>
            <option value="NUMERIC">Điền số</option>
            <option value="ESSAY_TEXT">Tự luận</option>
          </select>

          {isFiltered && (
            <button
              type="button"
              onClick={handleResetFilters}
              className="px-2 py-1 text-xs text-zinc-500 hover:text-rose-600 transition-colors whitespace-nowrap underline"
            >
              Đặt lại
            </button>
          )}
        </div>
      </div>
    </>
  );
}
