import React, { useMemo } from 'react';
import { motion } from 'motion/react';
import {
  ArrowRight,
  Award,
  Bookmark,
  BookOpen,
  ChevronRight,
  Flame,
  Play,
  RotateCcw,
  Shield,
  Sparkles,
  Trophy,
} from 'lucide-react';
import { DashboardMetrics, ScholarProfile } from '../types/study';
import {
  RANK_TIERS,
  RoadmapLevelInfo,
  TOTAL_ROADMAP_LEVELS,
  getLevelInfo,
  getTierForLevel,
} from '../data/roadmapLevels';
import { SUBJECT_DOMAINS } from '../data/questionBank';
import { getAvatarImage } from '../assets/cartoonAssets';
import { RingProgress } from './RingProgress';

interface DashboardViewProps {
  profile: ScholarProfile;
  metrics: DashboardMetrics;
  currentLevel: number;
  levelProgressPct: number;
  levelInfo: RoadmapLevelInfo;
  totalXP: number;
  xpInLevel: number;
  xpPerLevel: number;
  explorerPosition: number;
  explorerTierStanding: string;
  earnedAwardsCount: number;
  totalAwardsCount: number;
  claimableMissionsCount: number;
  timedMode: boolean;
  dailyCompleted: boolean;
  selectedTopics: string[];
  onOpenTopicPicker: () => void;
  onStartQuiz: () => void;
  onQuickPlayCurrentLevel: () => void;
  onLaunchDailyChallenge: () => void;
  onOpenRoadmapAtTier: (startLevel: number) => void;
  onOpenProfile: () => void;
  onStartDueReview: () => void;
  onDrillMissed: () => void;
  onDrillFlagged: () => void;
  onHapticTap: () => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  profile,
  metrics,
  currentLevel,
  levelProgressPct,
  levelInfo,
  totalXP,
  xpInLevel,
  xpPerLevel,
  explorerPosition,
  explorerTierStanding,
  earnedAwardsCount,
  totalAwardsCount,
  claimableMissionsCount,
  timedMode,
  dailyCompleted,
  selectedTopics,
  onOpenTopicPicker,
  onStartQuiz,
  onQuickPlayCurrentLevel,
  onLaunchDailyChallenge,
  onOpenRoadmapAtTier,
  onOpenProfile,
  onStartDueReview,
  onDrillMissed,
  onDrillFlagged,
  onHapticTap,
}) => {
  const nextMilestoneLevel = useMemo(() => {
    const nextTen = Math.ceil(currentLevel / 10) * 10;
    return Math.min(TOTAL_ROADMAP_LEVELS, nextTen === currentLevel ? currentLevel + 10 : nextTen);
  }, [currentLevel]);

  const nextMilestoneInfo = useMemo(
    () => getLevelInfo(nextMilestoneLevel),
    [nextMilestoneLevel]
  );

  const { tier: currentTier, tierIndex: currentTierIdx } = useMemo(
    () => getTierForLevel(currentLevel),
    [currentLevel]
  );

  const avatarSrc = getAvatarImage(profile.avatarId);

  const topicSummary = useMemo(() => {
    if (selectedTopics.length === 0 || selectedTopics.length >= SUBJECT_DOMAINS.length) {
      return 'All 8 Topics';
    }
    if (selectedTopics.length === 1) {
      return SUBJECT_DOMAINS.find((d) => d.id === selectedTopics[0])?.label || selectedTopics[0];
    }
    return `${selectedTopics.length} Topics`;
  }, [selectedTopics]);

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
      className="h-[calc(100dvh-4.75rem)] sm:h-[calc(100dvh-5.75rem)] overflow-hidden flex flex-col justify-between gap-2.5 sm:gap-3"
    >
      {/* Joyful QuizUp Storybook Hero Stage */}
      <section className="relative flex-1 min-h-0 rounded-[2rem] border-3 border-amber-300/90 dark:border-amber-400/40 bg-gradient-to-b from-[#FFFDF7] via-[#FFF9ED] to-[#EFF9FF] dark:from-[#1B1F3B] dark:via-[#181B36] dark:to-[#151830] bg-atelier-dots atelier-surface flex flex-col items-center justify-center text-center px-4 py-3 sm:px-8 sm:py-4 overflow-hidden">
        {/* Soft Decorative Pastel Sky Clouds & Sparkles (SVG) */}
        <svg
          viewBox="0 0 1000 600"
          preserveAspectRatio="xMidYMid slice"
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 w-full h-full opacity-60 dark:opacity-25"
        >
          <circle cx="110" cy="110" r="90" fill="#FDE68A" fillOpacity="0.32" />
          <circle cx="890" cy="120" r="100" fill="#BAE6FD" fillOpacity="0.35" />
          <circle cx="150" cy="510" r="115" fill="#A7F3D0" fillOpacity="0.28" />
          <circle cx="850" cy="500" r="110" fill="#FBCFE8" fillOpacity="0.28" />
          <circle cx="500" cy="80" r="180" fill={currentTier.accentHex} fillOpacity="0.06" />
        </svg>

        {/* Central Gamified Composition */}
        <div className="relative z-10 w-full max-w-2xl mx-auto flex flex-col items-center">
          {/* Top Explorer Crest & Live Gamification Ribbon */}
          <div className="mb-1.5 sm:mb-2 flex flex-wrap items-center justify-center gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={() => {
                onHapticTap();
                onOpenProfile();
              }}
              className="group inline-flex items-center gap-2 pl-1.5 pr-3 py-1 rounded-2xl border-2 border-amber-300 dark:border-amber-400/50 bg-white/95 dark:bg-[#23274D] hover:border-sky-400 transition-all cursor-pointer text-xs shadow-xs tabular-nums"
            >
              <img
                src={avatarSrc}
                alt={profile.name}
                referrerPolicy="no-referrer"
                className="w-7 h-7 rounded-xl object-cover border border-amber-200 shrink-0"
              />
              <span className="font-bold text-[#1E1B4B] dark:text-white">
                {profile.name}
              </span>
              <span className="font-mono font-bold gold-foil-text">
                {totalXP.toLocaleString('en-US')} XP
              </span>
              <span className="hidden sm:inline font-bold text-indigo-900/65 dark:text-indigo-200/80">
                · {explorerTierStanding}
              </span>
              <ChevronRight className="w-3.5 h-3.5 text-amber-500 transition-transform group-hover:translate-x-0.5" />
            </button>

            <button
              type="button"
              onClick={() => {
                onHapticTap();
                onOpenProfile();
              }}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-2xl border-2 border-purple-300 dark:border-purple-500/45 bg-purple-50/90 dark:bg-purple-950/40 text-purple-800 dark:text-purple-200 hover:border-amber-400 transition-colors text-[11px] font-bold cursor-pointer tabular-nums"
              title="View Explorer Position, Missions & Awards"
            >
              <Trophy className="w-3.5 h-3.5 text-amber-500" />
              <span>#{explorerPosition.toLocaleString('en-US')}</span>
              <span aria-hidden="true" className="opacity-50">·</span>
              <Award className="w-3.5 h-3.5 text-purple-500 dark:text-purple-300" />
              <span>{earnedAwardsCount}/{totalAwardsCount}</span>
              {claimableMissionsCount > 0 && (
                <span className="ml-0.5 px-1.5 py-0.5 rounded-lg bg-emerald-500 text-white text-[10px] font-extrabold leading-none">
                  +{claimableMissionsCount} Claim!
                </span>
              )}
            </button>
          </div>

          {/* Friendly Cartoon Headline */}
          <h1 className="font-display text-2xl sm:text-[32px] leading-tight font-bold tracking-tight text-[#1E1B4B] dark:text-white text-balance">
            QuizUp Brain Adventure
          </h1>

          {/* Single Centered Colorful Progress Dial */}
          <div className="mt-1 sm:mt-1.5">
            <RingProgress
              value={levelProgressPct}
              subBadge={`Lv ${currentLevel.toLocaleString('en-US')} / 1.2B`}
              label={levelInfo.label}
              realmLabel={levelInfo.realmName}
              centerText={`${levelProgressPct}%`}
              detailText={`${xpInLevel} / ${xpPerLevel} XP · Next: ${nextMilestoneInfo.label}`}
              accentHex={currentTier.accentHex}
              strokeWidth={13}
              frameless
            />
          </div>

          {/* Primary Action Buttons */}
          <div className="mt-2 sm:mt-2.5 w-full max-w-[360px] flex flex-col items-center gap-2">
            <div className="w-full flex items-stretch gap-2">
              <motion.button
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.97 }}
                onClick={() => {
                  onHapticTap();
                  onStartQuiz();
                }}
                className="group flex-1 relative overflow-hidden inline-flex items-center justify-between px-5 py-3 sm:py-3.5 text-sm sm:text-base font-display font-bold rounded-2xl bg-gradient-to-r from-amber-400 via-orange-400 to-amber-400 text-[#1E1B4B] border-2 border-amber-500 cartoon-btn-3d cursor-pointer whitespace-nowrap"
              >
                <span className="relative inline-flex items-center gap-2">
                  <Play className="w-4 h-4 fill-current" />
                  <span>Adventure Map</span>
                </span>
                <span className="relative inline-flex items-center gap-1 text-xs font-sans font-extrabold opacity-85">
                  <span>Lv {currentLevel.toLocaleString('en-US')}</span>
                  <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5" />
                </span>
              </motion.button>

              <motion.button
                whileHover={{ scale: 1.03 }}
                whileTap={{ scale: 0.96 }}
                onClick={() => {
                  onHapticTap();
                  onQuickPlayCurrentLevel();
                }}
                title={`Jump straight into Level ${currentLevel} (${timedMode ? '5s Race' : 'Relaxed'})`}
                className="px-3.5 py-3 sm:py-3.5 rounded-2xl bg-gradient-to-b from-emerald-400 to-emerald-500 text-white border-2 border-emerald-600 cartoon-btn-3d cursor-pointer inline-flex items-center gap-1.5 text-xs sm:text-sm font-display font-bold whitespace-nowrap"
              >
                <Sparkles className="w-4 h-4" />
                <span>Play Now</span>
              </motion.button>
            </div>

            {/* Topic Chooser + Quick Drills Row */}
            <div className="flex flex-wrap items-center justify-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  onHapticTap();
                  onOpenTopicPicker();
                }}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-bold rounded-xl border-2 border-sky-300 dark:border-sky-500/50 bg-sky-50 dark:bg-sky-950/40 text-sky-800 dark:text-sky-200 hover:border-amber-400 transition-colors cursor-pointer"
              >
                <BookOpen className="w-3.5 h-3.5" />
                Topics: {topicSummary}
              </button>

              {!dailyCompleted && (
                <button
                  type="button"
                  onClick={() => {
                    onHapticTap();
                    onLaunchDailyChallenge();
                  }}
                  className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-bold rounded-xl border-2 border-amber-300 dark:border-amber-500/40 bg-amber-50 dark:bg-amber-950/35 text-amber-800 dark:text-amber-200 hover:border-orange-400 transition-colors cursor-pointer"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  Daily Quest
                </button>
              )}
              {metrics.dueTodayCount > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    onHapticTap();
                    onStartDueReview();
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-bold rounded-xl border-2 border-emerald-300 dark:border-emerald-500/40 bg-emerald-50 dark:bg-emerald-950/35 text-emerald-800 dark:text-emerald-200 transition-colors cursor-pointer tabular-nums"
                >
                  Due ({metrics.dueTodayCount})
                </button>
              )}
              {metrics.missedCount > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    onHapticTap();
                    onDrillMissed();
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-bold rounded-xl border-2 border-rose-300 dark:border-rose-500/40 bg-rose-50 dark:bg-rose-950/35 text-rose-700 dark:text-rose-200 transition-colors cursor-pointer tabular-nums"
                >
                  <RotateCcw className="w-3 h-3" />
                  Retry ({metrics.missedCount})
                </button>
              )}
              {metrics.flaggedCount > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    onHapticTap();
                    onDrillFlagged();
                  }}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-bold rounded-xl border-2 border-purple-300 dark:border-purple-500/40 bg-purple-50 dark:bg-purple-950/35 text-purple-700 dark:text-purple-200 transition-colors cursor-pointer tabular-nums"
                >
                  <Bookmark className="w-3 h-3" />
                  Saved ({metrics.flaggedCount})
                </button>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Bottom Adventure Telemetry & 12-Kingdom Horizon Trail */}
      <section className="shrink-0 flex flex-col sm:flex-row items-center justify-between gap-2.5 px-2 py-0.5">
        <div className="flex items-center gap-3.5 sm:gap-5 text-center sm:text-left shrink-0">
          <div>
            <div className="font-mono text-xs sm:text-sm font-bold gold-foil-text tabular-nums">
              {totalXP.toLocaleString('en-US')}
            </div>
            <div className="text-[10px] font-bold text-indigo-950/60 dark:text-indigo-200/70">Total XP</div>
          </div>
          <div className="h-5 w-0.5 rounded-full bg-amber-200 dark:bg-white/10" aria-hidden="true" />
          <div>
            <div className="font-mono text-xs sm:text-sm font-bold text-[#1E1B4B] dark:text-white tabular-nums">
              {metrics.todayReviewedCount}/{metrics.dailyGoal}
            </div>
            <div className="text-[10px] font-bold text-indigo-950/60 dark:text-indigo-200/70">Daily Goal</div>
          </div>
          <div className="h-5 w-0.5 rounded-full bg-amber-200 dark:bg-white/10" aria-hidden="true" />
          <div>
            <div className="font-mono text-xs sm:text-sm font-bold text-emerald-600 dark:text-emerald-300 tabular-nums">
              {metrics.retentionRate}%
            </div>
            <div className="text-[10px] font-bold text-indigo-950/60 dark:text-indigo-200/70">Accuracy</div>
          </div>
          <div className="h-5 w-0.5 rounded-full bg-amber-200 dark:bg-white/10" aria-hidden="true" />
          <div>
            <div className="inline-flex items-center gap-1 font-mono text-xs sm:text-sm font-bold text-orange-600 dark:text-orange-300 tabular-nums">
              <Flame className="w-3.5 h-3.5" />
              <span>{metrics.streakDays}d</span>
              {metrics.streakShields > 0 && (
                <span title={`${metrics.streakShields} Streak Shield(s)`} className="inline-flex">
                  <Shield className="w-3 h-3 text-sky-500" />
                </span>
              )}
            </div>
            <div className="text-[10px] font-bold text-indigo-950/60 dark:text-indigo-200/70">Streak</div>
          </div>
        </div>

        {/* 12-Kingdom Adventure Horizon Dots (1.2 Billion Levels) */}
        <div className="relative flex-1 w-full sm:max-w-lg lg:max-w-xl flex items-center justify-between px-1">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute left-3 right-3 top-1/2 -translate-y-1/2 h-1 rounded-full bg-gradient-to-r from-amber-300 via-sky-300 to-emerald-300 dark:from-amber-500/40 dark:via-sky-500/40 dark:to-emerald-500/40"
          />
          {RANK_TIERS.map((tier, idx) => {
            const isActiveTier = idx === currentTierIdx;
            const isCleared = idx < currentTierIdx;
            return (
              <button
                key={tier.id}
                type="button"
                title={`${tier.name} · ${tier.realmName} (Lv ${tier.startLevel.toLocaleString('en-US')}–${tier.endLevel.toLocaleString('en-US')})`}
                onClick={() => {
                  onHapticTap();
                  onOpenRoadmapAtTier(tier.startLevel);
                }}
                className="group relative z-10 flex flex-col items-center gap-1 py-1 px-0.5 cursor-pointer"
              >
                <span
                  className={`block rounded-full transition-all group-hover:scale-125 ${
                    isActiveTier
                      ? 'w-3.5 h-3.5 bg-amber-400 border-2 border-[#1E1B4B] dark:border-white ring-2 ring-amber-300'
                      : isCleared
                      ? 'w-2.5 h-2.5 bg-emerald-500 border border-white'
                      : 'w-2.5 h-2.5 bg-white dark:bg-[#1E2242] border-2 border-sky-300 dark:border-sky-500/50 group-hover:border-amber-400'
                  }`}
                />
                <span
                  className={`hidden md:block text-[9px] font-bold tracking-tight transition-colors whitespace-nowrap ${
                    isActiveTier
                      ? 'text-[#1E1B4B] dark:text-amber-300'
                      : 'text-indigo-950/50 dark:text-indigo-200/60 group-hover:text-[#1E1B4B] dark:group-hover:text-white'
                  }`}
                >
                  {tier.name === 'Apex Legend' ? 'Apex' : tier.name === 'Grandmaster' ? 'Grand' : tier.name}
                </span>
              </button>
            );
          })}
        </div>
      </section>
    </motion.div>
  );
};
