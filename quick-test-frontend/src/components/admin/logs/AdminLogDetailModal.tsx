'use client';

import React from 'react';
import {
  RefreshCw,
  Trash2,
  AlertTriangle,
  X,
  Copy,
  Check,
  Terminal,
} from 'lucide-react';
import type { AdminSystemLogDetail, LogLevel, LogStatus } from '@/types/systemLog';

interface AdminLogDetailModalProps {
  detailModalLog: AdminSystemLogDetail | null;
  setDetailModalLog: (log: AdminSystemLogDetail | null) => void;
  activeDetailTab: 'OVERVIEW' | 'PAYLOAD' | 'ERROR';
  setActiveDetailTab: (tab: 'OVERVIEW' | 'PAYLOAD' | 'ERROR') => void;
  copiedKey: string | null;
  handleCopy: (text: string, key: string) => void;
  renderLevelBadge: (level: LogLevel) => React.ReactNode;
  renderStatusBadge: (status: LogStatus) => React.ReactNode;
  formatExecutionTime: (ms?: number | null) => React.ReactNode;
  isCleanupModalOpen: boolean;
  setIsCleanupModalOpen: (open: boolean) => void;
  cleanupDays: number;
  setCleanupDays: (days: number) => void;
  isCleaningUp: boolean;
  handleExecuteCleanup: () => Promise<void>;
}

/**
 * Detail inspection modal (Overview, JSON payload, Error stacktrace)
 * and Retention cleanup modal for Admin System Logs page.
 */
export function AdminLogDetailModal({
  detailModalLog,
  setDetailModalLog,
  activeDetailTab,
  setActiveDetailTab,
  copiedKey,
  handleCopy,
  renderLevelBadge,
  renderStatusBadge,
  formatExecutionTime,
  isCleanupModalOpen,
  setIsCleanupModalOpen,
  cleanupDays,
  setCleanupDays,
  isCleaningUp,
  handleExecuteCleanup,
}: AdminLogDetailModalProps) {
  return (
    <>
      {/* 6. Detail Modal */}
      {detailModalLog && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/60 backdrop-blur-xs">
          <div className="bg-white dark:bg-zinc-900 w-full max-w-3xl rounded-2xl border border-zinc-200/80 dark:border-zinc-800 shadow-xl flex flex-col max-h-[90vh] overflow-hidden">
            {/* Modal Header */}
            <div className="p-4 sm:p-5 border-b border-zinc-100 dark:border-zinc-800 flex items-start justify-between gap-3 shrink-0">
              <div className="space-y-1.5 min-w-0 flex-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <h3 className="text-sm sm:text-base font-bold text-zinc-900 dark:text-zinc-100">
                    Chi tiết nhật ký hoạt động
                  </h3>
                  <div className="flex items-center gap-1.5">
                    {renderLevelBadge(detailModalLog.level)}
                    {renderStatusBadge(detailModalLog.status)}
                  </div>
                </div>
                <div className="flex items-center gap-1.5 text-[11px] text-zinc-400 font-mono">
                  <span className="truncate">ID: {detailModalLog.id}</span>
                  <button
                    type="button"
                    onClick={() => handleCopy(detailModalLog.id, 'id')}
                    className="p-1 hover:text-zinc-600 dark:hover:text-zinc-200 transition-colors shrink-0"
                    title="Sao chép ID"
                  >
                    {copiedKey === 'id' ? <Check className="w-3 h-3 text-emerald-500" /> : <Copy className="w-3 h-3" />}
                  </button>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setDetailModalLog(null)}
                className="p-1.5 rounded-lg text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Modal Segmented Tabs */}
            <div className="p-3 sm:px-5 sm:py-3 border-b border-zinc-100 dark:border-zinc-800 bg-zinc-50/50 dark:bg-zinc-800/30 shrink-0">
              <div className="grid grid-cols-2 sm:flex sm:items-center gap-1.5 bg-zinc-200/50 dark:bg-zinc-800/60 p-1 rounded-xl">
                <button
                  type="button"
                  onClick={() => setActiveDetailTab('OVERVIEW')}
                  className={`py-1.5 px-3 rounded-lg text-xs font-semibold transition-all ${
                    activeDetailTab === 'OVERVIEW'
                      ? 'bg-white dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100 shadow-2xs'
                      : 'text-zinc-500 hover:text-zinc-700 dark:hover:text-zinc-300'
                  }`}
                >
                  Tổng quan
                </button>
                <button
                  type="button"
                  onClick={() => setActiveDetailTab('PAYLOAD')}
                  className={`py-1.5 px-3 rounded-lg text-xs font-semibold transition-all ${
                    activeDetailTab === 'PAYLOAD'
                      ? 'bg-white dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100 shadow-2xs'
                      : 'text-zinc-500 hover:text-zinc-700 dark:hover:text-zinc-300'
                  }`}
                >
                  Dữ liệu JSON
                </button>
                {detailModalLog.errorMessage && (
                  <button
                    type="button"
                    onClick={() => setActiveDetailTab('ERROR')}
                    className={`col-span-2 sm:col-span-1 py-1.5 px-3 rounded-lg text-xs font-semibold transition-all flex items-center justify-center gap-1.5 ${
                      activeDetailTab === 'ERROR'
                        ? 'bg-rose-600 text-white shadow-2xs'
                        : 'text-rose-500 hover:text-rose-600'
                    }`}
                  >
                    <AlertTriangle className="w-3.5 h-3.5" />
                    Lỗi hệ thống
                  </button>
                )}
              </div>
            </div>

            {/* Modal Body */}
            <div className="p-4 sm:p-5 overflow-y-auto space-y-4 flex-1">
              {activeDetailTab === 'OVERVIEW' && (
                <div className="space-y-3.5">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs">
                    <div className="p-3 rounded-xl bg-zinc-50 dark:bg-zinc-800/50 border border-zinc-200/60 dark:border-zinc-800">
                      <span className="text-[11px] text-zinc-400 font-medium">Chức năng & Thao tác:</span>
                      <p className="font-semibold text-zinc-900 dark:text-zinc-100 mt-0.5">
                        {detailModalLog.module} - {detailModalLog.action}
                      </p>
                    </div>

                    <div className="p-3 rounded-xl bg-zinc-50 dark:bg-zinc-800/50 border border-zinc-200/60 dark:border-zinc-800">
                      <span className="text-[11px] text-zinc-400 font-medium">Thời gian:</span>
                      <p className="font-semibold text-zinc-900 dark:text-zinc-100 mt-0.5">
                        {new Date(detailModalLog.createdAt).toLocaleString('vi-VN')}
                      </p>
                    </div>

                    <div className="p-3 rounded-xl bg-zinc-50 dark:bg-zinc-800/50 border border-zinc-200/60 dark:border-zinc-800">
                      <span className="text-[11px] text-zinc-400 font-medium">Người thực hiện:</span>
                      <p className="font-semibold text-zinc-900 dark:text-zinc-100 mt-0.5">
                        {detailModalLog.actorUsername || 'Hệ thống'} {detailModalLog.actorRole ? `(${detailModalLog.actorRole})` : ''}
                      </p>
                      {detailModalLog.actorId && (
                        <p className="text-[10px] font-mono text-zinc-400 mt-0.5">ID: {detailModalLog.actorId}</p>
                      )}
                    </div>

                    <div className="p-3 rounded-xl bg-zinc-50 dark:bg-zinc-800/50 border border-zinc-200/60 dark:border-zinc-800">
                      <span className="text-[11px] text-zinc-400 font-medium">Thời gian xử lý:</span>
                      <p className="mt-0.5 font-mono">{formatExecutionTime(detailModalLog.executionTimeMs)}</p>
                    </div>

                    <div className="p-3 rounded-xl bg-zinc-50 dark:bg-zinc-800/50 border border-zinc-200/60 dark:border-zinc-800">
                      <span className="text-[11px] text-zinc-400 font-medium">API Endpoint:</span>
                      <p className="font-mono text-zinc-800 dark:text-zinc-200 mt-0.5">
                        {detailModalLog.httpMethod} {detailModalLog.endpoint || 'Tác vụ nội bộ'}
                      </p>
                    </div>

                    <div className="p-3 rounded-xl bg-zinc-50 dark:bg-zinc-800/50 border border-zinc-200/60 dark:border-zinc-800">
                      <span className="text-[11px] text-zinc-400 font-medium">Địa chỉ IP:</span>
                      <p className="font-mono text-zinc-800 dark:text-zinc-200 mt-0.5">
                        {detailModalLog.ipAddress || 'Nội bộ'}
                      </p>
                    </div>
                  </div>

                  {detailModalLog.errorMessage && (
                    <div className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/20 space-y-1.5">
                      <div className="flex items-center gap-1.5 text-rose-600 dark:text-rose-400 font-semibold text-xs">
                        <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                        <span>Thông báo lỗi:</span>
                      </div>
                      <p className="font-mono text-xs text-rose-700 dark:text-rose-300 whitespace-pre-wrap leading-relaxed">
                        {detailModalLog.errorMessage}
                      </p>
                    </div>
                  )}
                </div>
              )}

              {activeDetailTab === 'PAYLOAD' && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-zinc-500">
                      Dữ liệu JSON chi tiết:
                    </span>
                    <button
                      type="button"
                      onClick={() => handleCopy(detailModalLog.details || '{}', 'payload')}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-zinc-100 hover:bg-zinc-200 dark:bg-zinc-800 dark:hover:bg-zinc-700 text-zinc-700 dark:text-zinc-300 transition-colors"
                    >
                      {copiedKey === 'payload' ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>Sao chép JSON</span>
                    </button>
                  </div>
                  <pre className="p-4 rounded-xl bg-zinc-950 text-emerald-400 font-mono text-xs overflow-x-auto max-h-96 leading-relaxed border border-zinc-800">
                    {(() => {
                      if (!detailModalLog.details) return '// Không có dữ liệu bổ sung';
                      try {
                        const parsed = JSON.parse(detailModalLog.details);
                        return JSON.stringify(parsed, null, 2);
                      } catch {
                        return detailModalLog.details;
                      }
                    })()}
                  </pre>
                </div>
              )}

              {activeDetailTab === 'ERROR' && detailModalLog.errorMessage && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-rose-600 dark:text-rose-400 flex items-center gap-1">
                      <Terminal className="w-3.5 h-3.5" />
                      Chi tiết mã lỗi & Stacktrace:
                    </span>
                    <button
                      type="button"
                      onClick={() => handleCopy(detailModalLog.errorMessage || '', 'error')}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold bg-zinc-100 hover:bg-zinc-200 dark:bg-zinc-800 dark:hover:bg-zinc-700 text-zinc-700 dark:text-zinc-300 transition-colors"
                    >
                      {copiedKey === 'error' ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>Sao chép lỗi</span>
                    </button>
                  </div>
                  <pre className="p-4 rounded-xl bg-zinc-950 text-rose-300 font-mono text-xs overflow-x-auto max-h-96 leading-relaxed border border-zinc-800 whitespace-pre-wrap">
                    {detailModalLog.errorMessage}
                  </pre>
                </div>
              )}
            </div>

            {/* Modal Footer */}
            <div className="p-3 sm:p-4 border-t border-zinc-100 dark:border-zinc-800 flex justify-end shrink-0">
              <button
                type="button"
                onClick={() => setDetailModalLog(null)}
                className="px-4 py-2 text-xs font-medium rounded-xl bg-zinc-100 hover:bg-zinc-200 text-zinc-700 dark:bg-zinc-800 dark:hover:bg-zinc-700 dark:text-zinc-300 transition-colors"
              >
                Đóng
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 7. Retention Cleanup Modal */}
      {isCleanupModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/60 backdrop-blur-xs">
          <div className="bg-white dark:bg-zinc-900 w-full max-w-md rounded-2xl border border-zinc-200/80 dark:border-zinc-800 shadow-xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-xl bg-rose-500/10 text-rose-600 flex items-center justify-center shrink-0">
                  <Trash2 className="w-4 h-4" />
                </div>
                <div>
                  <h3 className="text-sm sm:text-base font-bold text-zinc-900 dark:text-zinc-100">
                    Dọn dẹp nhật ký cũ
                  </h3>
                  <p className="text-[11px] text-zinc-400">
                    Giải phóng dung lượng các bản ghi quá hạn
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsCleanupModalOpen(false)}
                className="p-1 rounded-lg text-zinc-400 hover:text-zinc-600 dark:hover:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs text-zinc-600 dark:text-zinc-400 leading-relaxed">
              Các bản ghi trước thời hạn sẽ bị xóa vĩnh viễn và <strong className="text-rose-600 dark:text-rose-400 font-semibold">không thể khôi phục</strong>.
            </p>

            <div className="space-y-2.5">
              <label className="text-xs font-semibold text-zinc-700 dark:text-zinc-300">
                Giữ lại nhật ký trong vòng:
              </label>

              <div className="grid grid-cols-3 gap-2">
                {[7, 30, 90].map((d) => (
                  <button
                    key={d}
                    type="button"
                    onClick={() => setCleanupDays(d)}
                    className={`py-2 px-3 text-xs rounded-xl border font-semibold transition-all text-center ${
                      cleanupDays === d
                        ? 'bg-rose-500/10 border-rose-500 text-rose-600 dark:text-rose-400 ring-1 ring-rose-500/20'
                        : 'border-zinc-200 dark:border-zinc-800 text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800'
                    }`}
                  >
                    {d} ngày
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-2 pt-1">
                <span className="text-xs text-zinc-500">Hoặc tùy chỉnh:</span>
                <input
                  type="number"
                  min={1}
                  max={365}
                  value={cleanupDays}
                  onChange={(e) => setCleanupDays(Math.max(1, Number(e.target.value)))}
                  className="w-20 px-3 py-1.5 text-xs font-semibold rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100 focus:outline-hidden focus:ring-2 focus:ring-rose-500 font-mono text-center"
                />
                <span className="text-xs text-zinc-400">ngày</span>
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-zinc-100 dark:border-zinc-800">
              <button
                type="button"
                onClick={() => setIsCleanupModalOpen(false)}
                disabled={isCleaningUp}
                className="px-4 py-2 text-xs font-medium rounded-xl bg-zinc-100 hover:bg-zinc-200 text-zinc-700 dark:bg-zinc-800 dark:hover:bg-zinc-700 dark:text-zinc-300 transition-colors disabled:opacity-50"
              >
                Hủy
              </button>
              <button
                type="button"
                onClick={handleExecuteCleanup}
                disabled={isCleaningUp}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-xl bg-rose-600 hover:bg-rose-500 text-white shadow-sm shadow-rose-600/20 transition-all disabled:opacity-50"
              >
                {isCleaningUp && <RefreshCw className="w-3.5 h-3.5 animate-spin" />}
                Xác nhận dọn dẹp
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
