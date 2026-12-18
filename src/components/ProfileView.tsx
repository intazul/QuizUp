import React, { useMemo, useState } from 'react';
import { motion } from 'motion/react';
import {
  ArrowLeft,
  Award,
  Check,
  Compass,
  Crown,
  Edit3,
  Flame,
  Gift,
  Lock,
  Palette,
  Shield,
  Sparkles,
  Target,
  Timer,
  Trophy,
  Zap,
} from 'lucide-react';
import {
  AvatarId,
  AwardRarity,
  AwardStatus,
  DIFFICULTY_LABELS,
  DailyMissionStatus,
  DashboardMetrics,
  DifficultyLevel,
  GamificationState,
  ReviewLog,
  ScholarProfile,
} from '../types/study';
import {
  RANK_TIERS,
  RoadmapLevelInfo,
  TOTAL_ROADMAP_LEVELS,
  XP_PER_CORRECT,
} from '../data/roadmapLevels';
import {
  getFrameStyle,
  getMascotEvolution,
  getTitleLabel,
} from '../data/gamification';
import { AVATAR_CHOICES, CARTOON_ASSETS, getAvatarImage } from '../assets/cartoonAssets';
import { ArcadeTabId } from './ArcadeView';

interface ProfileViewProps {
  profile: ScholarProfile;
  metrics: DashboardMetrics;
  gamification?: GamificationState;
  weeklyLeagueName?: string;
  reviewLogs: ReviewLog[];
  currentLevel: number;
  levelProgressPct: number;
  levelInfo: RoadmapLevelInfo;
  totalXP: number;
  xpInLevel: number;
  xpPerLevel: number;
  explorerPosition: number;
  explorerPercentileLabel: string;
  explorerTierStanding: string;
  awards: AwardStatus[];
  missions: DailyMissionStatus[];
  onClaimMission: (missionId: string, xpReward: number) => void;
  onUpdateProfile: (next: ScholarProfile) => Promise<void>;
  onOpenArcade?: (tab?: ArcadeTabId) => void;
  onOpenRoadmap: () => void;
  onBack: () => void;
  onHapticTap: () => void;
}

const RARITY_STYLES: Record<AwardRarity, { badge: string; card: string }> = {
  common: {
    badge: 'bg-sky-100 text-sky-700 dark:bg-sky-900/50 dark:text-sky-300',
    card: 'border-sky-300 bg-sky-50/75 dark:bg-sky-950/25 dark:border-sky-500/40',
  },
  rare: {
    badge: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/50 dark:text-emerald-300',
    card: 'border-emerald-300 bg-emerald-50/75 dark:bg-emerald-950/25 dark:border-emerald-500/40',
  },
  epic: {
    badge: 'bg-purple-100 text-purple-700 dark:bg-purple-900/50 dark:text-purple-300',
    card: 'border-purple-300 bg-purple-50/75 dark:bg-purple-950/25 dark:border-purple-500/40',
  },
  legendary: {
    badge: 'bg-amber-200 text-amber-900 dark:bg-amber-900/60 dark:text-amber-300',
    card: 'border-amber-400 bg-amber-50/90 dark:bg-amber-950/35 dark:border-amber-500/55',
  },
};

const CATEGORY_ICON: Record<AwardStatus['category'], React.FC<{ className?: string }>> = {
  milestone: Trophy,
  speed: Timer,
  streak: Flame,
  mastery: Target,
  explorer: Compass,
};

export const ProfileView: React.FC<ProfileViewProps> = ({
  profile,
  metrics,
  gamification,
  weeklyLeagueName,
  reviewLogs,
  currentLevel,
  levelProgressPct,
  levelInfo,
  totalXP,
  xpInLevel,
  xpPerLevel,
  explorerPosition,
  explorerPercentileLabel,
  explorerTierStanding,
  awards,
  missions,
  onClaimMission,
  onUpdateProfile,
  onOpenArcade,
  onOpenRoadmap,
  onBack,
  onHapticTap,
}) => {
  const [editing, setEditing] = useState(false);
  const [draftName, setDraftName] = useState(profile.name);
  const [draftMotto, setDraftMotto] = useState(profile.motto);
  const [draftAvatar, setDraftAvatar] = useState<AvatarId>(profile.avatarId || 'owl');
  const [awardFilter, setAwardFilter] = useState<'all' | 'earned' | AwardStatus['category']>('all');

  const mascot = useMemo(() => getMascotEvolution(currentLevel), [currentLevel]);
  const equippedTitle = useMemo(
    () => getTitleLabel(gamification?.equippedTitle || 'rookie'),
    [gamification?.equippedTitle]
  );
  const frameStyle = useMemo(
    () => getFrameStyle(gamification?.equippedFrame || 'classic'),
    [gamification?.equippedFrame]
  );

  const correctCount = useMemo(
    () => reviewLogs.filter((l) => l.correct).length,
    [reviewLogs]
  );

  const currentTierIdx = Math.max(
    0,
    RANK_TIERS.findIndex((t) => currentLevel >= t.startLevel && currentLevel <= t.endLevel)
  );
  const nextTier = RANK_TIERS[currentTierIdx + 1] ?? null;
  const xpToNextTier = nextTier
    ? Math.max(0, (nextTier.startLevel - 1) * xpPerLevel - totalXP)
    : 0;

  const topDomains = useMemo(() => {
    return Object.entries(metrics.domainAccuracy)
      .filter(([, v]) => v.total >= 1)
      .sort((a, b) => b[1].total - a[1].total)
      .slice(0, 8);
  }, [metrics.domainAccuracy]);

  const filteredAwards = useMemo(() => {
    if (awardFilter === 'all') return awards;
    if (awardFilter === 'earned') return awards.filter((a) => a.earned);
    return awards.filter((a) => a.category === awardFilter);
  }, [awardFilter, awards]);

  const earnedAwardsCount = useMemo(() => awards.filter((a) => a.earned).length, [awards]);

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    onHapticTap();
    const cleanName = draftName.trim() || 'Explorer';
    const cleanMotto = draftMotto.trim() || 'Curious minds discover the world!';
    void onUpdateProfile({ name: cleanName, motto: cleanMotto, avatarId: draftAvatar });
    setEditing(false);
  };

  const avatarSrc = getAvatarImage(editing ? draftAvatar : profile.avatarId);

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
      className="max-w-5xl mx-auto space-y-6 pb-8"
    >
      {/* Top Return Row */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-2">
        <button
          type="button"
          onClick={() => {
            onHapticTap();
            onBack();
          }}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl border-2 border-indigo-950/15 dark:border-white/15 bg-white dark:bg-[#1E2242] text-sm font-bold text-[#1E1B4B] dark:text-white hover:border-amber-400 transition-colors cursor-pointer cartoon-btn-3d"
        >
          <ArrowLeft className="w-4 h-4" />
          Dashboard
        </button>

        <div className="flex flex-wrap items-center gap-2.5">
          {onOpenArcade && (
            <button
              type="button"
              onClick={() => {
                onHapticTap();
                onOpenArcade('wardrobe');
              }}
              className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-bold rounded-2xl border-2 border-purple-300 dark:border-purple-500/45 bg-purple-50 dark:bg-purple-950/35 text-purple-800 dark:text-purple-200 hover:border-purple-400 transition-colors cursor-pointer cartoon-btn-3d"
            >
              <Palette className="w-4 h-4" />
              Wardrobe & Stickers
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              onHapticTap();
              onOpenRoadmap();
            }}
            className="px-4 py-2.5 text-sm font-bold rounded-2xl bg-gradient-to-r from-amber-400 to-orange-400 text-[#1E1B4B] border-2 border-amber-500 cartoon-btn-3d cursor-pointer"
          >
            Open Adventure Map
          </button>
        </div>
      </div>

      {/* Hero Explorer Passport Card */}
      <section className="relative rounded-[2rem] border-3 border-amber-300 dark:border-amber-400/50 bg-gradient-to-br from-[#FFFDF7] via-amber-50/70 to-sky-50/70 dark:from-[#1B1F3B] dark:via-[#22274B] dark:to-[#18223D] p-6 sm:p-8 overflow-hidden atelier-surface">
        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-7">
          <div className="flex items-start sm:items-center gap-5">
            <div className={`relative shrink-0 w-24 h-24 sm:w-28 sm:h-28 rounded-3xl overflow-hidden bg-amber-100 ${frameStyle}`}>
              <img
                src={avatarSrc}
                alt={profile.name}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover"
              />
              <span className="absolute bottom-1 inset-x-1 text-center py-0.5 rounded-lg bg-[#1E1B4B]/85 text-amber-300 font-mono text-[10px] font-bold uppercase tracking-wider truncate px-1">
                {levelInfo.rankName}
              </span>
            </div>

            <div className="space-y-2 min-w-0">
              {!editing ? (
                <>
                  <div className="flex items-center gap-2.5 flex-wrap">
                    <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[#1E1B4B] dark:text-white truncate">
                      {profile.name}
                    </h1>
                    <span className="px-2.5 py-1 rounded-xl bg-purple-100 dark:bg-purple-950/50 border border-purple-300 dark:border-purple-500/40 text-xs font-bold text-purple-700 dark:text-purple-200">
                      {equippedTitle}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        onHapticTap();
                        setDraftName(profile.name);
                        setDraftMotto(profile.motto);
                        setDraftAvatar(profile.avatarId || 'owl');
                        setEditing(true);
                      }}
                      aria-label="Edit profile and avatar"
                      className="inline-flex items-center gap-1 px-3 py-1 rounded-xl border-2 border-amber-200 dark:border-white/15 bg-white/80 dark:bg-white/10 text-xs font-bold text-amber-700 dark:text-amber-300 hover:border-amber-400 transition-colors cursor-pointer"
                    >
                      <Edit3 className="w-3.5 h-3.5" /> Customize
                    </button>
                  </div>
                  <p className="font-semibold italic text-sm text-indigo-900/75 dark:text-indigo-200/80">
                    “{profile.motto}”
                  </p>
                  <div className="pt-0.5 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs sm:text-sm font-bold text-[#1E1B4B] dark:text-white tabular-nums">
                    <span>{mascot.current.badge} {mascot.current.name}</span>
                    {weeklyLeagueName && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="text-amber-600 dark:text-amber-300">{weeklyLeagueName}</span>
                      </>
                    )}
                    <span aria-hidden="true">·</span>
                    <span className="text-sky-600 dark:text-sky-300">{levelInfo.realmName}</span>
                    <span aria-hidden="true">·</span>
                    <span className="text-emerald-600 dark:text-emerald-300">+{XP_PER_CORRECT} XP+ / right</span>
                  </div>
                </>
              ) : (
                <form onSubmit={handleSaveProfile} className="space-y-3 max-w-md">
                  <div className="flex flex-wrap gap-2">
                    {AVATAR_CHOICES.map((av) => (
                      <button
                        key={av.id}
                        type="button"
                        onClick={() => {
                          onHapticTap();
                          setDraftAvatar(av.id);
                        }}
                        title={av.label}
                        className={`w-11 h-11 rounded-2xl overflow-hidden border-2 transition-all cursor-pointer ${
                          draftAvatar === av.id
                            ? 'border-amber-500 ring-2 ring-amber-300 scale-105'
                            : 'border-white/60 opacity-70 hover:opacity-100'
                        }`}
                      >
                        <img src={av.image} alt={av.label} className="w-full h-full object-cover" />
                      </button>
                    ))}
                  </div>
                  <input
                    type="text"
                    maxLength={32}
                    value={draftName}
                    onChange={(e) => setDraftName(e.target.value)}
                    placeholder="Explorer Name"
                    className="w-full px-3 py-1.5 text-sm font-bold rounded-xl border-2 border-amber-300 bg-white dark:bg-[#13152A] text-[#1E1B4B] dark:text-white focus:outline-none"
                  />
                  <input
                    type="text"
                    maxLength={70}
                    value={draftMotto}
                    onChange={(e) => setDraftMotto(e.target.value)}
                    placeholder="Favorite motto"
                    className="w-full px-3 py-1.5 text-xs font-semibold rounded-xl border-2 border-sky-200 bg-white dark:bg-[#13152A] text-[#1E1B4B] dark:text-white focus:outline-none"
                  />
                  <div className="flex items-center gap-2">
                    <button
                      type="submit"
                      className="px-4 py-1.5 text-xs font-bold rounded-xl bg-amber-400 text-[#1E1B4B] border-2 border-amber-500 cursor-pointer"
                    >
                      Save Passport
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditing(false)}
                      className="px-3 py-1.5 text-xs font-bold text-indigo-900/65 dark:text-indigo-200 cursor-pointer"
                    >
                      Cancel
                    </button>
                  </div>
                </form>
              )}
            </div>
          </div>

          {/* Right: Explorer Position, Total XP & League Box */}
          <div className="lg:w-[375px] p-5 rounded-3xl border-2 border-amber-300 dark:border-amber-500/40 bg-white/95 dark:bg-[#13152A]/95 space-y-3">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <img
                  src={CARTOON_ASSETS.trophyCelebration}
                  alt="QuizUp Trophy"
                  referrerPolicy="no-referrer"
                  className="w-10 h-10 rounded-xl object-cover border border-amber-200 shrink-0"
                />
                <div>
                  <div className="text-[10px] font-bold uppercase tracking-wider text-purple-600 dark:text-purple-300">
                    {explorerTierStanding}
                  </div>
                  <div className="font-mono text-sm font-bold text-[#1E1B4B] dark:text-white tabular-nums">
                    Pos #{explorerPosition.toLocaleString('en-US')}
                  </div>
                </div>
              </div>
              <span className="font-mono text-2xl sm:text-3xl font-bold tabular-nums text-right">
                <span className="gold-foil-text">{totalXP.toLocaleString('en-US')}</span>{' '}
                <span className="text-xs font-bold text-amber-600 dark:text-amber-300">XP</span>
              </span>
            </div>

            <div className="space-y-1.5">
              <div className="flex justify-between text-[11px] font-bold text-indigo-900/70 dark:text-indigo-200/80 tabular-nums">
                <span>Lv {currentLevel.toLocaleString('en-US')} · {explorerPercentileLabel}</span>
                <span className="font-mono">{xpInLevel} / {xpPerLevel} XP</span>
              </div>
              <div className="h-3 w-full rounded-full bg-amber-100 dark:bg-[#23274D] overflow-hidden p-[2px]">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-amber-400 via-orange-400 to-emerald-400 transition-all duration-500"
                  style={{ width: `${levelProgressPct}%` }}
                />
              </div>
            </div>

            <div className="flex items-center justify-between text-[11px] font-bold text-indigo-900/70 dark:text-indigo-200/80 tabular-nums pt-0.5">
              <span className="truncate">
                {nextTier
                  ? `${xpToNextTier.toLocaleString('en-US')} XP to ${nextTier.name}`
                  : 'Crown of Wonders Reached!'}
              </span>
              <span className="inline-flex items-center gap-1 text-sky-600 dark:text-sky-300 shrink-0">
                <Shield className="w-3.5 h-3.5" /> {metrics.streakShields} Shields
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* Daily Missions Claim Row */}
      <section className="p-5 sm:p-6 rounded-[2rem] border-3 border-emerald-300 dark:border-emerald-500/40 bg-white/95 dark:bg-[#1B1F3B] atelier-surface space-y-4">
        <div className="flex items-center justify-between gap-2 pb-2 border-b-2 border-emerald-100 dark:border-white/10">
          <div className="flex items-center gap-2">
            <Gift className="w-5 h-5 text-emerald-500" />
            <h2 className="font-display text-xl font-bold text-[#1E1B4B] dark:text-white">
              Daily Missions
            </h2>
          </div>
          <span className="text-xs font-bold text-emerald-600 dark:text-emerald-300 tabular-nums">
            {missions.filter((m) => m.completed).length} / {missions.length} Ready
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
          {missions.map((m) => {
            const pct = Math.min(100, Math.round((m.current / m.target) * 100));
            return (
              <div
                key={m.id}
                className={`p-4 rounded-2xl border-2 flex flex-col justify-between gap-3 ${
                  m.claimed
                    ? 'border-emerald-300 bg-emerald-50/70 dark:bg-emerald-950/30 dark:border-emerald-500/40'
                    : m.completed
                    ? 'border-amber-400 bg-amber-50/90 dark:bg-amber-950/35 dark:border-amber-500/60 shadow-sm'
                    : 'border-indigo-950/10 dark:border-white/10 bg-sky-50/40 dark:bg-[#13152A]/60'
                }`}
              >
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-display text-sm font-bold text-[#1E1B4B] dark:text-white">
                      {m.title}
                    </span>
                    <span className="font-mono text-xs font-bold text-amber-600 dark:text-amber-300">
                      +{m.xpReward} XP
                    </span>
                  </div>
                  <p className="text-xs font-semibold text-indigo-900/65 dark:text-indigo-200/75">
                    {m.description}
                  </p>
                </div>

                <div className="space-y-2">
                  <div className="flex justify-between text-[11px] font-mono font-bold text-indigo-900/70 dark:text-indigo-200/80 tabular-nums">
                    <span>{m.current} / {m.target}</span>
                    <span>{pct}%</span>
                  </div>
                  <div className="h-2 w-full rounded-full bg-white dark:bg-[#23274D] overflow-hidden border border-amber-200/60 dark:border-white/10">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-emerald-400 to-amber-400 transition-all duration-300"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  {m.claimed ? (
                    <div className="inline-flex items-center gap-1 text-xs font-bold text-emerald-600 dark:text-emerald-300">
                      <Check className="w-4 h-4 stroke-[3]" /> Claimed!
                    </div>
                  ) : m.completed ? (
                    <motion.button
                      whileTap={{ scale: 0.96 }}
                      type="button"
                      onClick={() => {
                        onHapticTap();
                        onClaimMission(m.id, m.xpReward);
                      }}
                      className="w-full py-1.5 text-xs font-bold rounded-xl bg-gradient-to-r from-amber-400 to-orange-400 text-[#1E1B4B] border-2 border-amber-500 cartoon-btn-3d cursor-pointer"
                    >
                      Claim +{m.xpReward} XP!
                    </motion.button>
                  ) : (
                    <div className="text-[11px] font-bold text-indigo-900/50 dark:text-indigo-200/50">
                      In Progress...
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Colorful 6-Tile Stat Cards */}
      <section className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3.5">
        {[
          { label: 'Explorer Rank', val: `#${explorerPosition.toLocaleString('en-US')}`, sub: explorerTierStanding, style: 'border-purple-300 bg-purple-50 dark:bg-purple-950/30 dark:border-purple-500/40' },
          { label: 'Current Level', val: currentLevel.toLocaleString('en-US'), sub: levelInfo.label, style: 'border-amber-300 bg-amber-50 dark:bg-amber-950/30 dark:border-amber-500/40' },
          { label: 'Right Answers', val: correctCount.toLocaleString('en-US'), sub: `${reviewLogs.length} played`, style: 'border-emerald-300 bg-emerald-50 dark:bg-emerald-950/30 dark:border-emerald-500/40' },
          { label: 'Accuracy', val: `${metrics.retentionRate}%`, sub: `${metrics.averageResponseSec}s avg`, style: 'border-sky-300 bg-sky-50 dark:bg-sky-950/30 dark:border-sky-500/40' },
          { label: 'Fastest Snap', val: metrics.fastestCorrectMs !== null ? `${(metrics.fastestCorrectMs / 1000).toFixed(2)}s` : '—', sub: 'Personal best', style: 'border-orange-300 bg-orange-50 dark:bg-orange-950/30 dark:border-orange-500/40' },
          { label: 'Best Combo', val: `${metrics.bestComboEver}x`, sub: `${metrics.streakDays}d streak`, style: 'border-rose-300 bg-rose-50 dark:bg-rose-950/30 dark:border-rose-500/40' },
        ].map((tile) => (
          <div key={tile.label} className={`p-4 rounded-3xl border-2 atelier-surface space-y-1 ${tile.style}`}>
            <div className="text-[11px] font-bold text-indigo-900/70 dark:text-indigo-200/80">{tile.label}</div>
            <div className="font-mono text-lg sm:text-xl font-bold text-[#1E1B4B] dark:text-white tabular-nums truncate">
              {tile.val}
            </div>
            <div className="text-[10px] font-bold text-indigo-900/60 dark:text-indigo-200/70 truncate">
              {tile.sub}
            </div>
          </div>
        ))}
      </section>

      {/* 18 Collectible Awards Trophy Case + Skill Breakdown */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7 p-6 rounded-[2rem] border-3 border-amber-300 dark:border-amber-500/40 bg-white/95 dark:bg-[#1B1F3B] atelier-surface space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b-2 border-amber-100 dark:border-white/10">
            <div className="flex items-center gap-2">
              <Award className="w-5 h-5 text-amber-500" />
              <h2 className="font-display text-xl font-bold text-[#1E1B4B] dark:text-white">
                Trophy Case & Awards
              </h2>
            </div>
            <span className="font-mono text-xs font-bold text-amber-600 dark:text-amber-300 tabular-nums">
              {earnedAwardsCount} / {awards.length} Unlocked
            </span>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {([
              { id: 'all', label: 'All' },
              { id: 'earned', label: 'Earned' },
              { id: 'milestone', label: 'Milestones' },
              { id: 'speed', label: 'Speed' },
              { id: 'streak', label: 'Streaks' },
              { id: 'mastery', label: 'Mastery' },
              { id: 'explorer', label: 'Explorer' },
            ] as const).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  onHapticTap();
                  setAwardFilter(tab.id);
                }}
                className={`px-2.5 py-1 rounded-xl text-[11px] font-bold transition-colors cursor-pointer ${
                  awardFilter === tab.id
                    ? 'bg-amber-400 text-[#1E1B4B]'
                    : 'bg-amber-50 dark:bg-[#13152A] text-indigo-900/65 dark:text-indigo-200/75 hover:text-[#1E1B4B]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-h-[520px] overflow-y-auto atelier-scroll pr-1">
            {filteredAwards.map((aw) => {
              const Icon = CATEGORY_ICON[aw.category] || Zap;
              const style = RARITY_STYLES[aw.rarity];
              const pct = Math.min(100, Math.round((aw.current / Math.max(1, aw.target)) * 100));
              return (
                <div
                  key={aw.id}
                  className={`p-3.5 rounded-2xl border-2 flex flex-col justify-between gap-2 transition-all ${
                    aw.earned ? `${style.card} shadow-xs` : 'border-indigo-950/10 dark:border-white/10 opacity-70'
                  }`}
                >
                  <div className="flex items-start gap-3">
                    <div
                      className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                        aw.earned
                          ? 'bg-gradient-to-br from-amber-400 to-orange-400 text-[#1E1B4B]'
                          : 'bg-zinc-100 dark:bg-[#13152A] text-zinc-400'
                      }`}
                    >
                      <Icon className="w-4 h-4" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-1">
                        <span className="font-display text-xs sm:text-sm font-bold text-[#1E1B4B] dark:text-white truncate">
                          {aw.title}
                        </span>
                        <span className={`px-1.5 py-0.5 rounded-md text-[9px] font-bold uppercase ${style.badge}`}>
                          {aw.rarity}
                        </span>
                      </div>
                      <p className="text-[11px] font-semibold text-indigo-900/65 dark:text-indigo-200/75 leading-snug mt-0.5">
                        {aw.description}
                      </p>
                    </div>
                  </div>
                  <div className="space-y-1">
                    <div className="flex items-center justify-between text-[10px] font-mono font-bold text-indigo-900/60 dark:text-indigo-200/70 tabular-nums">
                      <span>{aw.earned ? 'Unlocked!' : `${aw.current.toLocaleString('en-US')} / ${aw.target.toLocaleString('en-US')}`}</span>
                      <span className="text-amber-600 dark:text-amber-300">+{aw.xpReward} XP</span>
                    </div>
                    <div className="h-1.5 w-full rounded-full bg-white/80 dark:bg-[#13152A] overflow-hidden">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-amber-400 to-emerald-400"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="lg:col-span-5 p-6 rounded-[2rem] border-3 border-sky-300 dark:border-sky-500/40 bg-white/95 dark:bg-[#1B1F3B] atelier-surface flex flex-col justify-between space-y-5">
          <div className="space-y-4">
            <div className="flex items-baseline justify-between pb-2 border-b-2 border-sky-100 dark:border-white/10">
              <h2 className="font-display text-xl font-bold text-[#1E1B4B] dark:text-white">
                Skill Levels
              </h2>
              <span className="text-xs font-bold text-sky-600 dark:text-sky-300">Easy → Hard</span>
            </div>

            <div className="space-y-3.5">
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
                    <div className="h-2.5 w-full rounded-full bg-sky-100 dark:bg-[#13152A] overflow-hidden">
                      <div
                        className={`h-full rounded-full bg-gradient-to-r ${barColor} transition-all duration-500`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>

            {topDomains.length > 0 && (
              <div className="pt-3 border-t-2 border-sky-100 dark:border-white/10 space-y-2.5">
                <div className="text-xs font-bold text-[#1E1B4B] dark:text-white">
                  Subject Mastery
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {topDomains.map(([domain, st]) => {
                    const pct = Math.round((st.correct / st.total) * 100);
                    return (
                      <div key={domain} className="px-3 py-2 rounded-2xl border-2 border-sky-200 dark:border-white/10 bg-sky-50/70 dark:bg-[#13152A] text-[11px]">
                        <div className="font-bold text-[#1E1B4B] dark:text-white truncate">{domain}</div>
                        <div className="font-mono font-bold text-sky-700 dark:text-sky-300 tabular-nums">
                          {pct}% · {st.total} Qs
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          <div className="pt-4 border-t-2 border-sky-100 dark:border-white/10 flex items-center justify-between text-xs font-bold text-indigo-900/65 dark:text-indigo-200/75 tabular-nums">
            <span>Saved Questions: {metrics.flaggedCount}</span>
            <span>Due Today: {metrics.dueTodayCount}</span>
          </div>
        </div>
      </section>

      {/* 12 Cosmic Kingdoms Ladder */}
      <section className="p-6 rounded-[2rem] border-3 border-emerald-300 dark:border-emerald-500/40 bg-white/95 dark:bg-[#1B1F3B] atelier-surface space-y-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2 pb-2 border-b-2 border-emerald-100 dark:border-white/10">
          <div className="flex items-center gap-2">
            <Crown className="w-5 h-5 text-amber-500" />
            <h2 className="font-display text-xl font-bold text-[#1E1B4B] dark:text-white">
              12 Cosmic Kingdoms ({TOTAL_ROADMAP_LEVELS.toLocaleString('en-US')} Levels)
            </h2>
          </div>
          <span className="font-mono text-xs font-bold text-emerald-600 dark:text-emerald-300 tabular-nums">
            Kingdom {currentTierIdx + 1} / {RANK_TIERS.length}
          </span>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-2.5">
          {RANK_TIERS.map((tier, idx) => {
            const unlocked = currentLevel >= tier.startLevel;
            const active = idx === currentTierIdx;
            return (
              <div
                key={tier.id}
                className={`p-3 rounded-2xl border-2 space-y-1 transition-all ${
                  active
                    ? `bg-gradient-to-br ${tier.badgeGradient} text-[#1E1B4B] border-amber-500 shadow-md`
                    : unlocked
                    ? 'border-emerald-300 bg-emerald-50/80 dark:bg-emerald-950/30 dark:border-emerald-500/40 text-[#1E1B4B] dark:text-white'
                    : 'border-indigo-950/10 dark:border-white/10 text-indigo-950/45 dark:text-indigo-200/45'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[10px] font-bold opacity-75 tabular-nums">
                    {String(idx + 1).padStart(2, '0')}
                  </span>
                  {unlocked ? (
                    <Sparkles className="w-3.5 h-3.5" />
                  ) : (
                    <Lock className="w-3 h-3 opacity-60" />
                  )}
                </div>
                <div className="font-display text-sm font-bold truncate">
                  {tier.name}
                </div>
                <div className="text-[10px] font-bold opacity-80 truncate">
                  {tier.realmName}
                </div>
                <div className="font-mono text-[9px] font-bold opacity-75 tabular-nums truncate">
                  Lv {tier.startLevel.toLocaleString('en-US')}+
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </motion.div>
  );
};
