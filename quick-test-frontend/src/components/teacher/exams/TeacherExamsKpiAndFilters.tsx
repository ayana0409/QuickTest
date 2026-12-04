'use client';

import React from 'react';
import { BookOpen, FileEdit, Lock, RefreshCw, Search, X } from 'lucide-react';
import type { TeacherExamStatusCounts } from '@/hooks/useTeacherExamsList';
import type { ExamStatus, ExamSummaryResponse, PageResponse } from '@/types/exam';

interface TeacherExamsKpiAndFiltersProps {
  statusFilter: 'ALL' | ExamStatus;
  onStatusFilterChange: (status: 'ALL' | ExamStatus) => void;
  statusCounts: TeacherExamStatusCounts | null;
  pageMeta: PageResponse<ExamSummaryResponse> | null;
  searchTerm: string;
  onSearchChange: (val: string) => void;
  onSearchKeyDown: (e: React.KeyboardEvent<HTMLInputElement>) => void;
  onClearSearch: () => void;
  isLoading: boolean;
  onRefresh: () => void;
}

/**
 * Renders the 4 interactive status KPI cards and search/filter bar
 * for the Teacher Exams management page.
 */
export function TeacherExamsKpiAndFilters({
  statusFilter,
  onStatusFilterChange,
  statusCounts,
  pageMeta,
  searchTerm,
  onSearchChange,
  onSearchKeyDown,
  onClearSearch,
  isLoading,
  onRefresh,
}: TeacherExamsKpiAndFiltersProps) {
  return (
    <>
      {/* 2. Interactive KPI Cards (1-touch filtering, 2x2 grid on mobile) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3.5">
        {/* Total Exams Card */}
        <button
          type="button"
          onClick={() => onStatusFilterChange('ALL')}
          className={`p-3.5 sm:p-4 rounded-2xl border text-left transition-all cursor-pointer flex flex-col justify-between space-y-2 ${
            statusFilter === 'ALL'
              ? 'bg-indigo-50/40 dark:bg-indigo-950/30 border-indigo-300 dark:border-indigo-800 ring-2 ring-indigo-500/20'
              : 'bg-white dark:bg-zinc-900 border-zinc-200/80 dark:border-zinc-800 hover:border-zinc-300 dark:hover:border-zinc-700 shadow-xs'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] sm:text-xs font-semibold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider">
              Tổng bộ câu hỏi
            </span>
            <div className="w-7 h-7 rounded-lg bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0">
              <BookOpen className="w-3.5 h-3.5" />
            </div>
          </div>
          <div className="text-xl sm:text-2xl font-bold font-mono text-zinc-900 dark:text-zinc-100">
            {statusCounts?.total ?? (statusFilter === 'ALL' ? (pageMeta?.totalElements ?? '—') : '—')}
          </div>
          <span className="text-[10px] text-zinc-400 truncate">
            Tất cả bộ câu hỏi đã tạo
          </span>
        </button>

        {/* Published Exams Card */}
        <button
          type="button"
          onClick={() => onStatusFilterChange('PUBLISHED')}
          className={`p-3.5 sm:p-4 rounded-2xl border text-left transition-all cursor-pointer flex flex-col justify-between space-y-2 ${
            statusFilter === 'PUBLISHED'
              ? 'bg-emerald-50/40 dark:bg-emerald-950/30 border-emerald-300 dark:border-emerald-800 ring-2 ring-emerald-500/20'
              : 'bg-white dark:bg-zinc-900 border-zinc-200/80 dark:border-zinc-800 hover:border-zinc-300 dark:hover:border-zinc-700 shadow-xs'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] sm:text-xs font-semibold text-emerald-600 dark:text-emerald-400 uppercase tracking-wider">
              Đang mở
            </span>
            <div className="w-7 h-7 rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500" />
              </span>
            </div>
          </div>
          <div className="text-xl sm:text-2xl font-bold font-mono text-zinc-900 dark:text-zinc-100">
            {statusCounts?.published ?? (statusFilter === 'PUBLISHED' ? (pageMeta?.totalElements ?? '—') : '—')}
          </div>
          <span className="text-[10px] text-emerald-600/80 dark:text-emerald-400/80 truncate">
            Đang mở nhận bài làm
          </span>
        </button>

        {/* Draft Exams Card */}
        <button
          type="button"
          onClick={() => onStatusFilterChange('DRAFT')}
          className={`p-3.5 sm:p-4 rounded-2xl border text-left transition-all cursor-pointer flex flex-col justify-between space-y-2 ${
            statusFilter === 'DRAFT'
              ? 'bg-amber-50/40 dark:bg-amber-950/30 border-amber-300 dark:border-amber-800 ring-2 ring-amber-500/20'
              : 'bg-white dark:bg-zinc-900 border-zinc-200/80 dark:border-zinc-800 hover:border-zinc-300 dark:hover:border-zinc-700 shadow-xs'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] sm:text-xs font-semibold text-amber-600 dark:text-amber-400 uppercase tracking-wider">
              Bản nháp
            </span>
            <div className="w-7 h-7 rounded-lg bg-amber-500/10 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
              <FileEdit className="w-3.5 h-3.5" />
            </div>
          </div>
          <div className="text-xl sm:text-2xl font-bold font-mono text-zinc-900 dark:text-zinc-100">
            {statusCounts?.draft ?? (statusFilter === 'DRAFT' ? (pageMeta?.totalElements ?? '—') : '—')}
          </div>
          <span className="text-[10px] text-amber-600/80 dark:text-amber-400/80 truncate">
            Đang soạn thảo
          </span>
        </button>

        {/* Closed Exams Card */}
        <button
          type="button"
          onClick={() => onStatusFilterChange('CLOSED')}
          className={`p-3.5 sm:p-4 rounded-2xl border text-left transition-all cursor-pointer flex flex-col justify-between space-y-2 ${
            statusFilter === 'CLOSED'
              ? 'bg-zinc-100 dark:bg-zinc-800 border-zinc-400 dark:border-zinc-600 ring-2 ring-zinc-400/20'
              : 'bg-white dark:bg-zinc-900 border-zinc-200/80 dark:border-zinc-800 hover:border-zinc-300 dark:hover:border-zinc-700 shadow-xs'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-[11px] sm:text-xs font-semibold text-zinc-500 dark:text-zinc-400 uppercase tracking-wider">
              Đã đóng
            </span>
            <div className="w-7 h-7 rounded-lg bg-zinc-500/10 text-zinc-500 dark:text-zinc-400 flex items-center justify-center shrink-0">
              <Lock className="w-3.5 h-3.5" />
            </div>
          </div>
          <div className="text-xl sm:text-2xl font-bold font-mono text-zinc-900 dark:text-zinc-100">
            {statusCounts?.closed ?? (statusFilter === 'CLOSED' ? (pageMeta?.totalElements ?? '—') : '—')}
          </div>
          <span className="text-[10px] text-zinc-400 truncate">
            Đã kết thúc làm bài
          </span>
        </button>
      </div>

      {/* 3. Search and Segmented Filter Bar */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5 p-3 rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200/80 dark:border-zinc-800 shadow-xs">
        <div className="relative flex-1">
          <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-zinc-400">
            <Search className="w-4 h-4" />
          </div>
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => onSearchChange(e.target.value)}
            onKeyDown={onSearchKeyDown}
            placeholder="Tìm theo tiêu đề hoặc mã bộ câu hỏi..."
            className="w-full pl-9 pr-9 py-2 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50/60 dark:bg-zinc-950 text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 transition-all placeholder:text-zinc-400"
          />
          {searchTerm && (
            <button
              type="button"
              onClick={onClearSearch}
              className="absolute inset-y-0 right-0 pr-3 flex items-center text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-200"
              title="Xóa từ khóa"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        <div className="flex items-center gap-1 p-1 rounded-xl bg-zinc-100 dark:bg-zinc-800/80 border border-zinc-200/60 dark:border-zinc-700/60 shrink-0">
          {(['ALL', 'PUBLISHED', 'DRAFT', 'CLOSED'] as const).map((status) => {
            const isSelected = statusFilter === status;
            const labels = {
              ALL: 'Tất cả',
              PUBLISHED: 'Đang mở',
              DRAFT: 'Bản nháp',
              CLOSED: 'Đã đóng',
            };

            return (
              <button
                key={status}
                type="button"
                onClick={() => onStatusFilterChange(status)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition-all cursor-pointer ${
                  isSelected
                    ? 'bg-white dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100 font-semibold shadow-xs'
                    : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100'
                }`}
              >
                {labels[status]}
              </button>
            );
          })}

          <button
            type="button"
            onClick={onRefresh}
            className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 hover:bg-white/60 dark:hover:bg-zinc-900/60 transition-colors"
            title="Làm mới danh sách"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>
    </>
  );
}
