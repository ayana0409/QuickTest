'use client';

import React from 'react';
import {
  Search,
  CheckCircle2,
  AlertTriangle,
  Database,
  X,
  Zap,
} from 'lucide-react';
import type { AdminSystemLogStats, AdminSystemLogMetadata } from '@/types/systemLog';

interface AdminLogsKpiAndFiltersProps {
  stats: AdminSystemLogStats | null;
  metadata: AdminSystemLogMetadata | null;
  isStatsLoading: boolean;
  logsCount: number;
  totalElements: number;
  searchKeyword: string;
  setSearchKeyword: (val: string) => void;
  selectedLevel: string;
  setSelectedLevel: (val: string) => void;
  selectedStatus: string;
  setSelectedStatus: React.Dispatch<React.SetStateAction<string>>;
  selectedModule: string;
  setSelectedModule: (val: string) => void;
  selectedAction: string;
  setSelectedAction: (val: string) => void;
  startDate: string;
  setStartDate: (val: string) => void;
  endDate: string;
  setEndDate: (val: string) => void;
  setCurrentPage: (page: number) => void;
  handleResetFilters: () => void;
}

/**
 * Interactive KPI metrics cards and multi-criteria filter bar for Admin System Logs.
 */
export function AdminLogsKpiAndFilters({
  stats,
  metadata,
  isStatsLoading,
  logsCount,
  totalElements,
  searchKeyword,
  setSearchKeyword,
  selectedLevel,
  setSelectedLevel,
  selectedStatus,
  setSelectedStatus,
  selectedModule,
  setSelectedModule,
  selectedAction,
  setSelectedAction,
  startDate,
  setStartDate,
  endDate,
  setEndDate,
  setCurrentPage,
  handleResetFilters,
}: AdminLogsKpiAndFiltersProps) {
  return (
    <>
      {/* 2. Analytical Interactive KPI Metrics Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        {/* Card 1: Total Logs */}
        <button
          type="button"
          onClick={() => {
            setSelectedLevel('ALL');
            setSelectedStatus('ALL');
            setCurrentPage(0);
          }}
          className={`p-3.5 sm:p-4 rounded-2xl border text-left transition-all duration-200 shadow-2xs flex flex-col justify-between ${
            selectedLevel === 'ALL' && selectedStatus === 'ALL'
              ? 'border-indigo-500 bg-indigo-50/20 dark:bg-indigo-950/20 ring-2 ring-indigo-500/20'
              : 'border-zinc-200/80 dark:border-zinc-800 bg-white dark:bg-zinc-900 hover:border-indigo-300 dark:hover:border-indigo-800/60'
          }`}
        >
          <div className="flex items-center justify-between w-full">
            <span className="text-[11px] sm:text-xs font-semibold text-zinc-500 dark:text-zinc-400 truncate">
              Tổng số nhật ký
            </span>
            <div className="w-6 h-6 sm:w-7 sm:h-7 rounded-lg bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0">
              <Database className="w-3.5 h-3.5" />
            </div>
          </div>
          <div className="mt-2">
            <div className="text-lg sm:text-2xl font-bold tracking-tight text-zinc-900 dark:text-zinc-100 font-mono">
              {isStatsLoading ? '...' : (stats?.totalLogs ?? 0).toLocaleString()}
            </div>
            <div className="text-[10px] sm:text-[11px] text-zinc-400 truncate mt-0.5">
              Tất cả bản ghi
            </div>
          </div>
        </button>

        {/* Card 2: Success Rate */}
        <button
          type="button"
          onClick={() => {
            setSelectedStatus((prev) => (prev === 'SUCCESS' ? 'ALL' : 'SUCCESS'));
            setCurrentPage(0);
          }}
          className={`p-3.5 sm:p-4 rounded-2xl border text-left transition-all duration-200 shadow-2xs flex flex-col justify-between ${
            selectedStatus === 'SUCCESS'
              ? 'border-emerald-500 bg-emerald-50/20 dark:bg-emerald-950/20 ring-2 ring-emerald-500/20'
              : 'border-zinc-200/80 dark:border-zinc-800 bg-white dark:bg-zinc-900 hover:border-emerald-300 dark:hover:border-emerald-800/60'
          }`}
        >
          <div className="flex items-center justify-between w-full">
            <span className="text-[11px] sm:text-xs font-semibold text-emerald-600 dark:text-emerald-400 truncate">
              Thành công
            </span>
            <div className="w-6 h-6 sm:w-7 sm:h-7 rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
              <CheckCircle2 className="w-3.5 h-3.5" />
            </div>
          </div>
          <div className="mt-2">
            <div className="text-lg sm:text-2xl font-bold tracking-tight text-emerald-600 dark:text-emerald-400 font-mono">
              {isStatsLoading ? '...' : `${(100 - (stats?.errorRate ?? 0)).toFixed(1)}%`}
            </div>
            <div className="text-[10px] sm:text-[11px] text-zinc-400 truncate mt-0.5">
              {(stats?.successCount ?? 0).toLocaleString()} đạt
            </div>
          </div>
        </button>

        {/* Card 3: Failure & Errors */}
        <button
          type="button"
          onClick={() => {
            setSelectedStatus((prev) => (prev === 'FAILURE' ? 'ALL' : 'FAILURE'));
            setCurrentPage(0);
          }}
          className={`p-3.5 sm:p-4 rounded-2xl border text-left transition-all duration-200 shadow-2xs flex flex-col justify-between ${
            selectedStatus === 'FAILURE' || selectedLevel === 'ERROR'
              ? 'border-rose-500 bg-rose-50/20 dark:bg-rose-950/20 ring-2 ring-rose-500/20'
              : 'border-zinc-200/80 dark:border-zinc-800 bg-white dark:bg-zinc-900 hover:border-rose-300 dark:hover:border-rose-800/60'
          }`}
        >
          <div className="flex items-center justify-between w-full">
            <span className="text-[11px] sm:text-xs font-semibold text-rose-600 dark:text-rose-400 truncate">
              Lỗi & Thất bại
            </span>
            <div className="w-6 h-6 sm:w-7 sm:h-7 rounded-lg bg-rose-500/10 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0">
              <AlertTriangle className="w-3.5 h-3.5" />
            </div>
          </div>
          <div className="mt-2">
            <div className="text-lg sm:text-2xl font-bold tracking-tight text-rose-600 dark:text-rose-400 font-mono">
              {isStatsLoading ? '...' : (stats?.failureCount ?? 0).toLocaleString()}
            </div>
            <div className="text-[10px] sm:text-[11px] text-zinc-400 truncate mt-0.5">
              {(stats?.errorRate ?? 0).toFixed(1)}% tỉ lệ lỗi
            </div>
          </div>
        </button>

        {/* Card 4: Latency */}
        <div className="p-3.5 sm:p-4 rounded-2xl border border-zinc-200/80 dark:border-zinc-800 bg-white dark:bg-zinc-900 shadow-2xs flex flex-col justify-between">
          <div className="flex items-center justify-between w-full">
            <span className="text-[11px] sm:text-xs font-semibold text-zinc-500 dark:text-zinc-400 truncate">
              Độ trễ trung bình
            </span>
            <div className="w-6 h-6 sm:w-7 sm:h-7 rounded-lg bg-amber-500/10 text-amber-600 dark:text-amber-400 flex items-center justify-center shrink-0">
              <Zap className="w-3.5 h-3.5" />
            </div>
          </div>
          <div className="mt-2">
            <div className="text-lg sm:text-2xl font-bold tracking-tight text-zinc-900 dark:text-zinc-100 font-mono">
              {isStatsLoading ? '...' : `${stats?.averageExecutionTimeMs ?? 0}ms`}
            </div>
            <div className="text-[10px] sm:text-[11px] text-zinc-400 truncate mt-0.5">
              Tốc độ phản hồi
            </div>
          </div>
        </div>
      </div>

      {/* 3. Filter Controls & Search */}
      <div className="bg-white dark:bg-zinc-900 p-3.5 sm:p-4 rounded-2xl border border-zinc-200/80 dark:border-zinc-800 shadow-2xs space-y-2.5">
        {/* Row 1: Search Bar */}
        <div className="relative w-full">
          <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-zinc-400" />
          <input
            type="text"
            value={searchKeyword}
            onChange={(e) => setSearchKeyword(e.target.value)}
            placeholder="Tìm theo chức năng, người dùng, IP, nội dung..."
            className="w-full pl-9 pr-9 py-2 text-xs sm:text-sm rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50/70 dark:bg-zinc-800/50 text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 focus:outline-hidden focus:ring-2 focus:ring-indigo-500"
          />
          {searchKeyword && (
            <button
              type="button"
              onClick={() => setSearchKeyword('')}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-200 p-1"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>

        {/* Row 2: 4 Quick Filter Selects */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 w-full">
          <select
            value={selectedLevel}
            onChange={(e) => {
              setSelectedLevel(e.target.value);
              setCurrentPage(0);
            }}
            className="w-full px-2.5 py-2 text-xs font-medium rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300 focus:outline-hidden focus:ring-2 focus:ring-indigo-500"
          >
            <option value="ALL">Mức độ: Tất cả</option>
            <option value="INFO">Thông tin (INFO)</option>
            <option value="WARN">Cảnh báo (WARN)</option>
            <option value="ERROR">Lỗi (ERROR)</option>
            <option value="DEBUG">Gỡ lỗi (DEBUG)</option>
          </select>

          <select
            value={selectedStatus}
            onChange={(e) => {
              setSelectedStatus(e.target.value);
              setCurrentPage(0);
            }}
            className="w-full px-2.5 py-2 text-xs font-medium rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300 focus:outline-hidden focus:ring-2 focus:ring-indigo-500"
          >
            <option value="ALL">Trạng thái: Tất cả</option>
            <option value="SUCCESS">Thành công</option>
            <option value="FAILURE">Thất bại</option>
          </select>

          <select
            value={selectedModule}
            onChange={(e) => {
              setSelectedModule(e.target.value);
              setCurrentPage(0);
            }}
            className="w-full px-2.5 py-2 text-xs font-medium rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300 focus:outline-hidden focus:ring-2 focus:ring-indigo-500"
          >
            <option value="ALL">Chức năng: Tất cả</option>
            {metadata?.modules?.map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </select>

          <select
            value={selectedAction}
            onChange={(e) => {
              setSelectedAction(e.target.value);
              setCurrentPage(0);
            }}
            className="w-full px-2.5 py-2 text-xs font-medium rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300 focus:outline-hidden focus:ring-2 focus:ring-indigo-500"
          >
            <option value="ALL">Thao tác: Tất cả</option>
            {metadata?.actions?.map((a) => (
              <option key={a} value={a}>
                {a}
              </option>
            ))}
          </select>
        </div>

        {/* Row 3: Date Range & Reset Bar */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pt-2.5 border-t border-zinc-100 dark:border-zinc-800/80">
          <div className="grid grid-cols-2 sm:flex sm:items-center gap-2 w-full sm:w-auto">
            <div className="relative w-full sm:w-auto">
              <input
                type="datetime-local"
                value={startDate}
                onChange={(e) => {
                  setStartDate(e.target.value);
                  setCurrentPage(0);
                }}
                className="w-full sm:w-auto px-2.5 py-1.5 text-xs rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300 focus:outline-hidden focus:ring-2 focus:ring-indigo-500"
              />
            </div>
            <div className="relative w-full sm:w-auto">
              <input
                type="datetime-local"
                value={endDate}
                onChange={(e) => {
                  setEndDate(e.target.value);
                  setCurrentPage(0);
                }}
                className="w-full sm:w-auto px-2.5 py-1.5 text-xs rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300 focus:outline-hidden focus:ring-2 focus:ring-indigo-500"
              />
            </div>
          </div>

          <div className="flex items-center justify-between sm:justify-end gap-3 w-full sm:w-auto">
            {(searchKeyword ||
              selectedLevel !== 'ALL' ||
              selectedStatus !== 'ALL' ||
              selectedModule !== 'ALL' ||
              selectedAction !== 'ALL' ||
              startDate ||
              endDate) && (
              <button
                type="button"
                onClick={handleResetFilters}
                className="text-xs font-semibold text-rose-600 dark:text-rose-400 hover:underline"
              >
                Xóa bộ lọc
              </button>
            )}

            <div className="text-[11px] text-zinc-400 font-mono ml-auto sm:ml-0">
              <span className="font-semibold text-zinc-900 dark:text-zinc-100">{logsCount}</span> /{' '}
              <span className="font-semibold text-zinc-900 dark:text-zinc-100">{totalElements}</span> bản ghi
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
