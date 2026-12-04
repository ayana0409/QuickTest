'use client';

import React from 'react';
import { useParams, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import {
  ArrowLeft,
  ShieldAlert,
  ShieldCheck,
  RefreshCw,
  Volume2,
  VolumeX,
  Wifi,
  Copy,
  Check,
  Clock,
  Radio,
  BarChart3,
  FileEdit,
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
} from 'lucide-react';
import { Button } from '@/components/common/Button';
import { Badge } from '@/components/common/Badge';
import {
  ProctoringMetricCards,
  LiveViolationStream,
  CandidateMonitorCard,
  CandidateMonitorTable,
  CandidateDetailModal,
  DisqualifyConfirmModal,
} from '@/components/proctoring';
import { ExamAttemptsTab } from '@/components/exam/ExamAttemptsTab';
import { ProctoringToolbarAndFilters } from '@/components/teacher/proctoring/ProctoringToolbarAndFilters';
import { useProctoringMonitor } from '@/hooks/useProctoringMonitor';
import { formatExamStatus } from '@/lib/formatters/statusFormatter';
import type { AttemptMonitorItem } from '@/types/proctoring';
import { cn } from '@/lib/utils';

/**
 * Teacher Live Proctoring Command Dashboard.
 * Provides real-time candidate telemetry, live violation feeds via WebSocket STOMP,
 * candidate inspection, and manual disqualification actions.
 */
export default function TeacherLiveProctoringPage() {
  const params = useParams();
  const searchParams = useSearchParams();
  const examId = params?.id as string;
  const urlTab = searchParams.get('tab');

  const {
    activeSubTab,
    exam,
    loadingExam,
    copiedCode,
    candidates,
    filteredCandidates,
    loadingCandidates,
    searchQuery,
    setSearchQuery,
    statusFilter,
    setStatusFilter,
    viewMode,
    setViewMode,
    currentPage,
    setCurrentPage,
    pageSize,
    setPageSize,
    totalPages,
    totalCandidates,
    sortOption,
    setSortOption,
    connectionStatus,
    soundEnabled,
    setSoundEnabled,
    violationEvents,
    setViolationEvents,
    inspectAttemptId,
    setInspectAttemptId,
    disqualifyCandidate,
    setDisqualifyCandidate,
    isDisqualifying,
    stats,
    fetchCandidates,
    fetchExamStats,
    handleSwitchSubTab,
    handleCopyCode,
    handleConfirmDisqualify,
  } = useProctoringMonitor(examId, urlTab);

  return (
    <div className="space-y-6 pb-12">
      {/* Top Breadcrumb & Header Bar */}
      <div className="rounded-2xl border border-zinc-200/80 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-4 sm:p-5 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <Link href="/teacher/exams">
              <button
                type="button"
                className="w-8 h-8 rounded-xl bg-zinc-100 hover:bg-zinc-200 dark:bg-zinc-800 dark:hover:bg-zinc-700 text-zinc-600 dark:text-zinc-300 flex items-center justify-center transition-colors shrink-0 cursor-pointer"
                title="Quay lại danh sách bộ câu hỏi"
              >
                <ArrowLeft className="w-4 h-4" />
              </button>
            </Link>

            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h1 className="text-base sm:text-xl font-bold tracking-tight text-zinc-900 dark:text-zinc-100 truncate">
                  {loadingExam ? 'Đang tải bộ câu hỏi...' : exam?.title || 'Phòng giám sát làm bài'}
                </h1>
                {exam?.status && (
                  <Badge variant={formatExamStatus(exam.status).variant} size="sm">
                    {formatExamStatus(exam.status).label}
                  </Badge>
                )}
                {exam?.accessCode && (
                  <button
                    type="button"
                    onClick={() => handleCopyCode(exam.accessCode)}
                    className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-zinc-100 dark:bg-zinc-800 text-[11px] font-mono text-zinc-700 dark:text-zinc-300 border border-zinc-200/60 dark:border-zinc-700/60 hover:bg-zinc-200 dark:hover:bg-zinc-700 transition-colors cursor-pointer"
                    title="Sao chép mã tham gia"
                  >
                    <span className="font-semibold text-indigo-600 dark:text-indigo-400">{exam.accessCode}</span>
                    {copiedCode ? <Check className="w-3 h-3 text-emerald-500" /> : <Copy className="w-3 h-3 text-zinc-400" />}
                  </button>
                )}
              </div>

              {/* Subline */}
              <div className="flex flex-wrap items-center gap-3 text-xs text-zinc-500 dark:text-zinc-400 mt-1">
                {exam?.durationMinutes && (
                  <div className="flex items-center gap-1">
                    <Clock className="w-3.5 h-3.5 text-zinc-400" />
                    <span>{exam.durationMinutes}&apos;</span>
                  </div>
                )}
                {exam?.isProctoringEnabled ? (
                  <span className="inline-flex items-center gap-1 text-[11px] text-emerald-600 dark:text-emerald-400 font-medium">
                    <ShieldCheck className="w-3.5 h-3.5" />
                    <span>Giám sát AI bật</span>
                  </span>
                ) : (
                  <span className="text-[11px] text-zinc-400">Giám sát AI tắt</span>
                )}
                {exam?.maxViolations && (
                  <span className="text-[11px] text-amber-600 dark:text-amber-400">
                    Tối đa {exam.maxViolations} vi phạm
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Right Live Controls */}
          <div className="flex items-center gap-1.5 self-start sm:self-center shrink-0">
            <Link href={`/teacher/exams/${examId}/edit`}>
              <button
                type="button"
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-zinc-200 dark:border-zinc-800 hover:bg-zinc-100 dark:hover:bg-zinc-800 text-xs font-semibold text-zinc-700 dark:text-zinc-300 transition-colors cursor-pointer"
                title="Soạn thảo & Cài đặt thông số"
              >
                <FileEdit className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Chỉnh sửa</span>
              </button>
            </Link>

            {/* Sound alert toggle */}
            <button
              type="button"
              onClick={() => setSoundEnabled((prev) => !prev)}
              className="w-8 h-8 rounded-xl border border-zinc-200 dark:border-zinc-800 hover:bg-zinc-100 dark:hover:bg-zinc-800 flex items-center justify-center transition-colors cursor-pointer"
              title={soundEnabled ? 'Tắt chuông cảnh báo' : 'Bật chuông cảnh báo'}
            >
              {soundEnabled ? (
                <Volume2 className="w-4 h-4 text-emerald-600 dark:text-emerald-400" />
              ) : (
                <VolumeX className="w-4 h-4 text-zinc-400" />
              )}
            </button>

            {/* Manual Refresh */}
            <button
              type="button"
              onClick={() => {
                fetchCandidates();
                fetchExamStats();
              }}
              disabled={loadingCandidates}
              className="w-8 h-8 rounded-xl border border-zinc-200 dark:border-zinc-800 hover:bg-zinc-100 dark:hover:bg-zinc-800 flex items-center justify-center transition-colors cursor-pointer disabled:opacity-60"
              title="Làm mới dữ liệu"
            >
              <RefreshCw className={cn("w-3.5 h-3.5 text-zinc-600 dark:text-zinc-400", loadingCandidates && "animate-spin text-indigo-500")} />
            </button>

            {/* Connection Signal */}
            <div
              className={cn(
                'inline-flex items-center gap-1.5 px-2.5 py-1 rounded-xl text-xs font-semibold border transition-all',
                connectionStatus === 'CONNECTED_PRIMARY'
                  ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200/80 dark:border-emerald-900/60 text-emerald-700 dark:text-emerald-400'
                  : connectionStatus === 'CONNECTED_FALLBACK'
                  ? 'bg-amber-50 dark:bg-amber-950/40 border-amber-200/80 dark:border-amber-900/60 text-amber-700 dark:text-amber-400'
                  : connectionStatus === 'CONNECTING'
                  ? 'bg-sky-50 dark:bg-sky-950/40 border-sky-200/80 dark:border-sky-900/60 text-sky-700 dark:text-sky-400'
                  : 'bg-rose-50 dark:bg-rose-950/40 border-rose-200/80 dark:border-rose-900/60 text-rose-700 dark:text-rose-400'
              )}
              title={
                connectionStatus === 'CONNECTED_PRIMARY'
                  ? 'Kết nối trực tiếp ổn định'
                  : connectionStatus === 'CONNECTED_FALLBACK'
                  ? 'Đang dùng đường truyền dự phòng'
                  : connectionStatus === 'CONNECTING'
                  ? 'Đang kết nối...'
                  : 'Mất kết nối mạng'
              }
            >
              <Wifi className="w-3 h-3" />
              <span className="text-[11px] hidden sm:inline">
                {connectionStatus === 'CONNECTED_PRIMARY'
                  ? 'Online'
                  : connectionStatus === 'CONNECTING'
                  ? 'Kết nối...'
                  : 'Offline'}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Unified Operations Sub-tabs: Apple Segmented Control */}
      <div className="flex items-center p-1 rounded-xl bg-zinc-100 dark:bg-zinc-800/80 border border-zinc-200/60 dark:border-zinc-700/60 w-full sm:w-fit">
        <button
          type="button"
          onClick={() => handleSwitchSubTab('live')}
          className={cn(
            'flex-1 sm:flex-initial flex items-center justify-center gap-2 px-4 py-2 rounded-lg font-semibold text-xs sm:text-sm transition-all cursor-pointer',
            activeSubTab === 'live'
              ? 'bg-white dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100 shadow-xs'
              : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100'
          )}
        >
          <Radio
            className={cn(
              'w-3.5 h-3.5',
              activeSubTab === 'live' ? 'text-emerald-500 animate-pulse' : 'text-zinc-400'
            )}
          />
          <span>Giám sát trực tiếp</span>
          <span
            className={cn(
              'px-1.5 py-0.5 rounded-full text-[10px] font-bold font-mono',
              activeSubTab === 'live'
                ? 'bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-400'
                : 'bg-zinc-200 dark:bg-zinc-700 text-zinc-600 dark:text-zinc-400'
            )}
          >
            {stats.inProgress > 0 ? stats.inProgress : stats.online > 0 ? stats.online : stats.total}
          </span>
        </button>

        <button
          type="button"
          onClick={() => handleSwitchSubTab('attempts')}
          className={cn(
            'flex-1 sm:flex-initial flex items-center justify-center gap-2 px-4 py-2 rounded-lg font-semibold text-xs sm:text-sm transition-all cursor-pointer',
            activeSubTab === 'attempts'
              ? 'bg-white dark:bg-zinc-900 text-zinc-900 dark:text-zinc-100 shadow-xs'
              : 'text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-100'
          )}
        >
          <BarChart3 className="w-3.5 h-3.5" />
          <span>Danh sách bài làm</span>
          <span
            className={cn(
              'px-1.5 py-0.5 rounded-full text-[10px] font-bold font-mono',
              activeSubTab === 'attempts'
                ? 'bg-indigo-100 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-400'
                : 'bg-zinc-200 dark:bg-zinc-700 text-zinc-600 dark:text-zinc-400'
            )}
          >
            {stats.total}
          </span>
        </button>
      </div>

      {/* Sub-tab 1: Live Monitor & Telemetry */}
      {activeSubTab === 'live' && (
        <div className="space-y-6">
          {/* Real-time Ticker / Stream */}
          <LiveViolationStream
            events={violationEvents}
            onInspectCandidate={(attId) => setInspectAttemptId(attId)}
            onClearStream={() => setViolationEvents([])}
          />

          {/* KPI Metric Summary Cards */}
          <ProctoringMetricCards
            stats={stats}
            activeFilter={statusFilter}
            onSelectFilter={(newFilter) => setStatusFilter(newFilter)}
          />

          {/* Filter and View Mode Toolbar */}
          <ProctoringToolbarAndFilters
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
            statusFilter={statusFilter}
            onStatusFilterChange={setStatusFilter}
            sortOption={sortOption}
            onSortOptionChange={setSortOption}
            viewMode={viewMode}
            onViewModeChange={setViewMode}
            onResetPage={() => setCurrentPage(0)}
          />

          {/* Main Candidate Monitoring Grid / Table View */}
          {loadingCandidates && candidates.length === 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
              {[1, 2, 3, 4, 5, 6, 7, 8].map((i) => (
                <div
                  key={i}
                  className="h-48 rounded-2xl bg-zinc-100 dark:bg-zinc-900 animate-pulse border border-zinc-200 dark:border-zinc-800"
                />
              ))}
            </div>
          ) : filteredCandidates.length === 0 ? (
            <div className="text-center py-16 px-4 rounded-2xl border border-dashed border-zinc-200 dark:border-zinc-800 bg-white/50 dark:bg-zinc-950/50">
              <ShieldAlert className="w-10 h-10 text-zinc-400 mx-auto mb-3" />
              <h3 className="text-base font-bold text-zinc-900 dark:text-zinc-100">
                Không có người làm bài nào phù hợp với bộ lọc hiện tại
              </h3>
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  setSearchQuery('');
                  setStatusFilter('ALL');
                  setCurrentPage(0);
                }}
                className="mt-4 rounded-xl"
              >
                Xóa bộ lọc
              </Button>
            </div>
          ) : viewMode === 'grid' ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
              {filteredCandidates.map((candidate) => (
                <CandidateMonitorCard
                  key={candidate.attemptId}
                  candidate={candidate}
                  maxViolations={exam?.maxViolations || 3}
                  onInspect={(id) => setInspectAttemptId(id)}
                  onDisqualify={(cand) => setDisqualifyCandidate(cand)}
                />
              ))}
            </div>
          ) : (
            <CandidateMonitorTable
              candidates={filteredCandidates}
              maxViolations={exam?.maxViolations || 3}
              onInspect={(id) => setInspectAttemptId(id)}
              onDisqualify={(cand) => setDisqualifyCandidate(cand)}
            />
          )}

          {/* Pagination Controls */}
          {totalCandidates > 0 && (
            <div className="flex flex-col sm:flex-row items-center justify-between gap-4 pt-4 border-t border-zinc-200/80 dark:border-zinc-800 text-xs text-zinc-500 dark:text-zinc-400">
              <div className="flex flex-wrap items-center gap-3">
                <div>
                  Đang hiển thị{' '}
                  <span className="font-semibold text-zinc-900 dark:text-zinc-100">
                    {candidates.length > 0 ? currentPage * pageSize + 1 : 0}
                  </span>{' '}
                  -{' '}
                  <span className="font-semibold text-zinc-900 dark:text-zinc-100">
                    {Math.min((currentPage + 1) * pageSize, totalCandidates)}
                  </span>{' '}
                  trong tổng số{' '}
                  <span className="font-bold text-indigo-600 dark:text-indigo-400">
                    {totalCandidates.toLocaleString('vi-VN')}
                  </span>{' '}
                  người làm bài
                </div>

                <div className="flex items-center gap-1.5 pl-3 border-l border-zinc-200 dark:border-zinc-800">
                  <span>Hiển thị:</span>
                  <select
                    value={pageSize}
                    onChange={(e) => {
                      setPageSize(Number(e.target.value));
                      setCurrentPage(0);
                    }}
                    className="px-2 py-1 bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-lg text-xs font-medium text-zinc-800 dark:text-zinc-200 focus:outline-none focus:border-indigo-500 cursor-pointer"
                  >
                    <option value={12}>12 / trang</option>
                    <option value={24}>24 / trang</option>
                    <option value={48}>48 / trang</option>
                    <option value={100}>100 / trang</option>
                  </select>
                </div>
              </div>

              <div className="flex items-center gap-1">
                <button
                  type="button"
                  disabled={currentPage === 0 || loadingCandidates}
                  onClick={() => setCurrentPage(0)}
                  className="p-1.5 rounded-lg bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 hover:bg-zinc-100 dark:hover:bg-zinc-800 disabled:opacity-30 disabled:cursor-not-allowed text-zinc-700 dark:text-zinc-300 transition-colors"
                  title="Trang đầu"
                >
                  <ChevronsLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  disabled={currentPage === 0 || loadingCandidates}
                  onClick={() => setCurrentPage((p) => Math.max(0, p - 1))}
                  className="p-1.5 rounded-lg bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 hover:bg-zinc-100 dark:hover:bg-zinc-800 disabled:opacity-30 disabled:cursor-not-allowed text-zinc-700 dark:text-zinc-300 transition-colors"
                  title="Trang trước"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>

                {/* Page numbers */}
                <div className="flex items-center gap-1 px-1">
                  {Array.from({ length: totalPages }, (_, i) => i)
                    .filter((p) => {
                      if (totalPages <= 7) return true;
                      if (p === 0 || p === totalPages - 1) return true;
                      return Math.abs(p - currentPage) <= 1;
                    })
                    .map((p, idx, arr) => {
                      const showEllipsisBefore = idx > 0 && p - arr[idx - 1] > 1;
                      return (
                        <React.Fragment key={p}>
                          {showEllipsisBefore && (
                            <span className="px-1 text-zinc-400">...</span>
                          )}
                          <button
                            type="button"
                            onClick={() => setCurrentPage(p)}
                            className={`w-7 h-7 rounded-lg text-xs font-semibold transition-all cursor-pointer ${currentPage === p
                                ? 'bg-indigo-600 text-white shadow-sm'
                                : 'bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 text-zinc-600 dark:text-zinc-400 hover:text-zinc-900 dark:hover:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800'
                              }`}
                          >
                            {p + 1}
                          </button>
                        </React.Fragment>
                      );
                    })}
                </div>

                <button
                  type="button"
                  disabled={currentPage >= totalPages - 1 || loadingCandidates}
                  onClick={() => setCurrentPage((p) => Math.min(totalPages - 1, p + 1))}
                  className="p-1.5 rounded-lg bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 hover:bg-zinc-100 dark:hover:bg-zinc-800 disabled:opacity-30 disabled:cursor-not-allowed text-zinc-700 dark:text-zinc-300 transition-colors"
                  title="Trang sau"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  disabled={currentPage >= totalPages - 1 || loadingCandidates}
                  onClick={() => setCurrentPage(totalPages - 1)}
                  className="p-1.5 rounded-lg bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 hover:bg-zinc-100 dark:hover:bg-zinc-800 disabled:opacity-30 disabled:cursor-not-allowed text-zinc-700 dark:text-zinc-300 transition-colors"
                  title="Trang cuối"
                >
                  <ChevronsRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Sub-tab 2: Attempts, Grading & Evaluation */}
      {activeSubTab === 'attempts' && exam && (
        <div className="pt-2">
          <ExamAttemptsTab
            examId={exam.id}
            totalPoints={exam.totalPoints}
          />
        </div>
      )}

      {/* Candidate Telemetry Inspector Modal */}
      <CandidateDetailModal
        isOpen={!!inspectAttemptId}
        attemptId={inspectAttemptId}
        maxViolations={exam?.maxViolations || 3}
        onClose={() => setInspectAttemptId(null)}
        onDisqualifyClick={(attId, name) => {
          const cand = candidates.find((c) => c.attemptId === attId);
          if (cand) {
            setDisqualifyCandidate(cand);
          } else {
            setDisqualifyCandidate({
              attemptId: attId,
              candidateName: name,
            } as AttemptMonitorItem);
          }
        }}
      />

      {/* Disqualify Confirmation Modal */}
      <DisqualifyConfirmModal
        isOpen={!!disqualifyCandidate}
        attemptId={disqualifyCandidate?.attemptId || null}
        candidateName={disqualifyCandidate?.candidateName}
        isLoading={isDisqualifying}
        onClose={() => setDisqualifyCandidate(null)}
        onConfirm={handleConfirmDisqualify}
      />
    </div>
  );
}
