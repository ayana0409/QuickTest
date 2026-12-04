'use client';

import Link from 'next/link';
import {
  AlertTriangle,
  ArrowRight,
  ArrowUpRight,
  Award,
  BookOpen,
  CheckCircle2,
  ChevronRight,
  Clock,
  Compass,
  Flame,
  ShieldCheck,
  Sparkles,
  Trophy,
} from 'lucide-react';
import {
  ActivityTrendChartCard,
  BentoCard,
  BreakdownDonutChartCard,
  type BreakdownSlice,
  type DashboardDailyActivityPoint,
  formatDashboardNumber,
  formatRelativeTime,
  KpiCard,
} from '@/components/dashboard/DashboardPrimitives';
import { RevealSection } from '@/components/student/RevealSection';
import { formatScoreValue, type StudentBreakdownMode } from '@/hooks/useStudentDashboard';
import { formatViolationType } from '@/lib/formatters/statusFormatter';
import type { StudentDashboardResponse } from '@/types/exam';
import { cn } from '@/lib/utils';

interface StudentKpiAndAnalyticsProps {
  dashboardData: StudentDashboardResponse;
  hasMounted: boolean;
  totalAttempts: number;
  submittedAttempts: number;
  awaitingGrading: number;
  disqualifiedAttempts: number;
  totalViolations: number;
  attemptsWithViolations: number;
  recentViolations: NonNullable<StudentDashboardResponse['recentViolations']>;
  averageScoreBadge: { text: string; tone: 'neutral' | 'positive' | 'info' };
  activitySeries: DashboardDailyActivityPoint[];
  breakdownMode: StudentBreakdownMode;
  onBreakdownModeChange: (mode: StudentBreakdownMode) => void;
  breakdownData: {
    total: number;
    centerLabel: string;
    insight: string;
    emptyMessage: string;
    slices: BreakdownSlice[];
  };
  onExploreClick: () => void;
}

/**
 * Renders Student Dashboard KPI cards, 7-day activity & breakdown charts,
 * recent proctoring notices, and learning progress summary.
 */
export function StudentKpiAndAnalytics({
  dashboardData,
  hasMounted,
  totalAttempts,
  submittedAttempts,
  awaitingGrading,
  disqualifiedAttempts,
  totalViolations,
  attemptsWithViolations,
  recentViolations,
  averageScoreBadge,
  activitySeries,
  breakdownMode,
  onBreakdownModeChange,
  breakdownData,
  onExploreClick,
}: StudentKpiAndAnalyticsProps) {
  return (
    <>
      {/* Level 1 Headline KPIs (2x2 mobile, 4 cols desktop) */}
      <RevealSection delayMs={0}>
        <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
          <KpiCard
            title="Bộ câu hỏi đã làm"
            value={formatDashboardNumber(dashboardData.totalExamsAttempted)}
            unit="bộ"
            icon={BookOpen}
            iconWrapClass="bg-indigo-50 text-indigo-600 dark:bg-indigo-950/60 dark:text-indigo-400"
            badgeText={
              dashboardData.openExamsCount > 0
                ? `${formatDashboardNumber(dashboardData.openExamsCount)} bộ đang mở`
                : 'Chưa có bộ đang mở'
            }
            badgeTone={dashboardData.openExamsCount > 0 ? 'info' : 'neutral'}
            footerLeft={`${formatDashboardNumber(totalAttempts)} lượt làm bài`}
            footerRight={`${formatDashboardNumber(submittedAttempts)} đã nộp`}
          />

          <KpiCard
            title="Lưu ý gián đoạn"
            value={formatDashboardNumber(totalViolations)}
            unit="lưu ý"
            icon={totalViolations > 0 ? AlertTriangle : ShieldCheck}
            iconWrapClass={
              totalViolations > 0
                ? disqualifiedAttempts > 0
                  ? 'bg-rose-50 text-rose-600 dark:bg-rose-950/60 dark:text-rose-400'
                  : 'bg-amber-50 text-amber-600 dark:bg-amber-950/60 dark:text-amber-400'
                : 'bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400'
            }
            badgeText={
              totalViolations === 0
                ? 'Tuân thủ tốt quy chế'
                : disqualifiedAttempts > 0
                  ? `${formatDashboardNumber(disqualifiedAttempts)} bài bị đình chỉ`
                  : `${formatDashboardNumber(attemptsWithViolations)} lượt làm bài có lưu ý`
            }
            badgeTone={
              totalViolations === 0
                ? 'positive'
                : disqualifiedAttempts > 0
                  ? 'danger'
                  : 'warning'
            }
            footerLeft={`${formatDashboardNumber(disqualifiedAttempts)} bị đình chỉ`}
            footerRight={`${formatDashboardNumber(dashboardData.activeSessionsCount)} đang làm dở`}
          />

          <KpiCard
            title="Điểm trung bình"
            value={formatScoreValue(dashboardData.averageScore)}
            unit={dashboardData.averageScore != null ? 'điểm' : ''}
            icon={Award}
            iconWrapClass="bg-purple-50 text-purple-600 dark:bg-purple-950/60 dark:text-purple-400"
            badgeText={averageScoreBadge.text}
            badgeTone={averageScoreBadge.tone}
            footerLeft="Tính trên bài đã có điểm"
            footerRight={`${formatDashboardNumber(submittedAttempts)} bài hoàn tất`}
          />

          <KpiCard
            title="Điểm cao nhất"
            value={formatScoreValue(dashboardData.bestScore)}
            unit={dashboardData.bestScore != null ? 'điểm' : ''}
            icon={Trophy}
            iconWrapClass="bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400"
            badgeText={dashboardData.bestScore != null ? 'Thành tích nổi bật' : 'Chưa có kỷ lục'}
            badgeTone={dashboardData.bestScore != null ? 'positive' : 'neutral'}
            footerLeft="Kỷ lục cá nhân cao nhất"
            footerRight={dashboardData.bestScore != null ? 'Đã ghi nhận' : 'Sẵn sàng thi'}
          />
        </div>
      </RevealSection>

      {/* Level 2 Recharts Analytics Bento (8:4 on desktop, 1 col on mobile) */}
      <RevealSection delayMs={90}>
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          <ActivityTrendChartCard
            title="Nhịp độ làm bài 7 ngày qua"
            series={activitySeries}
            hasMounted={hasMounted}
            gradientPrefix="student"
            footerNote="Số lượt làm bài, hoàn tất và lưu ý gián đoạn trong 7 ngày gần nhất"
          />

          <BreakdownDonutChartCard
            title="Phân bổ kết quả & trạng thái"
            insight={breakdownData.insight}
            tabs={[
              { id: 'attempts', label: 'Lượt làm bài' },
              { id: 'exams', label: 'Bộ câu hỏi' },
              { id: 'violations', label: 'Lưu ý' },
            ]}
            activeTab={breakdownMode}
            onTabChange={onBreakdownModeChange}
            slices={breakdownData.slices}
            total={breakdownData.total}
            centerLabel={breakdownData.centerLabel}
            emptyMessage={breakdownData.emptyMessage}
            hasMounted={hasMounted}
          />
        </div>
      </RevealSection>

      {/* Level 2.5 Proctoring Notices & Learning Progress Bento (7:5) */}
      <RevealSection delayMs={140}>
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          <BentoCard className="lg:col-span-7" innerClassName="flex flex-col justify-between p-5 sm:p-6">
            <div>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <h2 className="text-base font-semibold tracking-tight text-zinc-900 sm:text-lg dark:text-zinc-50">
                    Lưu ý gián đoạn gần đây
                  </h2>
                  <p className="mt-0.5 text-xs text-zinc-500 sm:text-sm dark:text-zinc-400">
                    Theo dõi các nhắc nhở trong những lượt làm bài vừa qua để giữ tập trung tốt hơn.
                  </p>
                </div>

                {totalViolations > 0 && (
                  <span className="inline-flex shrink-0 items-center rounded-full bg-rose-50 px-2.5 py-0.5 text-[11px] font-semibold text-rose-700 ring-1 ring-rose-500/20 dark:bg-rose-950/60 dark:text-rose-300 dark:ring-rose-400/20">
                    {formatDashboardNumber(totalViolations)} tổng lưu ý
                  </span>
                )}
              </div>

              {recentViolations.length === 0 ? (
                <div className="mt-4 flex flex-col items-center justify-center rounded-2xl border border-dashed border-emerald-200 bg-emerald-50/40 px-5 py-8 text-center dark:border-emerald-900/50 dark:bg-emerald-950/20">
                  <ShieldCheck className="mb-2.5 h-9 w-9 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                  <h3 className="text-sm font-semibold text-zinc-900 dark:text-zinc-50">
                    Tuyệt vời! Không ghi nhận gián đoạn nào
                  </h3>
                  <p className="mt-1 max-w-sm text-xs leading-relaxed text-zinc-500 dark:text-zinc-400">
                    Các bài làm gần đây của bạn đều diễn ra thuận lợi, tập trung tốt. Hãy tiếp tục phát huy nhé.
                  </p>
                </div>
              ) : (
                <ul className="mt-4 divide-y divide-zinc-100 dark:divide-zinc-800/80">
                  {recentViolations.slice(0, 5).map((item) => {
                    const violationInfo = formatViolationType(item.violationType);
                    const ViolationIcon = violationInfo.icon;

                    return (
                      <li
                        key={item.id}
                        className="flex flex-col justify-between gap-2.5 py-3 first:pt-1 last:pb-1 sm:flex-row sm:items-center"
                      >
                        <div className="flex min-w-0 items-start gap-3">
                          <div
                            className={cn(
                              'flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border',
                              violationInfo.color
                            )}
                            aria-hidden="true"
                          >
                            <ViolationIcon className="h-4 w-4" />
                          </div>

                          <div className="min-w-0 space-y-0.5">
                            <p className="truncate text-xs font-semibold text-zinc-900 sm:text-sm dark:text-zinc-50">
                              {item.examTitle || 'Bộ câu hỏi trực tuyến'}
                            </p>
                            <p className="truncate text-[11px] text-zinc-500 dark:text-zinc-400">
                              {item.description?.trim() || 'Phát sinh trong quá trình làm bài trực tuyến'}
                            </p>
                          </div>
                        </div>

                        <div className="flex shrink-0 items-center justify-between gap-2 pl-12 sm:justify-end sm:pl-0">
                          <div className="flex flex-col items-start sm:items-end">
                            <span
                              className={cn(
                                'inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-medium',
                                violationInfo.color
                              )}
                            >
                              {violationInfo.label}
                            </span>
                            <span className="mt-0.5 text-[11px] tabular-nums text-zinc-400 dark:text-zinc-500">
                              {formatRelativeTime(item.timestamp)}
                            </span>
                          </div>

                          {item.attemptId && (
                            <Link
                              href={`/student/history/${item.attemptId}`}
                              aria-label={`Xem chi tiết bài làm ${item.examTitle}`}
                              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full border border-zinc-200 bg-white text-zinc-500 transition-all duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] hover:border-indigo-200 hover:bg-indigo-50 hover:text-indigo-600 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-400 dark:hover:border-indigo-800 dark:hover:bg-indigo-950/60 dark:hover:text-indigo-300"
                            >
                              <ArrowUpRight className="h-3.5 w-3.5" aria-hidden="true" />
                            </Link>
                          )}
                        </div>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>

            <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-zinc-100 pt-3 text-xs text-zinc-500 dark:border-zinc-800 dark:text-zinc-400">
              <span>
                Có{' '}
                <strong className="font-semibold text-zinc-800 dark:text-zinc-200">
                  {formatDashboardNumber(attemptsWithViolations)}
                </strong>{' '}
                lượt ghi nhận lưu ý trên tổng{' '}
                <strong className="font-semibold text-zinc-800 dark:text-zinc-200">
                  {formatDashboardNumber(totalAttempts)}
                </strong>{' '}
                lượt làm bài
              </span>
              <Link
                href="/student/history"
                className="font-semibold text-indigo-600 hover:underline dark:text-indigo-400"
              >
                Xem chi tiết từng lượt →
              </Link>
            </div>
          </BentoCard>

          <BentoCard className="lg:col-span-5" innerClassName="flex flex-col justify-between p-5 sm:p-6">
            <div className="space-y-4">
              <div>
                <h2 className="text-base font-semibold tracking-tight text-zinc-900 sm:text-lg dark:text-zinc-50">
                  Tóm tắt tiến độ học tập
                </h2>
                <p className="mt-0.5 text-xs text-zinc-500 dark:text-zinc-400">
                  Ảnh nhanh tình hình bộ câu hỏi mở và các bài cần theo dõi.
                </p>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div className="rounded-2xl border border-zinc-200/70 bg-zinc-50/80 p-3 dark:border-zinc-800 dark:bg-zinc-800/40">
                  <span className="flex items-center gap-1.5 text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" aria-hidden="true" />
                    Đang mở thi
                  </span>
                  <p className="mt-1 text-lg font-bold tabular-nums text-zinc-900 dark:text-zinc-50">
                    {formatDashboardNumber(dashboardData.openExamsCount)}
                  </p>
                </div>

                <div className="rounded-2xl border border-zinc-200/70 bg-zinc-50/80 p-3 dark:border-zinc-800 dark:bg-zinc-800/40">
                  <span className="flex items-center gap-1.5 text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
                    <Clock className="h-3.5 w-3.5 text-indigo-500" aria-hidden="true" />
                    Bài hoàn tất
                  </span>
                  <p className="mt-1 text-lg font-bold tabular-nums text-zinc-900 dark:text-zinc-50">
                    {formatDashboardNumber(submittedAttempts)}
                  </p>
                </div>

                <div className="rounded-2xl border border-zinc-200/70 bg-zinc-50/80 p-3 dark:border-zinc-800 dark:bg-zinc-800/40">
                  <span className="flex items-center gap-1.5 text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
                    <Flame className="h-3.5 w-3.5 text-amber-500" aria-hidden="true" />
                    Đang làm dở
                  </span>
                  <p className="mt-1 text-lg font-bold tabular-nums text-zinc-900 dark:text-zinc-50">
                    {formatDashboardNumber(dashboardData.activeSessionsCount)}
                  </p>
                </div>

                <div className="rounded-2xl border border-zinc-200/70 bg-zinc-50/80 p-3 dark:border-zinc-800 dark:bg-zinc-800/40">
                  <span className="flex items-center gap-1.5 text-[11px] font-medium text-zinc-500 dark:text-zinc-400">
                    <Sparkles className="h-3.5 w-3.5 text-purple-500" aria-hidden="true" />
                    Chờ chấm điểm
                  </span>
                  <p className="mt-1 text-lg font-bold tabular-nums text-zinc-900 dark:text-zinc-50">
                    {formatDashboardNumber(awaitingGrading)}
                  </p>
                </div>
              </div>
            </div>

            <div className="mt-4 flex flex-col gap-2 border-t border-zinc-100 pt-4 sm:flex-row sm:items-center dark:border-zinc-800">
              <Link
                href="/student/history"
                className="group inline-flex flex-1 items-center justify-between rounded-full border border-zinc-200 bg-zinc-50 py-1.5 pl-4 pr-1.5 text-xs font-semibold text-zinc-700 transition-all duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] hover:bg-zinc-100 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 dark:border-zinc-700 dark:bg-zinc-800/80 dark:text-zinc-200 dark:hover:bg-zinc-800"
              >
                <span>Xem lịch sử thi</span>
                <span className="flex h-7 w-7 items-center justify-center rounded-full bg-white shadow-2xs transition-transform duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] group-hover:translate-x-0.5 dark:bg-zinc-900">
                  <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                </span>
              </Link>

              <button
                type="button"
                onClick={onExploreClick}
                className="group inline-flex flex-1 items-center justify-between rounded-full border border-indigo-200 bg-indigo-50/70 py-1.5 pl-4 pr-1.5 text-xs font-semibold text-indigo-700 transition-all duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] hover:bg-indigo-100/80 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 dark:border-indigo-800/60 dark:bg-indigo-950/50 dark:text-indigo-300 dark:hover:bg-indigo-900/60"
              >
                <span className="inline-flex items-center gap-1.5">
                  <Compass className="h-3.5 w-3.5" aria-hidden="true" />
                  Luyện đề mới
                </span>
                <span className="flex h-7 w-7 items-center justify-center rounded-full bg-white/80 transition-transform duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] group-hover:translate-x-0.5 dark:bg-indigo-900/60">
                  <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                </span>
              </button>
            </div>
          </BentoCard>
        </div>
      </RevealSection>
    </>
  );
}
