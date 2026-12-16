import React, { useMemo, useState } from 'react';
import { motion } from 'motion/react';
import { ArrowLeft, Bookmark, RotateCcw, Search, Trophy } from 'lucide-react';
import {
  DIFFICULTY_LABELS,
  DashboardMetrics,
  DifficultyLevel,
  Question,
  QuestionNote,
  ReviewLog,
  SRSState,
} from '../types/study';
import {
  SUBJECT_DOMAINS,
  TOTAL_BANK_QUESTIONS,
  getBankQuestionByIndex,
  matchesDomainFilter,
  searchBankQuestions,
} from '../data/questionBank';

interface StatisticsViewProps {
  metrics: DashboardMetrics;
  srsStates: Record<string, SRSState>;
  reviewLogs: ReviewLog[];
  flaggedIds: string[];
  notes: Record<string, QuestionNote>;
  totalXP: number;
  explorerPosition: number;
  onDrillMissed: () => void;
  onDrillFlagged: () => void;
  onPracticeSingle: (q: Question) => void;
  onBack: () => void;
  onHapticTap: () => void;
}

export const StatisticsView: React.FC<StatisticsViewProps> = ({
  metrics,
  srsStates,
  reviewLogs,
  flaggedIds,
  notes,
  totalXP,
  explorerPosition,
  onDrillMissed,
  onDrillFlagged,
  onPracticeSingle,
  onBack,
  onHapticTap,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [diffFilter, setDiffFilter] = useState<DifficultyLevel | 'all'>('all');
  const [hoveredDay, setHoveredDay] = useState<{ label: string; count: number } | null>(null);
  const [hoveredForecast, setHoveredForecast] = useState<{ label: string; count: number } | null>(null);

  const heatmapDays = useMemo(() => {
    const countsByDay: Record<string, number> = {};
    for (const log of reviewLogs) {
      const d = new Date(log.reviewedAt);
      const key = `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
      countsByDay[key] = (countsByDay[key] || 0) + 1;
    }

    const days: Array<{ key: string; label: string; count: number }> = [];
    const today = new Date();
    for (let i = 83; i >= 0; i--) {
      const d = new Date(today);
      d.setDate(today.getDate() - i);
      const key = `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
      days.push({
        key,
        label: d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
        count: countsByDay[key] || 0,
      });
    }
    return days;
  }, [reviewLogs]);

  const forecastDays = useMemo(() => {
    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);
    const baseMs = startOfToday.getTime();
    const dayMs = 86_400_000;

    const buckets = Array.from({ length: 14 }, (_, idx) => {
      const d = new Date(baseMs + idx * dayMs);
      return {
        label: idx === 0 ? 'Today' : d.toLocaleDateString('en-US', { weekday: 'short' }),
        count: 0,
      };
    });

    for (const st of Object.values(srsStates)) {
      if (st.dueAt <= baseMs + dayMs) {
        buckets[0].count += 1;
      } else {
        const dayOffset = Math.floor((st.dueAt - baseMs) / dayMs);
        if (dayOffset >= 0 && dayOffset < 14) {
          buckets[dayOffset].count += 1;
        }
      }
    }
    return buckets;
  }, [srsStates]);

  const maxForecast = Math.max(1, ...forecastDays.map((b) => b.count));

  const maturity = useMemo(() => {
    const list = Object.values(srsStates);
    return {
      learning: list.filter((s) => s.state === 'learning' || s.state === 'relearning').length,
      young: list.filter((s) => s.state === 'review' && s.interval < 21).length,
      mature: list.filter((s) => s.state === 'review' && s.interval >= 21).length,
    };
  }, [srsStates]);

  const subjectCards = useMemo(() => {
    return SUBJECT_DOMAINS.map((dom) => {
      let total = 0;
      let correct = 0;
      for (const [label, st] of Object.entries(metrics.domainAccuracy)) {
        if (matchesDomainFilter(label, dom.id)) {
          total += st.total;
          correct += st.correct;
        }
      }
      return {
        id: dom.id,
        label: dom.label,
        total,
        correct,
        pct: total > 0 ? Math.round((correct / total) * 100) : 0,
      };
    });
  }, [metrics.domainAccuracy]);

  const totalSpeedCount =
    metrics.speedDistribution.blitz +
    metrics.speedDistribution.steady +
    metrics.speedDistribution.clutch;

  const flaggedQuestions = useMemo(() => {
    return flaggedIds
      .slice(0, 8)
      .map((id) => {
        const idx = parseInt(id.replace('bank-', ''), 10);
        return Number.isNaN(idx) ? null : getBankQuestionByIndex(idx);
      })
      .filter((q): q is Question => q !== null);
  }, [flaggedIds]);

  const bankSearchResults = useMemo(() => {
    if (!searchQuery.trim() && diffFilter === 'all') return [];
    return searchBankQuestions(searchQuery, diffFilter, 0, 8).items;
  }, [diffFilter, searchQuery]);

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
      className="space-y-7 pb-8"
    >
      <div className="relative flex flex-wrap items-center justify-between gap-4 pb-4">
        <div>
          <button
            onClick={() => {
              onHapticTap();
              onBack();
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-2xl border-2 border-indigo-950/15 dark:border-white/15 bg-white dark:bg-[#1E2242] text-xs font-bold text-[#1E1B4B] dark:text-white hover:border-amber-400 mb-2 transition-colors cursor-pointer cartoon-btn-3d"
          >
            <ArrowLeft className="w-3.5 h-3.5" /> Dashboard
          </button>
          <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#1E1B4B] dark:text-white">
            QuizUp Brain Lab
          </h1>
          <p className="mt-1 text-xs font-bold text-indigo-900/65 dark:text-indigo-200/75 tabular-nums">
            {reviewLogs.length.toLocaleString('en-US')} played · {metrics.streakDays}d streak · {Object.keys(notes).length} notes · #{explorerPosition.toLocaleString('en-US')} standing
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {metrics.missedCount > 0 && (
            <button
              onClick={() => {
                onHapticTap();
                onDrillMissed();
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold rounded-2xl bg-rose-500 text-white border-2 border-rose-600 cartoon-btn-3d cursor-pointer tabular-nums"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Retry Missed ({metrics.missedCount})
            </button>
          )}
          {metrics.flaggedCount > 0 && (
            <button
              onClick={() => {
                onHapticTap();
                onDrillFlagged();
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold rounded-2xl border-2 border-purple-300 dark:border-purple-500/45 bg-purple-50 dark:bg-purple-950/35 text-purple-700 dark:text-purple-200 cartoon-btn-3d cursor-pointer tabular-nums"
            >
              <Bookmark className="w-3.5 h-3.5" />
              Drill Saved ({metrics.flaggedCount})
            </button>
          )}
        </div>

        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 h-1 rounded-full bg-gradient-to-r from-amber-300 via-sky-300 to-emerald-300 dark:from-amber-500/40 dark:via-sky-500/40 dark:to-emerald-500/40"
        />
      </div>

      {/* Summary Row */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-5 border-3 border-purple-300 dark:border-purple-500/40 rounded-3xl bg-purple-50 dark:bg-purple-950/30 atelier-surface space-y-1.5">
          <div className="inline-flex items-center gap-1 text-xs font-bold uppercase tracking-wider text-purple-700 dark:text-purple-300">
            <Trophy className="w-3.5 h-3.5" /> Explorer Score
          </div>
          <div className="font-mono text-2xl sm:text-3xl font-bold gold-foil-text tabular-nums">
            {totalXP.toLocaleString('en-US')} XP
          </div>
          <div className="text-xs font-bold text-indigo-900/65 dark:text-indigo-200/75 tabular-nums">
            Pos #{explorerPosition.toLocaleString('en-US')}
          </div>
        </div>

        <div className="p-5 border-3 border-amber-300 dark:border-amber-500/40 rounded-3xl bg-amber-50 dark:bg-amber-950/30 atelier-surface space-y-1.5">
          <div className="text-xs font-bold uppercase tracking-wider text-amber-700 dark:text-amber-300">
            Accuracy
          </div>
          <div className="font-mono text-2xl sm:text-3xl font-bold text-[#1E1B4B] dark:text-white tabular-nums">
            {metrics.retentionRate}%
          </div>
          <div className="text-xs font-bold text-indigo-900/65 dark:text-indigo-200/75 tabular-nums">
            {reviewLogs.filter((l) => l.correct).length.toLocaleString('en-US')} right answers
          </div>
        </div>

        <div className="p-5 border-3 border-emerald-300 dark:border-emerald-500/40 rounded-3xl bg-emerald-50 dark:bg-emerald-950/30 atelier-surface space-y-1.5">
          <div className="text-xs font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-300">
            Mastered Cards
          </div>
          <div className="font-mono text-2xl sm:text-3xl font-bold text-[#1E1B4B] dark:text-white tabular-nums">
            {maturity.mature}
          </div>
          <div className="text-xs font-bold text-indigo-900/65 dark:text-indigo-200/75 tabular-nums">
            {maturity.young} growing · {maturity.learning} new
          </div>
        </div>

        <div className="p-5 border-3 border-sky-300 dark:border-sky-500/40 rounded-3xl bg-sky-50 dark:bg-sky-950/30 atelier-surface space-y-1.5">
          <div className="text-xs font-bold uppercase tracking-wider text-sky-700 dark:text-sky-300">
            Average Speed
          </div>
          <div className="font-mono text-2xl sm:text-3xl font-bold text-[#1E1B4B] dark:text-white tabular-nums">
            {metrics.averageResponseSec}s
          </div>
          <div className="text-xs font-bold text-indigo-900/65 dark:text-indigo-200/75 tabular-nums">
            {metrics.fastestCorrectMs !== null
              ? `Best ${(metrics.fastestCorrectMs / 1000).toFixed(2)}s · ${metrics.dueTodayCount} due`
              : `${metrics.dueTodayCount} due today`}
          </div>
        </div>
      </div>

      {/* Speed & All 8 Topic Mastery */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="p-6 border-3 border-sky-300 dark:border-sky-500/40 rounded-[2rem] bg-white/95 dark:bg-[#1B1F3B] atelier-surface space-y-4">
          <div className="flex items-baseline justify-between pb-2 border-b-2 border-sky-100 dark:border-white/10">
            <h2 className="font-display text-xl font-bold text-[#1E1B4B] dark:text-white">
              Answer Speed
            </h2>
            <span className="text-xs font-bold text-sky-600 dark:text-sky-300">Reaction Time</span>
          </div>
          <div className="space-y-3.5 pt-1">
            {[
              { label: 'Super Fast Blitz (< 1.5s)', count: metrics.speedDistribution.blitz, bar: 'from-amber-400 to-orange-400' },
              { label: 'Steady (1.5s – 3.0s)', count: metrics.speedDistribution.steady, bar: 'from-sky-400 to-indigo-400' },
              { label: 'Careful (3.0s+)', count: metrics.speedDistribution.clutch, bar: 'from-emerald-400 to-teal-400' },
            ].map((bucket) => {
              const pct = totalSpeedCount > 0 ? Math.round((bucket.count / totalSpeedCount) * 100) : 0;
              return (
                <div key={bucket.label} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs font-bold">
                    <span className="text-[#1E1B4B] dark:text-white">{bucket.label}</span>
                    <span className="font-mono text-indigo-900/70 dark:text-indigo-200/80 tabular-nums">
                      {bucket.count} ({pct}%)
                    </span>
                  </div>
                  <div className="h-2.5 w-full rounded-full bg-sky-100 dark:bg-[#13152A] overflow-hidden">
                    <div
                      className={`h-full rounded-full bg-gradient-to-r ${bucket.bar} transition-all duration-500`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        <section className="p-6 border-3 border-emerald-300 dark:border-emerald-500/40 rounded-[2rem] bg-white/95 dark:bg-[#1B1F3B] atelier-surface space-y-4">
          <div className="flex items-baseline justify-between pb-2 border-b-2 border-emerald-100 dark:border-white/10">
            <h2 className="font-display text-xl font-bold text-[#1E1B4B] dark:text-white">
              All 8 Topics Scoreboard
            </h2>
            <span className="text-xs font-bold text-emerald-600 dark:text-emerald-300">By Subject</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            {subjectCards.map((sc) => (
              <div key={sc.id} className="space-y-1.5">
                <div className="flex items-center justify-between text-xs font-bold">
                  <span className="text-[#1E1B4B] dark:text-white truncate">{sc.label}</span>
                  <span className="font-mono text-indigo-900/70 dark:text-indigo-200/80 tabular-nums">
                    {sc.total > 0 ? `${sc.pct}% (${sc.correct}/${sc.total})` : '—'}
                  </span>
                </div>
                <div className="h-2 w-full rounded-full bg-emerald-100 dark:bg-[#13152A] overflow-hidden">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-emerald-400 to-sky-400 transition-all duration-500"
                    style={{ width: `${sc.pct}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* 84-Day Colorful Sticker Heatmap */}
      <section className="p-6 border-3 border-amber-300 dark:border-amber-500/40 rounded-[2rem] bg-white/95 dark:bg-[#1B1F3B] atelier-surface space-y-4">
        <div className="flex items-center justify-between pb-2 border-b-2 border-amber-100 dark:border-white/10">
          <h2 className="font-display text-xl font-bold text-[#1E1B4B] dark:text-white">
            84-Day Activity Stickers
          </h2>
          <span className="font-mono text-xs font-bold text-amber-600 dark:text-amber-300 tabular-nums">
            {hoveredDay ? `${hoveredDay.label}: ${hoveredDay.count} Qs` : 'Less → More'}
          </span>
        </div>

        <div className="grid grid-cols-12 sm:grid-cols-14 md:grid-cols-21 gap-1.5">
          {heatmapDays.map((day) => {
            let shade = 'bg-amber-50 dark:bg-[#13152A]';
            if (day.count >= 20) shade = 'bg-amber-400';
            else if (day.count >= 10) shade = 'bg-emerald-400';
            else if (day.count >= 4) shade = 'bg-sky-400';
            else if (day.count >= 1) shade = 'bg-sky-200 dark:bg-sky-800';

            return (
              <div
                key={day.key}
                title={`${day.label}: ${day.count} reviews`}
                onMouseEnter={() => setHoveredDay({ label: day.label, count: day.count })}
                onMouseLeave={() => setHoveredDay(null)}
                className={`aspect-square rounded-md ${shade} border border-amber-200/50 dark:border-white/10 hover:scale-110 transition-transform`}
              />
            );
          })}
        </div>
      </section>

      {/* 14-Day Forecast & Difficulty Mastery */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="p-6 border-3 border-purple-300 dark:border-purple-500/40 rounded-[2rem] bg-white/95 dark:bg-[#1B1F3B] atelier-surface space-y-5">
          <div className="flex items-baseline justify-between pb-2 border-b-2 border-purple-100 dark:border-white/10">
            <h2 className="font-display text-xl font-bold text-[#1E1B4B] dark:text-white">
              14-Day Review Calendar
            </h2>
            <span className="font-mono text-xs font-bold text-purple-600 dark:text-purple-300 tabular-nums">
              {hoveredForecast
                ? `${hoveredForecast.label}: ${hoveredForecast.count} due`
                : 'Upcoming reviews'}
            </span>
          </div>

          <div className="h-44 flex items-end gap-1.5 pt-4">
            {forecastDays.map((b, idx) => {
              const heightPct = Math.max(4, Math.round((b.count / maxForecast) * 100));
              const isToday = idx === 0;
              return (
                <div
                  key={idx}
                  onMouseEnter={() => setHoveredForecast({ label: b.label, count: b.count })}
                  onMouseLeave={() => setHoveredForecast(null)}
                  className="group flex-1 flex flex-col items-center gap-2 h-full justify-end cursor-default"
                >
                  <span className="text-[10px] font-mono font-bold text-indigo-900/65 dark:text-indigo-200/75 tabular-nums">
                    {b.count > 0 ? b.count : ''}
                  </span>
                  <div
                    className={`w-full rounded-t-lg transition-all duration-300 ${
                      isToday && b.count > 0
                        ? 'bg-gradient-to-t from-amber-400 to-orange-400'
                        : 'bg-gradient-to-t from-sky-400 to-indigo-400'
                    }`}
                    style={{ height: `${b.count === 0 ? 4 : heightPct}%`, opacity: b.count === 0 ? 0.22 : 1 }}
                  />
                  <span className="text-[10px] font-bold text-indigo-900/60 dark:text-indigo-200/70 truncate max-w-full">
                    {idx % 2 === 0 ? b.label : ''}
                  </span>
                </div>
              );
            })}
          </div>
        </section>

        <section className="p-6 border-3 border-orange-300 dark:border-orange-500/40 rounded-[2rem] bg-white/95 dark:bg-[#1B1F3B] atelier-surface space-y-5">
          <div className="flex items-baseline justify-between pb-2 border-b-2 border-orange-100 dark:border-white/10">
            <h2 className="font-display text-xl font-bold text-[#1E1B4B] dark:text-white">
              Accuracy by Difficulty
            </h2>
            <span className="text-xs font-bold text-orange-600 dark:text-orange-300">
              Easy → Hard
            </span>
          </div>

          <div className="space-y-4 pt-2">
            {([1, 2, 3] as DifficultyLevel[]).map((diff) => {
              const stat = metrics.accuracyByDifficulty[diff];
              const pct = stat.total > 0 ? Math.round((stat.correct / stat.total) * 100) : 0;
              const barColor =
                diff === 1
                  ? 'from-emerald-400 to-teal-400'
                  : diff === 2
                  ? 'from-sky-400 to-indigo-400'
                  : 'from-amber-400 to-rose-400';
              return (
                <div key={diff} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs font-bold">
                    <span className="text-[#1E1B4B] dark:text-white">{DIFFICULTY_LABELS[diff]}</span>
                    <span className="font-mono text-indigo-900/70 dark:text-indigo-200/80 tabular-nums">
                      {stat.total > 0 ? `${pct}% (${stat.correct}/${stat.total})` : '—'}
                    </span>
                  </div>
                  <div className="h-2.5 w-full rounded-full bg-orange-100 dark:bg-[#13152A] overflow-hidden">
                    <div
                      className={`h-full rounded-full bg-gradient-to-r ${barColor} transition-all duration-500`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      </div>

      {/* Question Lookup & Favorites across 12.5 Billion+ Bank */}
      <section className="p-6 border-3 border-sky-300 dark:border-sky-500/40 rounded-[2rem] bg-white/95 dark:bg-[#1B1F3B] atelier-surface space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-2 border-b-2 border-sky-100 dark:border-white/10">
          <h2 className="font-display text-xl font-bold text-[#1E1B4B] dark:text-white">
            12.5B+ Question Finder & Favorites
          </h2>
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-sky-500" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search keyword or #ID..."
                className="pl-8 pr-3 py-1.5 text-xs font-bold rounded-2xl border-2 border-sky-200 dark:border-white/15 bg-sky-50/40 dark:bg-[#13152A] focus:outline-none focus:border-amber-400"
              />
            </div>
            <select
              value={diffFilter}
              onChange={(e) =>
                setDiffFilter(
                  e.target.value === 'all' ? 'all' : (Number(e.target.value) as DifficultyLevel)
                )
              }
              className="px-2.5 py-1.5 text-xs font-bold rounded-2xl border-2 border-sky-200 dark:border-white/15 bg-sky-50/40 dark:bg-[#13152A] focus:outline-none focus:border-amber-400"
            >
              <option value="all">All Levels</option>
              <option value="1">Easy</option>
              <option value="2">Medium</option>
              <option value="3">Hard</option>
            </select>
          </div>
        </div>

        {bankSearchResults.length > 0 ? (
          <div className="divide-y-2 divide-sky-100 dark:divide-white/10 border-2 border-sky-200 dark:border-white/15 rounded-2xl overflow-hidden">
            {bankSearchResults.map((q) => (
              <div
                key={q.id}
                className="p-3.5 flex items-center justify-between gap-3 hover:bg-sky-50/50 dark:hover:bg-white/5 transition-colors"
              >
                <div className="min-w-0 space-y-0.5">
                  <div className="text-[11px] font-bold text-sky-600 dark:text-sky-300 tabular-nums">
                    #{q.index?.toLocaleString('en-US')} · {DIFFICULTY_LABELS[q.difficulty]} · {q.domainLabel}
                  </div>
                  <p className="text-xs font-bold text-[#1E1B4B] dark:text-white truncate">
                    {q.prompt}
                  </p>
                </div>
                <button
                  onClick={() => {
                    onHapticTap();
                    onPracticeSingle(q);
                  }}
                  className="px-3.5 py-1.5 text-xs font-bold rounded-xl bg-amber-400 text-[#1E1B4B] border-2 border-amber-500 shrink-0 cursor-pointer"
                >
                  Play
                </button>
              </div>
            ))}
          </div>
        ) : flaggedQuestions.length > 0 ? (
          <div className="divide-y-2 divide-sky-100 dark:divide-white/10 border-2 border-sky-200 dark:border-white/15 rounded-2xl overflow-hidden">
            {flaggedQuestions.map((q) => (
              <div
                key={q.id}
                className="p-3.5 flex items-center justify-between gap-3 hover:bg-sky-50/50 dark:hover:bg-white/5 transition-colors"
              >
                <div className="min-w-0 space-y-0.5">
                  <div className="text-[11px] font-bold text-rose-500 dark:text-rose-300 tabular-nums">
                    Saved · #{q.index?.toLocaleString('en-US')} · {DIFFICULTY_LABELS[q.difficulty]}
                  </div>
                  <p className="text-xs font-bold text-[#1E1B4B] dark:text-white truncate">
                    {q.prompt}
                  </p>
                </div>
                <button
                  onClick={() => {
                    onHapticTap();
                    onPracticeSingle(q);
                  }}
                  className="px-3.5 py-1.5 text-xs font-bold rounded-xl border-2 border-sky-300 dark:border-sky-500/45 bg-sky-50 dark:bg-sky-950/35 text-[#1E1B4B] dark:text-white shrink-0 cursor-pointer"
                >
                  Review
                </button>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-xs font-semibold text-indigo-900/65 dark:text-indigo-200/75">
            Search any word or question #ID across {TOTAL_BANK_QUESTIONS.toLocaleString('en-US')}+ non-repeating offline questions, or bookmark questions during a quiz!
          </p>
        )}
      </section>
    </motion.div>
  );
};
