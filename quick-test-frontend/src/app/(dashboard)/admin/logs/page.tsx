'use client';

import {
  Activity,
  RefreshCw,
  Trash2,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Database,
  Eye,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  Terminal,
  User,
} from 'lucide-react';
import type { LogLevel, LogStatus } from '@/types/systemLog';
import { useAdminLogs } from '@/hooks/useAdminLogs';
import { AdminLogsKpiAndFilters } from '@/components/admin/logs/AdminLogsKpiAndFilters';
import { AdminLogDetailModal } from '@/components/admin/logs/AdminLogDetailModal';

function renderLevelBadge(level: LogLevel) {
  switch (level) {
    case 'ERROR':
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/20 shrink-0">
          <XCircle className="w-3 h-3 text-rose-500" />
          Lỗi
        </span>
      );
    case 'WARN':
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-amber-500/10 text-amber-600 dark:text-amber-400 border border-amber-500/20 shrink-0">
          <AlertTriangle className="w-3 h-3 text-amber-500" />
          Cảnh báo
        </span>
      );
    case 'DEBUG':
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-purple-500/10 text-purple-600 dark:text-purple-400 border border-purple-500/20 shrink-0">
          <Terminal className="w-3 h-3 text-purple-500" />
          Gỡ lỗi
        </span>
      );
    case 'INFO':
    default:
      return (
        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-sky-500/10 text-sky-600 dark:text-sky-400 border border-sky-500/20 shrink-0">
          <CheckCircle2 className="w-3 h-3 text-sky-500" />
          Thông tin
        </span>
      );
  }
}

function renderStatusBadge(status: LogStatus) {
  if (status === 'SUCCESS') {
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20 shrink-0">
        <CheckCircle2 className="w-3 h-3 text-emerald-500" />
        Thành công
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-rose-500/10 text-rose-600 dark:text-rose-400 border border-rose-500/20 shrink-0">
      <XCircle className="w-3 h-3 text-rose-500" />
      Thất bại
    </span>
  );
}

function formatExecutionTime(ms?: number | null) {
  if (ms == null) return '-';
  let colorClass = 'text-emerald-600 dark:text-emerald-400 font-mono';
  if (ms > 500) {
    colorClass = 'text-rose-600 dark:text-rose-400 font-mono font-bold';
  } else if (ms > 150) {
    colorClass = 'text-amber-600 dark:text-amber-400 font-mono font-medium';
  }
  return <span className={colorClass}>{ms}ms</span>;
}

export default function AdminSystemLogsPage() {
  const {
    logs,
    stats,
    metadata,
    isLoading,
    isStatsLoading,
    currentPage,
    setCurrentPage,
    pageSize,
    setPageSize,
    totalPages,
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
    detailModalLog,
    setDetailModalLog,
    copiedKey,
    activeDetailTab,
    setActiveDetailTab,
    isCleanupModalOpen,
    setIsCleanupModalOpen,
    cleanupDays,
    setCleanupDays,
    isCleaningUp,
    cleanupStatus,
    loadStats,
    fetchLogs,
    handleOpenDetail,
    handleCopy,
    handleExecuteCleanup,
    handleResetFilters,
  } = useAdminLogs();

  return (
    <div className="max-w-7xl mx-auto space-y-4 sm:space-y-5 pb-12">
      {/* 1. Header Section */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4 p-4 sm:p-5 rounded-2xl border border-zinc-200/80 dark:border-zinc-800 bg-white dark:bg-zinc-900 shadow-2xs">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl bg-indigo-500/10 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0">
            <Activity className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-base sm:text-xl font-bold tracking-tight text-zinc-900 dark:text-zinc-100">
              Nhật ký Hệ thống
            </h1>
            <p className="text-xs text-zinc-500 dark:text-zinc-400">
              Lưu vết thao tác và giám sát vận hành
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 self-end sm:self-center">
          <button
            type="button"
            onClick={() => {
              fetchLogs();
              loadStats();
            }}
            disabled={isLoading}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold bg-zinc-100 hover:bg-zinc-200 dark:bg-zinc-800 dark:hover:bg-zinc-700 text-zinc-700 dark:text-zinc-300 transition-colors disabled:opacity-50"
            title="Làm mới dữ liệu"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isLoading ? 'animate-spin' : ''}`} />
            <span className="hidden sm:inline">Làm mới</span>
          </button>

          <button
            type="button"
            onClick={() => setIsCleanupModalOpen(true)}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 dark:bg-rose-950/40 dark:hover:bg-rose-900/60 dark:text-rose-300 dark:border-rose-900/60 transition-colors"
          >
            <Trash2 className="w-3.5 h-3.5 text-rose-600 dark:text-rose-400" />
            <span>Dọn dẹp</span>
          </button>
        </div>
      </div>

      {/* Progress banner for active cleanup */}
      {cleanupStatus?.running && (
        <div className="bg-indigo-50/80 dark:bg-indigo-950/40 border border-indigo-200/80 dark:border-indigo-900/50 rounded-2xl p-3.5 flex items-center justify-between gap-3 shadow-2xs">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-xl bg-indigo-100 dark:bg-indigo-900/60 text-indigo-600 dark:text-indigo-400 flex items-center justify-center shrink-0">
              <RefreshCw className="w-4 h-4 animate-spin" />
            </div>
            <div>
              <div className="text-xs font-semibold text-zinc-900 dark:text-zinc-100 flex items-center gap-2">
                <span>Đang dọn dẹp nhật ký cũ</span>
                <span className="text-[10px] px-2 py-0.5 rounded-full bg-indigo-100 dark:bg-indigo-900/80 text-indigo-700 dark:text-indigo-300 font-medium">
                  {cleanupStatus.totalDeleted.toLocaleString()} bản ghi
                </span>
              </div>
              <p className="text-[11px] text-zinc-500 mt-0.5">
                Tiến trình chạy nền, hệ thống vẫn hoạt động bình thường.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* 2 & 3. KPI Cards & Filters */}
      <AdminLogsKpiAndFilters
        stats={stats}
        metadata={metadata}
        isStatsLoading={isStatsLoading}
        logsCount={logs.length}
        totalElements={totalElements}
        searchKeyword={searchKeyword}
        setSearchKeyword={setSearchKeyword}
        selectedLevel={selectedLevel}
        setSelectedLevel={setSelectedLevel}
        selectedStatus={selectedStatus}
        setSelectedStatus={setSelectedStatus}
        selectedModule={selectedModule}
        setSelectedModule={setSelectedModule}
        selectedAction={selectedAction}
        setSelectedAction={setSelectedAction}
        startDate={startDate}
        setStartDate={setStartDate}
        endDate={endDate}
        setEndDate={setEndDate}
        setCurrentPage={setCurrentPage}
        handleResetFilters={handleResetFilters}
      />

      {/* 4. Main Content: Desktop Table + Mobile Card List */}
      {isLoading ? (
        <div className="py-20 text-center rounded-2xl bg-white dark:bg-zinc-900 border border-zinc-200/80 dark:border-zinc-800 shadow-2xs">
          <RefreshCw className="w-7 h-7 animate-spin mx-auto text-indigo-600 dark:text-indigo-400 mb-2" />
          <p className="text-xs sm:text-sm font-medium text-zinc-500 dark:text-zinc-400">
            Đang tải dữ liệu nhật ký...
          </p>
        </div>
      ) : logs.length === 0 ? (
        <div className="py-16 text-center rounded-2xl bg-white dark:bg-zinc-900 border border-dashed border-zinc-300 dark:border-zinc-800 p-6 space-y-3">
          <div className="w-10 h-10 rounded-xl bg-zinc-100 dark:bg-zinc-800 text-zinc-400 mx-auto flex items-center justify-center">
            <Database className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-sm sm:text-base font-bold text-zinc-900 dark:text-zinc-100">
              Không tìm thấy nhật ký nào
            </h3>
            <p className="text-xs text-zinc-500 max-w-sm mx-auto mt-1">
              Hãy thử điều chỉnh từ khóa tìm kiếm hoặc đặt lại các tiêu chí bộ lọc.
            </p>
          </div>
          {(searchKeyword || selectedLevel !== 'ALL' || selectedStatus !== 'ALL') && (
            <button
              type="button"
              onClick={handleResetFilters}
              className="px-3.5 py-1.5 rounded-xl text-xs font-semibold bg-zinc-100 hover:bg-zinc-200 dark:bg-zinc-800 dark:hover:bg-zinc-700 text-zinc-700 dark:text-zinc-300 transition-colors"
            >
              Đặt lại bộ lọc
            </button>
          )}
        </div>
      ) : (
        <>
          {/* 1. Mobile Card List */}
          <div className="block md:hidden space-y-3">
            {logs.map((log) => (
              <div
                key={log.id}
                className="p-3.5 rounded-2xl border border-zinc-200/80 dark:border-zinc-800 bg-white dark:bg-zinc-900 shadow-2xs space-y-2.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    {renderLevelBadge(log.level)}
                    {renderStatusBadge(log.status)}
                  </div>
                  <div className="text-[11px] text-zinc-400 font-mono shrink-0">
                    {new Date(log.createdAt).toLocaleTimeString('vi-VN')}
                  </div>
                </div>

                <div>
                  <div className="font-semibold text-xs text-zinc-900 dark:text-zinc-100">
                    {log.action}
                  </div>
                  <div className="text-[11px] text-zinc-500 dark:text-zinc-400 font-mono mt-0.5">
                    {log.module}
                  </div>
                </div>

                <div className="flex items-center justify-between text-xs text-zinc-500 pt-1 border-t border-zinc-100 dark:border-zinc-800/80">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <User className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
                    <span className="font-medium text-xs text-zinc-800 dark:text-zinc-200 truncate">
                      {log.actorUsername || 'Hệ thống'}
                    </span>
                    {log.actorRole && (
                      <span className="text-[10px] px-1.5 py-0.2 rounded bg-zinc-100 dark:bg-zinc-800 text-zinc-500 font-mono shrink-0">
                        {log.actorRole}
                      </span>
                    )}
                  </div>

                  <div className="text-[11px] shrink-0 font-mono">
                    {formatExecutionTime(log.executionTimeMs)}
                  </div>
                </div>

                {log.endpoint && (
                  <div className="text-[11px] font-mono text-zinc-500 dark:text-zinc-400 truncate bg-zinc-50 dark:bg-zinc-800/50 px-2 py-1 rounded-lg">
                    {log.httpMethod && (
                      <span className="text-indigo-600 dark:text-indigo-400 font-bold mr-1">
                        {log.httpMethod}
                      </span>
                    )}
                    {log.endpoint}
                  </div>
                )}

                <div className="pt-1">
                  <button
                    type="button"
                    onClick={() => handleOpenDetail(log.id)}
                    className="w-full py-2 px-3 rounded-xl text-xs font-semibold bg-zinc-100 hover:bg-zinc-200 dark:bg-zinc-800 dark:hover:bg-zinc-700 text-zinc-700 dark:text-zinc-300 transition-colors flex items-center justify-center gap-1.5"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    <span>Xem chi tiết</span>
                  </button>
                </div>
              </div>
            ))}
          </div>

          {/* 2. Desktop Table View */}
          <div className="hidden md:block overflow-hidden rounded-2xl border border-zinc-200/80 dark:border-zinc-800 bg-white dark:bg-zinc-900 shadow-2xs">
            <table className="w-full text-left text-xs sm:text-sm">
              <thead className="border-b border-zinc-100 dark:border-zinc-800/80 bg-zinc-50/70 dark:bg-zinc-900/80 text-xs font-semibold text-zinc-400 uppercase tracking-wider">
                <tr>
                  <th className="py-3 px-4">Thời gian</th>
                  <th className="py-3 px-3">Mức độ</th>
                  <th className="py-3 px-3">Trạng thái</th>
                  <th className="py-3 px-4">Chức năng & Thao tác</th>
                  <th className="py-3 px-4">Người thực hiện</th>
                  <th className="py-3 px-4">Đường dẫn API</th>
                  <th className="py-3 px-3">Địa chỉ IP</th>
                  <th className="py-3 px-3">Độ trễ</th>
                  <th className="py-3 px-4 text-right">Chi tiết</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800/80 font-sans">
                {logs.map((log) => (
                  <tr
                    key={log.id}
                    className="hover:bg-zinc-50/60 dark:hover:bg-zinc-800/30 transition-colors group"
                  >
                    <td className="py-3 px-4 whitespace-nowrap text-xs text-zinc-600 dark:text-zinc-400">
                      <div>{new Date(log.createdAt).toLocaleDateString('vi-VN')}</div>
                      <div className="text-[11px] text-zinc-400 font-mono">
                        {new Date(log.createdAt).toLocaleTimeString('vi-VN')}
                      </div>
                    </td>

                    <td className="py-3 px-3 whitespace-nowrap">{renderLevelBadge(log.level)}</td>

                    <td className="py-3 px-3 whitespace-nowrap">{renderStatusBadge(log.status)}</td>

                    <td className="py-3 px-4">
                      <div className="font-semibold text-zinc-900 dark:text-zinc-100 text-xs">
                        {log.action}
                      </div>
                      <div className="text-[11px] text-zinc-400 font-mono">{log.module}</div>
                    </td>

                    <td className="py-3 px-4">
                      {log.actorUsername ? (
                        <div className="flex items-center gap-1.5">
                          <div className="w-5 h-5 rounded-full bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-300 font-bold text-[10px] flex items-center justify-center shrink-0">
                            {log.actorUsername.charAt(0).toUpperCase()}
                          </div>
                          <span className="font-medium text-xs text-zinc-800 dark:text-zinc-200 truncate">
                            {log.actorUsername}
                          </span>
                          {log.actorRole && (
                            <span className="text-[10px] px-1.5 py-0.2 rounded bg-zinc-100 dark:bg-zinc-800 text-zinc-500 font-mono shrink-0">
                              {log.actorRole}
                            </span>
                          )}
                        </div>
                      ) : (
                        <span className="text-xs text-zinc-400 italic">Hệ thống</span>
                      )}
                    </td>

                    <td className="py-3 px-4 max-w-[200px] truncate">
                      {log.endpoint ? (
                        <div className="text-xs font-mono truncate">
                          {log.httpMethod && (
                            <span className="font-bold text-[11px] text-indigo-600 dark:text-indigo-400 mr-1.5">
                              {log.httpMethod}
                            </span>
                          )}
                          <span className="text-zinc-700 dark:text-zinc-300" title={log.endpoint}>
                            {log.endpoint}
                          </span>
                        </div>
                      ) : (
                        <span className="text-xs text-zinc-400">-</span>
                      )}
                    </td>

                    <td className="py-3 px-3 whitespace-nowrap text-xs font-mono text-zinc-500">
                      {log.ipAddress || '-'}
                    </td>

                    <td className="py-3 px-3 whitespace-nowrap text-xs">
                      {formatExecutionTime(log.executionTimeMs)}
                    </td>

                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => handleOpenDetail(log.id)}
                        className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-700 dark:hover:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
                        title="Xem chi tiết"
                      >
                        <Eye className="w-4 h-4" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}

      {/* 5. Pagination Bar */}
      <div className="p-3.5 sm:p-4 rounded-2xl border border-zinc-200/80 dark:border-zinc-800 bg-white dark:bg-zinc-900 shadow-2xs flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-zinc-600 dark:text-zinc-400">
        <div className="flex items-center gap-2">
          <span>Hiển thị</span>
          <select
            value={pageSize}
            onChange={(e) => {
              setPageSize(Number(e.target.value));
              setCurrentPage(0);
            }}
            className="px-2 py-1 rounded-lg border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800 text-zinc-800 dark:text-zinc-200 focus:outline-hidden"
          >
            <option value={10}>10</option>
            <option value={20}>20</option>
            <option value={50}>50</option>
            <option value={100}>100</option>
          </select>
          <span>bản ghi / trang</span>
        </div>

        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setCurrentPage(0)}
            disabled={currentPage === 0 || isLoading}
            className="p-1.5 rounded-lg border border-zinc-200 dark:border-zinc-700 hover:bg-zinc-100 dark:hover:bg-zinc-800 disabled:opacity-30 disabled:cursor-not-allowed"
            title="Trang đầu"
          >
            <ChevronsLeft className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => setCurrentPage((prev) => Math.max(0, prev - 1))}
            disabled={currentPage === 0 || isLoading}
            className="p-1.5 rounded-lg border border-zinc-200 dark:border-zinc-700 hover:bg-zinc-100 dark:hover:bg-zinc-800 disabled:opacity-30 disabled:cursor-not-allowed"
            title="Trang trước"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>

          <span className="px-3 font-medium text-xs">
            Trang <span className="font-bold text-zinc-900 dark:text-zinc-100">{currentPage + 1}</span> /{' '}
            {totalPages}
          </span>

          <button
            type="button"
            onClick={() => setCurrentPage((prev) => Math.min(totalPages - 1, prev + 1))}
            disabled={currentPage >= totalPages - 1 || isLoading}
            className="p-1.5 rounded-lg border border-zinc-200 dark:border-zinc-700 hover:bg-zinc-100 dark:hover:bg-zinc-800 disabled:opacity-30 disabled:cursor-not-allowed"
            title="Trang sau"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={() => setCurrentPage(totalPages - 1)}
            disabled={currentPage >= totalPages - 1 || isLoading}
            className="p-1.5 rounded-lg border border-zinc-200 dark:border-zinc-700 hover:bg-zinc-100 dark:hover:bg-zinc-800 disabled:opacity-30 disabled:cursor-not-allowed"
            title="Trang cuối"
          >
            <ChevronsRight className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* 6 & 7. Modals */}
      <AdminLogDetailModal
        detailModalLog={detailModalLog}
        setDetailModalLog={setDetailModalLog}
        activeDetailTab={activeDetailTab}
        setActiveDetailTab={setActiveDetailTab}
        copiedKey={copiedKey}
        handleCopy={handleCopy}
        renderLevelBadge={renderLevelBadge}
        renderStatusBadge={renderStatusBadge}
        formatExecutionTime={formatExecutionTime}
        isCleanupModalOpen={isCleanupModalOpen}
        setIsCleanupModalOpen={setIsCleanupModalOpen}
        cleanupDays={cleanupDays}
        setCleanupDays={setCleanupDays}
        isCleaningUp={isCleaningUp}
        handleExecuteCleanup={handleExecuteCleanup}
      />
    </div>
  );
}
