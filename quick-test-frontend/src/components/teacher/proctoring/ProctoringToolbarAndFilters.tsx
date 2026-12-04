'use client';

import { Search, LayoutGrid, List } from 'lucide-react';
import { cn } from '@/lib/utils';

interface ProctoringToolbarAndFiltersProps {
  searchQuery: string;
  onSearchChange: (value: string) => void;
  statusFilter: string;
  onStatusFilterChange: (value: string) => void;
  sortOption: string;
  onSortOptionChange: (value: string) => void;
  viewMode: 'grid' | 'table';
  onViewModeChange: (mode: 'grid' | 'table') => void;
  onResetPage: () => void;
}

const FILTER_TABS = [
  { id: 'ALL', label: 'Tất cả' },
  { id: 'IN_PROGRESS', label: 'Đang làm' },
  { id: 'VIOLATION', label: 'Vi phạm' },
  { id: 'ONLINE', label: 'Trực tuyến' },
  { id: 'SUBMITTED', label: 'Đã nộp' },
  { id: 'DISQUALIFIED', label: 'Đình chỉ' },
];

/**
 * Filter, search, sort, and view-mode toolbar for the instructor proctoring monitor.
 */
export function ProctoringToolbarAndFilters({
  searchQuery,
  onSearchChange,
  statusFilter,
  onStatusFilterChange,
  sortOption,
  onSortOptionChange,
  viewMode,
  onViewModeChange,
  onResetPage,
}: ProctoringToolbarAndFiltersProps) {
  return (
    <div className="rounded-2xl border border-zinc-200/80 dark:border-zinc-800/80 bg-white dark:bg-zinc-950 p-3.5 sm:p-4 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-2.5 sm:gap-3">
      {/* Search Input */}
      <div className="relative w-full md:w-auto md:flex-1 md:max-w-md">
        <Search className="w-4 h-4 text-zinc-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => {
            onSearchChange(e.target.value);
            onResetPage();
          }}
          placeholder="Tìm kiếm theo tên hoặc mã người làm bài..."
          className="w-full pl-9 pr-4 py-2 text-xs rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-zinc-900 dark:text-zinc-100 placeholder-zinc-400 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 transition-all"
        />
      </div>

      {/* Status Filter Buttons */}
      <div className="flex items-center gap-1.5 overflow-x-auto scrollbar-none py-0.5 w-full md:w-auto">
        {FILTER_TABS.map((tab) => (
          <button
            key={tab.id}
            onClick={() => {
              onStatusFilterChange(tab.id);
              onResetPage();
            }}
            className={cn(
              'px-2.5 sm:px-3 py-1.5 rounded-xl text-xs font-semibold transition-all whitespace-nowrap cursor-pointer',
              statusFilter === tab.id
                ? 'bg-zinc-900 text-white dark:bg-zinc-100 dark:text-zinc-900 shadow-sm'
                : 'bg-zinc-100 hover:bg-zinc-200 text-zinc-600 dark:bg-zinc-900 dark:hover:bg-zinc-800 dark:text-zinc-400'
            )}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Sort Selector + View Mode Toggle */}
      <div className="flex items-center justify-between md:justify-end gap-2 w-full md:w-auto pt-1 md:pt-0 md:pl-2 md:border-l md:border-zinc-200 md:dark:border-zinc-800">
        <div className="flex items-center gap-1.5">
          <span className="text-xs text-zinc-500 dark:text-zinc-400 whitespace-nowrap">Sắp xếp:</span>
          <select
            value={sortOption}
            onChange={(e) => {
              onSortOptionChange(e.target.value);
              onResetPage();
            }}
            className="px-2.5 py-1.5 text-xs rounded-xl bg-zinc-50 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-zinc-800 dark:text-zinc-200 focus:outline-none focus:border-indigo-500 cursor-pointer"
          >
            <option value="violationCount,desc">Vi phạm nhiều nhất</option>
            <option value="startTime,desc">Thời gian mới nhất</option>
            <option value="startTime,asc">Thời gian cũ nhất</option>
          </select>
        </div>

        {/* View Mode Toggle */}
        <div className="flex items-center p-1 rounded-xl bg-zinc-100 dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 shrink-0">
          <button
            onClick={() => onViewModeChange('grid')}
            className={cn(
              'p-1.5 rounded-lg text-xs transition-colors cursor-pointer',
              viewMode === 'grid'
                ? 'bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 shadow-xs'
                : 'text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-300'
            )}
            title="Xem dạng thẻ lưới"
          >
            <LayoutGrid className="w-4 h-4" />
          </button>
          <button
            onClick={() => onViewModeChange('table')}
            className={cn(
              'p-1.5 rounded-lg text-xs transition-colors cursor-pointer',
              viewMode === 'table'
                ? 'bg-white dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 shadow-xs'
                : 'text-zinc-500 hover:text-zinc-900 dark:hover:text-zinc-300'
            )}
            title="Xem dạng danh sách bảng"
          >
            <List className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
