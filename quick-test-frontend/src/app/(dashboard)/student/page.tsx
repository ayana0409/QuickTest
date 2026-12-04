'use client';

import {
  ArrowRight,
  Clock,
  Flame,
  GraduationCap,
  KeyRound,
  Play,
  RefreshCw,
} from 'lucide-react';
import {
  BentoCard,
  DashboardErrorBanner,
  DashboardSkeleton,
} from '@/components/dashboard/DashboardPrimitives';
import { StudentKpiAndAnalytics } from '@/components/student/StudentKpiAndAnalytics';
import { StudentExamListSection } from '@/components/student/StudentExamListSection';
import { formatRemainingDuration, useStudentDashboard } from '@/hooks/useStudentDashboard';
import { cn } from '@/lib/utils';

export default function StudentDashboardPage() {
  const {
    router,
    isInitialized,
    hasMounted,
    dashboardData,
    isLoading,
    isRefreshing,
    errorMessage,
    lastUpdatedAt,
    accessCode,
    setAccessCode,
    isSubmittingCode,
    startingExamCode,
    breakdownMode,
    setBreakdownMode,
    activeTab,
    setActiveTab,
    searchQuery,
    setSearchQuery,
    statusFilter,
    setStatusFilter,
    handleRefresh,
    handleJoinByCode,
    handleStartExam,
    activeSpotlightExam,
    totalAttempts,
    submittedAttempts,
    awaitingGrading,
    disqualifiedAttempts,
    totalViolations,
    attemptsWithViolations,
    recentViolations,
    activitySeries,
    breakdownData,
    currentList,
    studentName,
    heroSubtitle,
    averageScoreBadge,
  } = useStudentDashboard();

  if (!isInitialized) {
    return (
      <div className="flex min-h-[60dvh] items-center justify-center">
        <div className="flex flex-col items-center gap-3 text-zinc-500 dark:text-zinc-400">
          <GraduationCap className="h-8 w-8 animate-pulse text-indigo-600 motion-reduce:animate-none" />
          <p className="text-sm font-medium">Đang chuẩn bị góc học tập của bạn...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto w-full min-w-0 max-w-7xl space-y-6 overflow-x-clip pb-12">
      {/* Header Welcome & Quick Access Code (Double-Bezel Soft Structuralism) */}
      <BentoCard innerClassName="p-4 sm:p-6">
        <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="min-w-0 max-w-xl space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-indigo-50 px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-indigo-700 ring-1 ring-indigo-500/15 dark:bg-indigo-950/60 dark:text-indigo-300 dark:ring-indigo-400/20">
                <GraduationCap className="h-3.5 w-3.5" aria-hidden="true" />
                Cổng thi QuickTest
              </span>
              {lastUpdatedAt && (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-zinc-100 px-2.5 py-1 text-[11px] font-medium text-zinc-600 dark:bg-zinc-800 dark:text-zinc-300">
                  <Clock className="h-3 w-3 text-zinc-400" aria-hidden="true" />
                  Cập nhật {lastUpdatedAt.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })}
                </span>
              )}
            </div>

            <h1 className="text-2xl font-bold tracking-tight text-zinc-900 sm:text-3xl dark:text-zinc-50">
              Xin chào, {studentName}
            </h1>
            <p className="text-sm leading-relaxed text-zinc-500 dark:text-zinc-400">
              {heroSubtitle}
            </p>
          </div>

          <div className="flex w-full flex-col gap-2.5 lg:w-[27rem] lg:shrink-0">
            <form
              onSubmit={handleJoinByCode}
              className="flex items-center gap-2 rounded-2xl border border-zinc-200/80 bg-zinc-50/90 p-1.5 dark:border-zinc-700/80 dark:bg-zinc-800/60"
            >
              <div className="relative min-w-0 flex-1">
                <KeyRound
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-indigo-500"
                  aria-hidden="true"
                />
                <input
                  type="text"
                  value={accessCode}
                  onChange={(e) => setAccessCode(e.target.value)}
                  placeholder="Nhập mã tham gia (VD: JAVA26)..."
                  aria-label="Mã tham gia"
                  className="w-full rounded-xl border border-zinc-200 bg-white py-2 pl-9 pr-3 text-xs font-bold uppercase tracking-wider text-zinc-900 placeholder:font-medium placeholder:normal-case placeholder:tracking-normal placeholder:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-indigo-500 sm:text-sm dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-100"
                />
              </div>

              <button
                type="submit"
                disabled={isSubmittingCode}
                className="group inline-flex shrink-0 items-center gap-2 rounded-full bg-indigo-600 py-1.5 pl-4 pr-1.5 text-xs font-semibold text-white shadow-sm transition-all duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] hover:bg-indigo-700 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-offset-2"
              >
                <span>{isSubmittingCode ? 'Đang vào...' : 'Vào làm bài'}</span>
                <span className="flex h-7 w-7 items-center justify-center rounded-full bg-white/15 transition-transform duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] group-hover:translate-x-0.5 group-hover:scale-105">
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </span>
              </button>
            </form>

            <div className="flex items-center justify-between gap-2 px-1">
              <span className="text-[11px] text-zinc-400 dark:text-zinc-500">
                Nhập mã từ giáo viên để mở đề ngay
              </span>
              <button
                type="button"
                disabled={isRefreshing || isLoading}
                onClick={() => void handleRefresh()}
                className="inline-flex items-center gap-1.5 rounded-full border border-zinc-200 bg-white px-3 py-1 text-[11px] font-semibold text-zinc-700 transition-all duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] hover:bg-zinc-50 active:scale-[0.98] disabled:cursor-not-allowed disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
              >
                <RefreshCw
                  className={cn('h-3 w-3', isRefreshing && 'animate-spin motion-reduce:animate-none')}
                  aria-hidden="true"
                />
                <span>{isRefreshing ? 'Đang làm mới...' : 'Làm mới số liệu'}</span>
              </button>
            </div>
          </div>
        </div>
      </BentoCard>

      {/* Active In-Progress Spotlight Banner */}
      {activeSpotlightExam && (
        <BentoCard
          className="border-amber-300/70 bg-amber-500/10 dark:border-amber-500/30 dark:bg-amber-500/10"
          innerClassName="flex flex-col justify-between gap-3 bg-amber-50/75 p-4 sm:flex-row sm:items-center sm:p-5 dark:bg-amber-950/35"
        >
          <div className="flex min-w-0 items-start gap-3 sm:items-center">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-500 text-white shadow-sm">
              <Flame className="h-5 w-5 animate-pulse motion-reduce:animate-none" aria-hidden="true" />
            </div>
            <div className="min-w-0 space-y-0.5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-full bg-amber-500/20 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-amber-800 dark:text-amber-300">
                  Đang làm dở
                </span>
                <span className="rounded-md bg-white/80 px-2 py-0.5 font-mono text-[11px] font-bold text-zinc-700 dark:bg-zinc-800 dark:text-zinc-200">
                  #{activeSpotlightExam.accessCode}
                </span>
                {formatRemainingDuration(activeSpotlightExam.activeAttemptRemainingSeconds) && (
                  <span className="text-xs font-medium text-amber-800 dark:text-amber-300">
                    {formatRemainingDuration(activeSpotlightExam.activeAttemptRemainingSeconds)}
                  </span>
                )}
              </div>
              <h2 className="truncate text-sm font-bold text-zinc-900 sm:text-base dark:text-zinc-50">
                {activeSpotlightExam.title}
              </h2>
            </div>
          </div>

          <button
            type="button"
            onClick={() => router.push(`/exam/${activeSpotlightExam.activeAttemptId}`)}
            className="group inline-flex shrink-0 items-center justify-center gap-2 self-start rounded-full bg-amber-600 py-1.5 pl-4 pr-1.5 text-xs font-semibold text-white shadow-sm transition-all duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] hover:bg-amber-700 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 sm:self-auto"
          >
            <Play className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
            <span>Tiếp tục làm bài</span>
            <span className="flex h-7 w-7 items-center justify-center rounded-full bg-white/15 transition-transform duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] group-hover:translate-x-0.5 group-hover:scale-105">
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </span>
          </button>
        </BentoCard>
      )}

      {/* Non-blocking Inline Error State */}
      {errorMessage && (
        <DashboardErrorBanner
          message={errorMessage}
          isRetrying={isRefreshing}
          onRetry={() => void handleRefresh()}
        />
      )}

      {/* Initial Loading Skeleton or Empty Fallback */}
      {isLoading && !dashboardData ? (
        <DashboardSkeleton />
      ) : !dashboardData ? (
        <BentoCard innerClassName="flex flex-col items-center justify-center px-6 py-16 text-center">
          <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-zinc-100 text-zinc-500 dark:bg-zinc-800 dark:text-zinc-300">
            <GraduationCap className="h-7 w-7" aria-hidden="true" />
          </div>
          <h2 className="text-lg font-semibold text-zinc-900 dark:text-zinc-50">
            Chưa thể hiển thị bảng tổng hợp
          </h2>
          <p className="mt-1.5 max-w-md text-sm text-zinc-500 dark:text-zinc-400">
            Hệ thống tạm thời chưa tải được kết quả của bạn. Hãy bấm nút bên dưới để thử lại nhé.
          </p>
          <button
            type="button"
            onClick={() => void handleRefresh()}
            className="mt-5 inline-flex items-center gap-2 rounded-full bg-indigo-600 px-5 py-2.5 text-sm font-medium text-white shadow-sm transition-all duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] hover:bg-indigo-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
          >
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
            Tải lại dữ liệu
          </button>
        </BentoCard>
      ) : (
        <>
          <StudentKpiAndAnalytics
            dashboardData={dashboardData}
            hasMounted={hasMounted}
            totalAttempts={totalAttempts}
            submittedAttempts={submittedAttempts}
            awaitingGrading={awaitingGrading}
            disqualifiedAttempts={disqualifiedAttempts}
            totalViolations={totalViolations}
            attemptsWithViolations={attemptsWithViolations}
            recentViolations={recentViolations}
            averageScoreBadge={averageScoreBadge}
            activitySeries={activitySeries}
            breakdownMode={breakdownMode}
            onBreakdownModeChange={setBreakdownMode}
            breakdownData={breakdownData}
            onExploreClick={() => {
              setActiveTab('EXPLORE');
              document.getElementById('student-exam-list')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
            }}
          />

          <StudentExamListSection
            dashboardData={dashboardData}
            activeTab={activeTab}
            onTabChange={setActiveTab}
            searchQuery={searchQuery}
            onSearchChange={setSearchQuery}
            statusFilter={statusFilter}
            onStatusFilterChange={setStatusFilter}
            currentList={currentList}
            isRefreshing={isRefreshing}
            onRefresh={() => void handleRefresh()}
            startingExamCode={startingExamCode}
            onStartExam={(card) => void handleStartExam(card)}
          />
        </>
      )}
    </div>
  );
}
