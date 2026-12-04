'use client';

import React from 'react';
import {
  Users,
  Search,
  Shield,
  UserCheck,
  GraduationCap,
  X,
} from 'lucide-react';

interface AdminUsersKpiAndFiltersProps {
  totalElements: number;
  selectedRole: string;
  setSelectedRole: React.Dispatch<React.SetStateAction<string>>;
  searchKeyword: string;
  setSearchKeyword: React.Dispatch<React.SetStateAction<string>>;
  selectedStatus: string;
  setSelectedStatus: React.Dispatch<React.SetStateAction<string>>;
  setCurrentPage: React.Dispatch<React.SetStateAction<number>>;
  isFiltered: boolean;
  handleSearchSubmit: (e: React.FormEvent) => void;
  handleResetFilters: () => void;
}

/**
 * Interactive role metric cards and search/status filter bar for Admin Users page.
 */
export function AdminUsersKpiAndFilters({
  totalElements,
  selectedRole,
  setSelectedRole,
  searchKeyword,
  setSearchKeyword,
  selectedStatus,
  setSelectedStatus,
  setCurrentPage,
  isFiltered,
  handleSearchSubmit,
  handleResetFilters,
}: AdminUsersKpiAndFiltersProps) {
  return (
    <>
      {/* 4 Interactive Role Metric Cards (Click to filter by role) */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5 sm:gap-3">
        {/* Card 1: All Users */}
        <button
          type="button"
          onClick={() => {
            setSelectedRole('ALL');
            setCurrentPage(0);
          }}
          className={`p-3.5 sm:p-4 rounded-2xl border text-left transition-all duration-200 shadow-2xs flex flex-col justify-between ${
            selectedRole === 'ALL'
              ? 'border-indigo-600 bg-white dark:bg-zinc-900 ring-2 ring-indigo-500/20'
              : 'border-zinc-200/80 dark:border-zinc-800 bg-white dark:bg-zinc-900 hover:border-zinc-300 dark:hover:border-zinc-700'
          }`}
        >
          <div className="flex items-center justify-between w-full">
            <span className="text-[11px] sm:text-xs font-medium text-zinc-500 dark:text-zinc-400 truncate">
              Tất cả tài khoản
            </span>
            <div className="w-6 h-6 sm:w-7 sm:h-7 rounded-lg bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0">
              <Users className="w-3.5 h-3.5" />
            </div>
          </div>
          <div className="mt-2">
            <span className="text-lg sm:text-2xl font-bold text-zinc-900 dark:text-zinc-100">
              {totalElements}
            </span>
          </div>
        </button>

        {/* Card 2: Teachers */}
        <button
          type="button"
          onClick={() => {
            setSelectedRole((prev) => (prev === 'TEACHER' ? 'ALL' : 'TEACHER'));
            setCurrentPage(0);
          }}
          className={`p-3.5 sm:p-4 rounded-2xl border text-left transition-all duration-200 shadow-2xs flex flex-col justify-between ${
            selectedRole === 'TEACHER'
              ? 'border-indigo-500 bg-indigo-50/20 dark:bg-indigo-950/20 ring-2 ring-indigo-500/20'
              : 'border-zinc-200/80 dark:border-zinc-800 bg-white dark:bg-zinc-900 hover:border-indigo-300 dark:hover:border-indigo-800/60'
          }`}
        >
          <div className="flex items-center justify-between w-full">
            <span className="text-[11px] sm:text-xs font-semibold text-indigo-600 dark:text-indigo-400 truncate">
              Giáo viên
            </span>
            <div className="w-6 h-6 sm:w-7 sm:h-7 rounded-lg bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0">
              <UserCheck className="w-3.5 h-3.5" />
            </div>
          </div>
          <div className="mt-2">
            <span className="text-lg sm:text-2xl font-bold text-indigo-600 dark:text-indigo-400">
              {selectedRole === 'TEACHER' ? totalElements : 'Lọc'}
            </span>
          </div>
        </button>

        {/* Card 3: Students */}
        <button
          type="button"
          onClick={() => {
            setSelectedRole((prev) => (prev === 'STUDENT' ? 'ALL' : 'STUDENT'));
            setCurrentPage(0);
          }}
          className={`p-3.5 sm:p-4 rounded-2xl border text-left transition-all duration-200 shadow-2xs flex flex-col justify-between ${
            selectedRole === 'STUDENT'
              ? 'border-emerald-500 bg-emerald-50/20 dark:bg-emerald-950/20 ring-2 ring-emerald-500/20'
              : 'border-zinc-200/80 dark:border-zinc-800 bg-white dark:bg-zinc-900 hover:border-emerald-300 dark:hover:border-emerald-800/60'
          }`}
        >
          <div className="flex items-center justify-between w-full">
            <span className="text-[11px] sm:text-xs font-semibold text-emerald-600 dark:text-emerald-400 truncate">
              Học sinh
            </span>
            <div className="w-6 h-6 sm:w-7 sm:h-7 rounded-lg bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
              <GraduationCap className="w-3.5 h-3.5" />
            </div>
          </div>
          <div className="mt-2">
            <span className="text-lg sm:text-2xl font-bold text-emerald-600 dark:text-emerald-400">
              {selectedRole === 'STUDENT' ? totalElements : 'Lọc'}
            </span>
          </div>
        </button>

        {/* Card 4: Admins */}
        <button
          type="button"
          onClick={() => {
            setSelectedRole((prev) => (prev === 'ADMIN' ? 'ALL' : 'ADMIN'));
            setCurrentPage(0);
          }}
          className={`p-3.5 sm:p-4 rounded-2xl border text-left transition-all duration-200 shadow-2xs flex flex-col justify-between ${
            selectedRole === 'ADMIN'
              ? 'border-rose-500 bg-rose-50/20 dark:bg-rose-950/20 ring-2 ring-rose-500/20'
              : 'border-zinc-200/80 dark:border-zinc-800 bg-white dark:bg-zinc-900 hover:border-rose-300 dark:hover:border-rose-800/60'
          }`}
        >
          <div className="flex items-center justify-between w-full">
            <span className="text-[11px] sm:text-xs font-semibold text-rose-600 dark:text-rose-400 truncate">
              Quản trị viên
            </span>
            <div className="w-6 h-6 sm:w-7 sm:h-7 rounded-lg bg-rose-500/10 text-rose-600 dark:text-rose-400 flex items-center justify-center shrink-0">
              <Shield className="w-3.5 h-3.5" />
            </div>
          </div>
          <div className="mt-2">
            <span className="text-lg sm:text-2xl font-bold text-rose-600 dark:text-rose-400">
              {selectedRole === 'ADMIN' ? totalElements : 'Lọc'}
            </span>
          </div>
        </button>
      </div>

      {/* Filter and Search Bar */}
      <div className="p-3 sm:p-4 rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200/80 dark:border-zinc-800 shadow-2xs flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        {/* Search Input */}
        <form onSubmit={handleSearchSubmit} className="flex-1 relative">
          <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-zinc-400" />
          <input
            type="text"
            placeholder="Tìm theo tên, email hoặc tài khoản..."
            value={searchKeyword}
            onChange={(e) => setSearchKeyword(e.target.value)}
            className="w-full pl-9 pr-9 py-2 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50/70 dark:bg-zinc-800/50 text-xs sm:text-sm text-zinc-900 dark:text-zinc-100 placeholder:text-zinc-400 focus:outline-hidden focus:ring-2 focus:ring-indigo-500"
          />
          {searchKeyword && (
            <button
              type="button"
              onClick={() => {
                setSearchKeyword('');
                setCurrentPage(0);
              }}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-600 p-0.5"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </form>

        {/* Secondary Filter Controls */}
        <div className="flex items-center gap-2 flex-wrap">
          {/* Status Select */}
          <select
            value={selectedStatus}
            onChange={(e) => {
              setSelectedStatus(e.target.value);
              setCurrentPage(0);
            }}
            className="px-3 py-2 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800/70 text-xs font-medium text-zinc-700 dark:text-zinc-300 focus:outline-hidden focus:ring-2 focus:ring-indigo-500"
          >
            <option value="ALL">Tất cả trạng thái</option>
            <option value="ACTIVE">Đang hoạt động</option>
            <option value="INACTIVE">Đã khóa</option>
          </select>

          {/* Reset Filters */}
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
