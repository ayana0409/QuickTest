'use client';

import Link from 'next/link';
import {
  ArrowRight,
  BookOpen,
  ChevronRight,
  Clock,
  Compass,
  GraduationCap,
  Play,
  RefreshCw,
  Search,
  Sparkles,
  User,
  X,
} from 'lucide-react';
import { Button } from '@/components/common/Button';
import { BentoCard } from '@/components/dashboard/DashboardPrimitives';
import { RevealSection } from '@/components/student/RevealSection';
import { formatScoreValue, type ExamStatusFilter } from '@/hooks/useStudentDashboard';
import type { StudentDashboardResponse, StudentExamCardDto } from '@/types/exam';
import { cn } from '@/lib/utils';

interface StudentExamListSectionProps {
  dashboardData: StudentDashboardResponse;
  activeTab: 'MY_EXAMS' | 'EXPLORE';
  onTabChange: (tab: 'MY_EXAMS' | 'EXPLORE') => void;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  statusFilter: ExamStatusFilter;
  onStatusFilterChange: (filter: ExamStatusFilter) => void;
  currentList: StudentExamCardDto[];
  isRefreshing: boolean;
  onRefresh: () => void;
  startingExamCode: string | null;
  onStartExam: (card: StudentExamCardDto) => void;
}

/**
 * Renders the Student Dashboard exam list section including tabs, search/status filters,
 * explore suggestion prompt, and exam cards grid.
 */
export function StudentExamListSection({
  dashboardData,
  activeTab,
  onTabChange,
  searchQuery,
  onSearchChange,
  statusFilter,
  onStatusFilterChange,
  currentList,
  isRefreshing,
  onRefresh,
  startingExamCode,
  onStartExam,
}: StudentExamListSectionProps) {
  return (
    <RevealSection delayMs={180} className="space-y-4">
      <div id="student-exam-list" className="scroll-mt-6 flex flex-col gap-1 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h2 className="text-lg font-bold tracking-tight text-zinc-900 sm:text-xl dark:text-zinc-50">
            Danh sách bộ câu hỏi
          </h2>
          <p className="text-xs text-zinc-500 sm:text-sm dark:text-zinc-400">
            Kiểm tra số lượt làm bài còn lại, tình trạng mở và kết quả từng bộ
          </p>
        </div>
      </div>

      {/* Filter Toolbar */}
      <BentoCard innerClassName="flex flex-col items-stretch justify-between gap-3 p-3 sm:p-4 md:flex-row md:items-center">
        <div className="flex w-full items-center rounded-xl border border-zinc-200/70 bg-zinc-100 p-1 md:w-auto dark:border-zinc-700/60 dark:bg-zinc-800/80">
          <button
            type="button"
            onClick={() => onTabChange('MY_EXAMS')}
            className={cn(
              'flex flex-1 items-center justify-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-all duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] md:flex-initial',
              activeTab === 'MY_EXAMS'
                ? 'bg-white text-indigo-600 shadow-sm dark:bg-zinc-900 dark:text-indigo-400'
                : 'text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-200'
            )}
          >
            <span>Đã tham gia</span>
            <span className="rounded-full bg-indigo-500/10 px-1.5 py-0.5 font-mono text-[10px] font-bold text-indigo-600 dark:text-indigo-400">
              {dashboardData.myExams?.length ?? 0}
            </span>
          </button>

          <button
            type="button"
            onClick={() => onTabChange('EXPLORE')}
            className={cn(
              'flex flex-1 items-center justify-center gap-1.5 rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-all duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] md:flex-initial',
              activeTab === 'EXPLORE'
                ? 'bg-white text-indigo-600 shadow-sm dark:bg-zinc-900 dark:text-indigo-400'
                : 'text-zinc-600 hover:text-zinc-900 dark:text-zinc-400 dark:hover:text-zinc-200'
            )}
          >
            <Compass className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Khám phá</span>
            <span className="rounded-full bg-zinc-200/80 px-1.5 py-0.5 font-mono text-[10px] font-bold text-zinc-600 dark:bg-zinc-700 dark:text-zinc-300">
              {dashboardData.exploreExams?.length ?? 0}
            </span>
          </button>
        </div>

        <div className="flex flex-1 items-center gap-2 md:max-w-md">
          <div className="relative min-w-0 flex-1">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-400"
              aria-hidden="true"
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Tìm tên bộ câu hỏi, mã tham gia hoặc người tạo..."
              aria-label="Tìm bộ câu hỏi"
              className="w-full rounded-xl border border-zinc-200 bg-zinc-50 py-1.5 pl-8 pr-7 text-xs text-zinc-900 placeholder:text-zinc-400 focus:outline-none focus:ring-2 focus:ring-indigo-500 dark:border-zinc-700/80 dark:bg-zinc-800/60 dark:text-zinc-100"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => onSearchChange('')}
                aria-label="Xóa từ khóa tìm kiếm"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-zinc-400 hover:text-zinc-600"
              >
                <X className="h-3 w-3" />
              </button>
            )}
          </div>

          <select
            value={statusFilter}
            onChange={(e) => onStatusFilterChange(e.target.value as ExamStatusFilter)}
            aria-label="Lọc theo trạng thái bộ câu hỏi"
            className="shrink-0 cursor-pointer rounded-xl border border-zinc-200 bg-zinc-50 px-2.5 py-1.5 text-xs font-medium text-zinc-800 focus:outline-none focus:ring-2 focus:ring-indigo-500 dark:border-zinc-700/80 dark:bg-zinc-800/60 dark:text-zinc-200"
          >
            <option value="ALL">Tất cả</option>
            <option value="OPEN">Đang mở</option>
            <option value="CLOSED">Đã đóng</option>
            <option value="ACTIVE_SESSION">Làm dở</option>
          </select>
        </div>
      </BentoCard>

      {/* Explore Prompt */}
      {activeTab === 'EXPLORE' && (
        <div className="flex items-center justify-between gap-3 rounded-2xl border border-indigo-200/70 bg-indigo-50/70 p-3 text-xs text-indigo-900 dark:border-indigo-900/50 dark:bg-indigo-950/30 dark:text-indigo-200">
          <div className="flex min-w-0 items-center gap-2">
            <Sparkles className="h-4 w-4 shrink-0 text-amber-500" aria-hidden="true" />
            <span className="truncate">Bộ câu hỏi mở gợi ý ngẫu nhiên để bạn luyện tập thêm.</span>
          </div>
          <button
            type="button"
            onClick={onRefresh}
            disabled={isRefreshing}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-indigo-200 bg-white px-3 py-1 text-xs font-semibold text-indigo-600 transition-all duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] hover:bg-indigo-50 active:scale-[0.98] disabled:opacity-60 dark:border-indigo-800 dark:bg-zinc-900 dark:text-indigo-400"
          >
            <RefreshCw
              className={cn('h-3 w-3', isRefreshing && 'animate-spin motion-reduce:animate-none')}
              aria-hidden="true"
            />
            <span>Đổi gợi ý</span>
          </button>
        </div>
      )}

      {/* Cards Grid or Empty State */}
      {currentList.length === 0 ? (
        <BentoCard innerClassName="px-6 py-14 text-center space-y-2.5">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600 dark:bg-indigo-950/40 dark:text-indigo-400">
            {activeTab === 'MY_EXAMS' ? (
              <GraduationCap className="h-6 w-6" aria-hidden="true" />
            ) : (
              <Compass className="h-6 w-6" aria-hidden="true" />
            )}
          </div>
          <h3 className="text-sm font-bold text-zinc-900 sm:text-base dark:text-zinc-100">
            {activeTab === 'MY_EXAMS'
              ? 'Chưa tìm thấy bộ câu hỏi bạn đã tham gia'
              : 'Chưa có bộ câu hỏi mở phù hợp'}
          </h3>
          <p className="mx-auto max-w-md text-xs leading-relaxed text-zinc-500 dark:text-zinc-400">
            {activeTab === 'MY_EXAMS'
              ? 'Hãy nhập mã tham gia ở phía trên hoặc chuyển sang mục Khám phá để luyện tập.'
              : 'Bạn hãy thử đổi từ khóa tìm kiếm hoặc bấm Đổi gợi ý để xem nội dung khác nhé.'}
          </p>
        </BentoCard>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {currentList.map((card) => {
            const isStartingThis = startingExamCode === card.accessCode;

            return (
              <BentoCard
                key={card.examId}
                className={cn(
                  'transition-transform duration-500 ease-[cubic-bezier(0.32,0.72,0,1)] hover:-translate-y-0.5',
                  card.hasActiveSession && 'border-amber-300/80 dark:border-amber-500/40'
                )}
                innerClassName="group flex h-full flex-col justify-between space-y-4 p-4 sm:p-5"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center rounded-lg border border-zinc-200/70 bg-zinc-100 px-2 py-0.5 font-mono text-xs font-bold text-zinc-700 dark:border-zinc-700/70 dark:bg-zinc-800 dark:text-zinc-300">
                      #{card.accessCode}
                    </span>

                    {card.hasActiveSession ? (
                      <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-500/30 bg-amber-500/15 px-2.5 py-0.5 text-xs font-semibold text-amber-700 dark:text-amber-300">
                        <span className="h-1.5 w-1.5 animate-ping rounded-full bg-amber-500 motion-reduce:animate-none" />
                        Đang làm dở
                      </span>
                    ) : card.isOpen ? (
                      <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/20 bg-emerald-500/10 px-2.5 py-0.5 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                        <span className="h-1.5 w-1.5 rounded-full bg-emerald-500" />
                        Đang mở
                      </span>
                    ) : card.examTimeStatus === 'UPCOMING' ? (
                      <span className="inline-flex items-center rounded-full border border-sky-500/20 bg-sky-500/10 px-2.5 py-0.5 text-xs font-semibold text-sky-700 dark:text-sky-400">
                        Sắp mở
                      </span>
                    ) : (
                      <span className="inline-flex items-center rounded-full border border-zinc-200 bg-zinc-100 px-2.5 py-0.5 text-xs font-semibold text-zinc-500 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-400">
                        Đã đóng
                      </span>
                    )}
                  </div>

                  <div className="min-w-0">
                    <h3 className="line-clamp-2 text-sm font-bold leading-snug text-zinc-900 transition-colors duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] group-hover:text-indigo-600 sm:text-base dark:text-zinc-100 dark:group-hover:text-indigo-400">
                      {card.title}
                    </h3>
                    {card.teacherName && (
                      <p className="mt-1 flex items-center gap-1.5 truncate text-xs text-zinc-500 dark:text-zinc-400">
                        <User className="h-3.5 w-3.5 shrink-0 text-zinc-400" aria-hidden="true" />
                        <span className="truncate">Giáo viên: {card.teacherName}</span>
                      </p>
                    )}
                  </div>

                  <div className="grid grid-cols-2 gap-2 border-t border-zinc-100 pt-2.5 text-xs text-zinc-600 dark:border-zinc-800 dark:text-zinc-400">
                    <div className="flex items-center gap-1.5">
                      <Clock className="h-3.5 w-3.5 shrink-0 text-indigo-500" aria-hidden="true" />
                      <span>{card.durationMinutes} phút</span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <BookOpen className="h-3.5 w-3.5 shrink-0 text-indigo-500" aria-hidden="true" />
                      <span>{card.questionCount} câu</span>
                    </div>
                  </div>

                  <div className="space-y-1.5 rounded-xl border border-zinc-200/70 bg-zinc-50 p-2.5 dark:border-zinc-800 dark:bg-zinc-800/50">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-medium text-zinc-500 dark:text-zinc-400">Lượt làm bài:</span>
                      <div className="flex items-center gap-2">
                        <span className="font-mono font-bold text-zinc-800 dark:text-zinc-200">
                          {card.attemptsUsed}/{card.maxAttempts}
                        </span>
                        {card.highestScore != null && (
                          <span className="rounded bg-purple-500/10 px-1.5 py-0.5 text-[11px] font-semibold text-purple-700 dark:text-purple-300">
                            Cao nhất: {formatScoreValue(card.highestScore)}đ
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-zinc-200 dark:bg-zinc-700">
                      <div
                        className={cn(
                          'h-full transition-all duration-500 ease-[cubic-bezier(0.32,0.72,0,1)]',
                          card.remainingAttempts > 0
                            ? 'bg-indigo-600 dark:bg-indigo-500'
                            : 'bg-zinc-400 dark:bg-zinc-500'
                        )}
                        style={{
                          width: `${Math.min(100, (card.attemptsUsed / Math.max(1, card.maxAttempts)) * 100)}%`,
                        }}
                      />
                    </div>
                  </div>
                </div>

                <div className="border-t border-zinc-100 pt-2.5 dark:border-zinc-800">
                  {card.hasActiveSession ? (
                    <button
                      type="button"
                      onClick={() => onStartExam(card)}
                      className="group/btn inline-flex h-10 w-full items-center justify-between rounded-full bg-amber-600 pl-4 pr-1.5 text-xs font-semibold text-white shadow-sm transition-all duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] hover:bg-amber-700 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500"
                    >
                      <span className="inline-flex items-center gap-1.5">
                        <Play className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
                        Tiếp tục làm bài
                      </span>
                      <span className="flex h-7 w-7 items-center justify-center rounded-full bg-white/15 transition-transform duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] group-hover/btn:translate-x-0.5 group-hover/btn:scale-105">
                        <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </span>
                    </button>
                  ) : card.isOpen && card.remainingAttempts > 0 ? (
                    <button
                      type="button"
                      disabled={isStartingThis}
                      onClick={() => onStartExam(card)}
                      className="group/btn inline-flex h-10 w-full items-center justify-between rounded-full bg-indigo-600 pl-4 pr-1.5 text-xs font-semibold text-white shadow-sm transition-all duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] hover:bg-indigo-700 active:scale-[0.98] disabled:opacity-60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
                    >
                      <span>
                        {isStartingThis
                          ? 'Đang mở bài làm...'
                          : card.attemptsUsed > 0
                            ? 'Làm tiếp lượt mới'
                            : 'Bắt đầu làm bài'}
                      </span>
                      <span className="flex h-7 w-7 items-center justify-center rounded-full bg-white/15 transition-transform duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] group-hover/btn:translate-x-0.5 group-hover/btn:scale-105">
                        <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                      </span>
                    </button>
                  ) : card.latestAttemptId ? (
                    <Link href={`/student/history/${card.latestAttemptId}`} className="block w-full">
                      <Button
                        variant="secondary"
                        className="h-10 w-full rounded-full text-xs font-semibold"
                        size="sm"
                        rightIcon={<ChevronRight className="h-3.5 w-3.5" />}
                      >
                        Xem kết quả
                      </Button>
                    </Link>
                  ) : (
                    <Button
                      disabled
                      variant="secondary"
                      className="h-10 w-full rounded-full text-xs font-semibold opacity-60"
                      size="sm"
                    >
                      {!card.isOpen ? 'Đã đóng' : 'Hết lượt làm bài'}
                    </Button>
                  )}
                </div>
              </BentoCard>
            );
          })}
        </div>
      )}
    </RevealSection>
  );
}
