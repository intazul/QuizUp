import React, { useMemo, useState } from 'react';
import { motion } from 'motion/react';
import {
  ArrowLeft,
  BookOpen,
  CalendarCheck2,
  Check,
  Crown,
  Gift,
  Lock,
  Palette,
  Shield,
  Sparkles,
  Star,
  Ticket,
  Trophy,
  Users,
} from 'lucide-react';
import {
  AvatarFrameId,
  BountyStatus,
  CardSkinId,
  GamificationState,
  PlayerTitleId,
  ScholarProfile,
} from '../types/study';
import {
  AVATAR_FRAMES,
  CARD_SKINS,
  LOGIN_CALENDAR_REWARDS,
  PLAYER_TITLES,
  STAR_VAULT_MILESTONES,
  STICKERS_CATALOG,
  WHEEL_SEGMENTS,
  WheelSegment,
  computeRivalLadder,
  computeWeeklyLeague,
  getFrameStyle,
  getMascotEvolution,
  getTitleLabel,
} from '../data/gamification';
import { getAvatarImage } from '../assets/cartoonAssets';

export type ArcadeTabId = 'rewards' | 'league' | 'wardrobe' | 'facts';

interface ArcadeViewProps {
  initialTab?: ArcadeTabId;
  profile: ScholarProfile;
  currentLevel: number;
  totalXP: number;
  totalStars: number;
  gamification: GamificationState;
  bounties: BountyStatus[];
  todayStr: string;
  onClaimDailyLogin: () => void;
  onSpinWheel: (segment: WheelSegment) => void;
  onClaimStarVault: (starsTarget: number) => void;
  onClaimBounty: (bounty: BountyStatus) => void;
  onEquipFrame: (id: AvatarFrameId) => void;
  onEquipCardSkin: (id: CardSkinId) => void;
  onEquipTitle: (id: PlayerTitleId) => void;
  onBack: () => void;
  onHapticTap: () => void;
  onHapticWheel: () => void;
  onHapticChest: () => void;
}

export const ArcadeView: React.FC<ArcadeViewProps> = ({
  initialTab = 'rewards',
  profile,
  currentLevel,
  totalXP,
  totalStars,
  gamification,
  bounties,
  todayStr,
  onClaimDailyLogin,
  onSpinWheel,
  onClaimStarVault,
  onClaimBounty,
  onEquipFrame,
  onEquipCardSkin,
  onEquipTitle,
  onBack,
  onHapticTap,
  onHapticWheel,
  onHapticChest,
}) => {
  const [activeTab, setActiveTab] = useState<ArcadeTabId>(initialTab);
  const [wheelRotation, setWheelRotation] = useState(0);
  const [spinning, setSpinning] = useState(false);
  const [lastSpinResult, setLastSpinResult] = useState<WheelSegment | null>(null);
  const [factDomainFilter, setFactDomainFilter] = useState<string>('all');

  const mascot = useMemo(() => getMascotEvolution(currentLevel), [currentLevel]);
  const league = useMemo(() => computeWeeklyLeague(gamification.weeklyXP.xp), [gamification.weeklyXP.xp]);
  const rivals = useMemo(
    () =>
      computeRivalLadder(
        profile.name,
        totalXP,
        profile.avatarId || 'owl',
        getTitleLabel(gamification.equippedTitle)
      ),
    [gamification.equippedTitle, profile.avatarId, profile.name, totalXP]
  );

  const canCheckInToday = gamification.lastCheckInDate !== todayStr;
  const nextCalendarDay = canCheckInToday
    ? ((gamification.claimedCalendarDays.length % 7) + 1)
    : Math.max(1, gamification.claimedCalendarDays.length);

  const claimableBountiesCount = bounties.filter((b) => b.completed && !b.claimed).length;
  const claimableVaultsCount = STAR_VAULT_MILESTONES.filter(
    (v) => totalStars >= v.stars && !gamification.claimedStarVaults.includes(v.stars)
  ).length;

  const handleSpinClick = () => {
    if (spinning || gamification.spinTokens <= 0) return;
    onHapticWheel();
    setSpinning(true);
    setLastSpinResult(null);

    const chosenIdx = Math.floor(Math.random() * WHEEL_SEGMENTS.length);
    const segmentAngle = 360 / WHEEL_SEGMENTS.length;
    // Rotate so chosen segment lands cleanly under the top pointer
    const targetMod = 360 - (chosenIdx * segmentAngle + segmentAngle / 2);
    const extraSpins = 5 * 360;
    const nextAngle = wheelRotation + extraSpins + ((targetMod - (wheelRotation % 360) + 360) % 360);
    setWheelRotation(nextAngle);

    window.setTimeout(() => {
      const winner = WHEEL_SEGMENTS[chosenIdx];
      setSpinning(false);
      setLastSpinResult(winner);
      onHapticChest();
      onSpinWheel(winner);
    }, 2400);
  };

  const factDomains = useMemo(() => {
    const set = new Set(gamification.unlockedFacts.map((f) => f.domainLabel));
    return ['all', ...Array.from(set)];
  }, [gamification.unlockedFacts]);

  const visibleFacts = useMemo(() => {
    if (factDomainFilter === 'all') return gamification.unlockedFacts;
    return gamification.unlockedFacts.filter((f) => f.domainLabel === factDomainFilter);
  }, [factDomainFilter, gamification.unlockedFacts]);

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
      className="max-w-5xl mx-auto space-y-6 sm:space-y-8 pb-10"
    >
      {/* Spacious Header Row */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-2">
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
          <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#1E1B4B] dark:text-white">
            Reward Arcade & Collections
          </h1>
          <p className="text-sm font-semibold text-indigo-900/70 dark:text-indigo-200/80">
            Daily chests, lucky spins, league rivals, stickers, skins & unlocked knowledge cards.
          </p>
        </div>

        {/* Crisp Resource Summary Bar */}
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2 px-4 py-2.5 rounded-2xl border-2 border-amber-300 dark:border-amber-500/40 bg-amber-50 dark:bg-amber-950/35">
            <Ticket className="w-4 h-4 text-amber-600 dark:text-amber-300" />
            <span className="font-mono text-sm font-bold text-[#1E1B4B] dark:text-white tabular-nums">
              {gamification.spinTokens} Spins
            </span>
          </div>
          <div className="flex items-center gap-2 px-4 py-2.5 rounded-2xl border-2 border-sky-300 dark:border-sky-500/40 bg-sky-50 dark:bg-sky-950/35">
            <Shield className="w-4 h-4 text-sky-600 dark:text-sky-300" />
            <span className="font-mono text-sm font-bold text-[#1E1B4B] dark:text-white tabular-nums">
              {gamification.shields} Shields
            </span>
          </div>
          <div className="flex items-center gap-2 px-4 py-2.5 rounded-2xl border-2 border-emerald-300 dark:border-emerald-500/40 bg-emerald-50 dark:bg-emerald-950/35">
            <Star className="w-4 h-4 text-amber-500 fill-amber-400" />
            <span className="font-mono text-sm font-bold text-[#1E1B4B] dark:text-white tabular-nums">
              {totalStars} Stars
            </span>
          </div>
        </div>
      </div>

      {/* Spacious 4-Tab Segmented Navigation */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 p-2 rounded-3xl border-2 border-amber-200 dark:border-white/15 bg-white/90 dark:bg-[#1B1F3B]">
        {([
          {
            id: 'rewards' as ArcadeTabId,
            label: 'Daily & Wheel',
            icon: Gift,
            badge: (canCheckInToday ? 1 : 0) + gamification.spinTokens + claimableVaultsCount,
          },
          {
            id: 'league' as ArcadeTabId,
            label: 'Bounties & Rivals',
            icon: Trophy,
            badge: claimableBountiesCount,
          },
          {
            id: 'wardrobe' as ArcadeTabId,
            label: 'Mascot & Stickers',
            icon: Palette,
            badge: 0,
          },
          {
            id: 'facts' as ArcadeTabId,
            label: 'Fact Vault',
            icon: BookOpen,
            badge: 0,
          },
        ]).map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                onHapticTap();
                setActiveTab(tab.id);
              }}
              className={`relative flex items-center justify-center gap-2 px-4 py-3 rounded-2xl text-sm font-bold transition-all cursor-pointer whitespace-nowrap ${
                active
                  ? 'bg-gradient-to-r from-amber-400 to-orange-400 text-[#1E1B4B] border-2 border-amber-500 shadow-sm'
                  : 'text-indigo-900/75 dark:text-indigo-200/80 hover:bg-amber-50 dark:hover:bg-white/5 border-2 border-transparent'
              }`}
            >
              <Icon className="w-4 h-4 shrink-0" />
              <span>{tab.label}</span>
              {tab.badge > 0 && (
                <span className="px-2 py-0.5 rounded-full bg-rose-500 text-white font-mono text-xs font-bold tabular-nums">
                  {tab.badge}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* TAB 1: DAILY CALENDAR, LUCKY WHEEL & STAR VAULT */}
      {activeTab === 'rewards' && (
        <div className="space-y-6">
          {/* 7-Day Escalating Login Calendar */}
          <section className="p-6 sm:p-8 rounded-[2rem] border-3 border-amber-300 dark:border-amber-500/45 bg-white/95 dark:bg-[#1B1F3B] atelier-surface space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="flex items-center gap-2.5">
                  <CalendarCheck2 className="w-5 h-5 text-amber-500" />
                  <h2 className="font-display text-xl sm:text-2xl font-bold text-[#1E1B4B] dark:text-white">
                    7-Day Escalating Check-In
                  </h2>
                </div>
                <p className="text-sm font-semibold text-indigo-900/70 dark:text-indigo-200/80">
                  Check in each day for escalating XP, Spin Tokens, and a Day 7 Legendary Chest.
                </p>
              </div>

              <button
                type="button"
                disabled={!canCheckInToday}
                onClick={() => {
                  onHapticChest();
                  onClaimDailyLogin();
                }}
                className={`px-5 py-3 rounded-2xl text-sm font-display font-bold border-2 transition-all cursor-pointer disabled:opacity-55 disabled:cursor-default ${
                  canCheckInToday
                    ? 'bg-gradient-to-r from-emerald-400 to-emerald-500 text-white border-emerald-600 cartoon-btn-3d'
                    : 'bg-emerald-50 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-300 border-emerald-300'
                }`}
              >
                {canCheckInToday ? `Claim Day ${nextCalendarDay} Reward!` : 'Checked In Today'}
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3">
              {LOGIN_CALENDAR_REWARDS.map((item) => {
                const isClaimed = gamification.claimedCalendarDays.includes(item.day);
                const isTodayNext = canCheckInToday && item.day === nextCalendarDay;
                return (
                  <div
                    key={item.day}
                    className={`p-4 rounded-2xl border-2 flex flex-col justify-between gap-2 text-center transition-all ${
                      isClaimed
                        ? 'border-emerald-400 bg-emerald-50 dark:bg-emerald-950/35'
                        : isTodayNext
                        ? 'border-amber-400 bg-amber-50 dark:bg-amber-950/40 ring-2 ring-amber-300'
                        : 'border-indigo-950/10 dark:border-white/10 bg-sky-50/40 dark:bg-[#13152A]/70'
                    }`}
                  >
                    <div className="text-xs font-extrabold uppercase text-indigo-900/65 dark:text-indigo-200/75">
                      {item.title}
                    </div>
                    <div className="py-1 flex justify-center">
                      {isClaimed ? (
                        <div className="w-9 h-9 rounded-full bg-emerald-500 text-white flex items-center justify-center">
                          <Check className="w-5 h-5 stroke-[3]" />
                        </div>
                      ) : item.day === 7 ? (
                        <Gift className="w-8 h-8 text-amber-500" />
                      ) : (
                        <Sparkles className="w-7 h-7 text-amber-500" />
                      )}
                    </div>
                    <div className="text-xs font-bold text-[#1E1B4B] dark:text-white leading-snug">
                      {item.tag}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Two-Column Split: Lucky Spin Wheel + Star Vault Milestones */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
            {/* Lucky Spin Wheel */}
            <section className="lg:col-span-6 p-6 sm:p-8 rounded-[2rem] border-3 border-purple-300 dark:border-purple-500/45 bg-white/95 dark:bg-[#1B1F3B] atelier-surface flex flex-col items-center justify-between gap-5 text-center">
              <div className="space-y-1">
                <h2 className="font-display text-xl sm:text-2xl font-bold text-[#1E1B4B] dark:text-white">
                  Lucky Spin Wheel
                </h2>
                <p className="text-sm font-semibold text-indigo-900/70 dark:text-indigo-200/80">
                  Earn 1 Spin Token every time you level up or hit your Daily Goal!
                </p>
              </div>

              <div className="relative w-64 h-64 sm:w-72 sm:h-72 flex items-center justify-center">
                {/* Top Pointer */}
                <div
                  aria-hidden="true"
                  className="absolute -top-2 left-1/2 -translate-x-1/2 z-20 w-0 h-0 border-l-[12px] border-r-[12px] border-t-[20px] border-l-transparent border-r-transparent border-t-[#1E1B4B] dark:border-t-white drop-shadow"
                />
                <motion.svg
                  viewBox="0 0 240 240"
                  className="w-full h-full drop-shadow-md"
                  animate={{ rotate: wheelRotation }}
                  transition={{ duration: 2.35, ease: [0.15, 0.85, 0.2, 1] }}
                >
                  {WHEEL_SEGMENTS.map((seg, i) => {
                    const count = WHEEL_SEGMENTS.length;
                    const startDeg = i * (360 / count) - 90;
                    const endDeg = (i + 1) * (360 / count) - 90;
                    const startRad = (startDeg * Math.PI) / 180;
                    const endRad = (endDeg * Math.PI) / 180;
                    const r = 110;
                    const x1 = 120 + r * Math.cos(startRad);
                    const y1 = 120 + r * Math.sin(startRad);
                    const x2 = 120 + r * Math.cos(endRad);
                    const y2 = 120 + r * Math.sin(endRad);
                    const midRad = ((startDeg + endDeg) / 2) * (Math.PI / 180);
                    const tx = 120 + 70 * Math.cos(midRad);
                    const ty = 120 + 70 * Math.sin(midRad);
                    return (
                      <g key={seg.id}>
                        <path
                          d={`M 120 120 L ${x1} ${y1} A ${r} ${r} 0 0 1 ${x2} ${y2} Z`}
                          fill={seg.color}
                          stroke="#FFFFFF"
                          strokeWidth="3"
                        />
                        <text
                          x={tx}
                          y={ty}
                          textAnchor="middle"
                          dominantBaseline="middle"
                          fill="#1E1B4B"
                          fontSize="12"
                          fontWeight="800"
                          transform={`rotate(${(startDeg + endDeg) / 2 + 90} ${tx} ${ty})`}
                        >
                          {seg.shortLabel}
                        </text>
                      </g>
                    );
                  })}
                  <circle cx="120" cy="120" r="24" fill="#FFFFFF" stroke="#1E1B4B" strokeWidth="4" />
                  <circle cx="120" cy="120" r="10" fill="#F59E0B" />
                </motion.svg>
              </div>

              {lastSpinResult && (
                <div className="px-4 py-2.5 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border-2 border-amber-400 text-sm font-bold text-[#1E1B4B] dark:text-amber-200">
                  Won: {lastSpinResult.label}!
                </div>
              )}

              <button
                type="button"
                disabled={spinning || gamification.spinTokens <= 0}
                onClick={handleSpinClick}
                className="w-full py-3.5 rounded-2xl text-base font-display font-bold bg-gradient-to-r from-purple-500 to-indigo-500 text-white border-2 border-purple-700 cartoon-btn-3d cursor-pointer disabled:opacity-45 disabled:cursor-default"
              >
                {spinning
                  ? 'Spinning...'
                  : gamification.spinTokens > 0
                  ? `Spin Wheel (${gamification.spinTokens} Token${gamification.spinTokens === 1 ? '' : 's'})`
                  : 'Level Up to Earn More Spins!'}
              </button>
            </section>

            {/* Star Vault Milestones */}
            <section className="lg:col-span-6 p-6 sm:p-8 rounded-[2rem] border-3 border-sky-300 dark:border-sky-500/45 bg-white/95 dark:bg-[#1B1F3B] atelier-surface flex flex-col justify-between gap-5">
              <div className="space-y-1">
                <div className="flex items-center justify-between gap-3">
                  <h2 className="font-display text-xl sm:text-2xl font-bold text-[#1E1B4B] dark:text-white">
                    Star Vault Milestones
                  </h2>
                  <span className="font-mono text-sm font-bold text-amber-600 dark:text-amber-300 tabular-nums">
                    {totalStars} ★ Earned
                  </span>
                </div>
                <p className="text-sm font-semibold text-indigo-900/70 dark:text-indigo-200/80">
                  Replay levels for 3 stars to crack open bonus Star Vaults!
                </p>
              </div>

              <div className="space-y-3">
                {STAR_VAULT_MILESTONES.map((vault) => {
                  const unlocked = totalStars >= vault.stars;
                  const claimed = gamification.claimedStarVaults.includes(vault.stars);
                  return (
                    <div
                      key={vault.stars}
                      className={`p-4 rounded-2xl border-2 flex items-center justify-between gap-4 ${
                        claimed
                          ? 'border-emerald-300 bg-emerald-50/70 dark:bg-emerald-950/30'
                          : unlocked
                          ? 'border-amber-400 bg-amber-50/90 dark:bg-amber-950/35'
                          : 'border-indigo-950/10 dark:border-white/10 bg-sky-50/40 dark:bg-[#13152A]/60'
                      }`}
                    >
                      <div className="space-y-0.5 min-w-0">
                        <div className="font-display text-base font-bold text-[#1E1B4B] dark:text-white truncate">
                          {vault.stars} ★ · {vault.label}
                        </div>
                        <div className="text-xs font-bold text-indigo-900/65 dark:text-indigo-200/75 tabular-nums">
                          +{vault.xpReward} XP · +{vault.spinTokens} Spin{vault.shields > 0 ? ` · +${vault.shields} Shield` : ''}
                        </div>
                      </div>

                      {claimed ? (
                        <span className="inline-flex items-center gap-1 text-sm font-bold text-emerald-600 dark:text-emerald-300 shrink-0">
                          <Check className="w-4 h-4 stroke-[3]" /> Claimed
                        </span>
                      ) : unlocked ? (
                        <button
                          type="button"
                          onClick={() => {
                            onHapticChest();
                            onClaimStarVault(vault.stars);
                          }}
                          className="px-4 py-2 rounded-xl text-sm font-bold bg-amber-400 text-[#1E1B4B] border-2 border-amber-500 cartoon-btn-3d cursor-pointer shrink-0"
                        >
                          Open
                        </button>
                      ) : (
                        <span className="font-mono text-xs font-bold text-indigo-900/55 dark:text-indigo-200/60 tabular-nums shrink-0">
                          {totalStars}/{vault.stars} ★
                        </span>
                      )}
                    </div>
                  );
                })}
              </div>
            </section>
          </div>
        </div>
      )}

      {/* TAB 2: ROTATING BOUNTY BOARD, WEEKLY LEAGUE & RIVAL BOTS */}
      {activeTab === 'league' && (
        <div className="space-y-6">
          {/* Rotating 3-Slot Daily + 2 Weekly Bounties */}
          <section className="p-6 sm:p-8 rounded-[2rem] border-3 border-emerald-300 dark:border-emerald-500/45 bg-white/95 dark:bg-[#1B1F3B] atelier-surface space-y-5">
            <div className="space-y-1">
              <h2 className="font-display text-xl sm:text-2xl font-bold text-[#1E1B4B] dark:text-white">
                Rotating Bounty Board
              </h2>
              <p className="text-sm font-semibold text-indigo-900/70 dark:text-indigo-200/80">
                Fresh daily & weekly bounties rewarding bonus XP and Wheel Spin Tokens.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {bounties.map((b) => {
                const pct = Math.min(100, Math.round((b.current / Math.max(1, b.target)) * 100));
                return (
                  <div
                    key={b.id}
                    className={`p-5 rounded-2xl border-2 flex flex-col justify-between gap-4 ${
                      b.claimed
                        ? 'border-emerald-300 bg-emerald-50/70 dark:bg-emerald-950/30'
                        : b.completed
                        ? 'border-amber-400 bg-amber-50/90 dark:bg-amber-950/35'
                        : 'border-indigo-950/10 dark:border-white/10 bg-sky-50/40 dark:bg-[#13152A]/60'
                    }`}
                  >
                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2 text-xs font-extrabold uppercase">
                        <span className={b.scope === 'weekly' ? 'text-purple-600 dark:text-purple-300' : 'text-sky-600 dark:text-sky-300'}>
                          {b.scope === 'weekly' ? 'Weekly Bounty' : 'Daily Bounty'}
                        </span>
                        <span className="font-mono text-amber-600 dark:text-amber-300 tabular-nums">
                          +{b.xpReward} XP{b.spinReward > 0 ? ` · +${b.spinReward} Spin` : ''}
                        </span>
                      </div>
                      <h3 className="font-display text-lg font-bold text-[#1E1B4B] dark:text-white">
                        {b.title}
                      </h3>
                      <p className="text-sm font-semibold text-indigo-900/70 dark:text-indigo-200/80">
                        {b.description}
                      </p>
                    </div>

                    <div className="space-y-2.5">
                      <div className="flex justify-between text-xs font-mono font-bold text-indigo-900/75 dark:text-indigo-200/80 tabular-nums">
                        <span>{b.current} / {b.target}</span>
                        <span>{pct}%</span>
                      </div>
                      <div className="h-2.5 w-full rounded-full bg-white dark:bg-[#23274D] overflow-hidden border border-amber-200/60 dark:border-white/10">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-emerald-400 to-amber-400 transition-all duration-300"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                      {b.claimed ? (
                        <div className="inline-flex items-center gap-1.5 text-sm font-bold text-emerald-600 dark:text-emerald-300">
                          <Check className="w-4 h-4 stroke-[3]" /> Claimed
                        </div>
                      ) : b.completed ? (
                        <button
                          type="button"
                          onClick={() => {
                            onHapticChest();
                            onClaimBounty(b);
                          }}
                          className="w-full py-2.5 rounded-xl text-sm font-bold bg-gradient-to-r from-amber-400 to-orange-400 text-[#1E1B4B] border-2 border-amber-500 cartoon-btn-3d cursor-pointer"
                        >
                          Claim Bounty!
                        </button>
                      ) : (
                        <div className="text-xs font-bold text-indigo-900/55 dark:text-indigo-200/55">
                          In Progress
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Weekly Division League + Rival Bots Ladder */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
            <section className="lg:col-span-5 p-6 sm:p-8 rounded-[2rem] border-3 border-amber-300 dark:border-amber-500/45 bg-white/95 dark:bg-[#1B1F3B] atelier-surface flex flex-col justify-between gap-5">
              <div className="space-y-3">
                <div className="flex items-center gap-2.5">
                  <Crown className="w-5 h-5 text-amber-500" />
                  <h2 className="font-display text-xl sm:text-2xl font-bold text-[#1E1B4B] dark:text-white">
                    Seasonal Division
                  </h2>
                </div>
                <div className={`p-5 rounded-2xl border-2 space-y-2 ${league.accentClass}`}>
                  <div className="font-display text-2xl font-bold">{league.name}</div>
                  <div className="font-mono text-sm font-bold tabular-nums">
                    {gamification.weeklyXP.xp.toLocaleString('en-US')} Weekly XP Earned
                  </div>
                  {league.nextLeagueName ? (
                    <p className="text-xs font-bold opacity-85 tabular-nums">
                      {league.xpToNext.toLocaleString('en-US')} more XP this week to promote to {league.nextLeagueName}!
                    </p>
                  ) : (
                    <p className="text-xs font-bold">Top Division Reached!</p>
                  )}
                </div>
              </div>

              <div className="p-4 rounded-2xl border-2 border-indigo-950/10 dark:border-white/10 bg-sky-50/50 dark:bg-[#13152A] space-y-1">
                <div className="text-xs font-bold text-indigo-900/65 dark:text-indigo-200/75">
                  Sudden Death Endless Record
                </div>
                <div className="font-mono text-xl font-bold text-[#1E1B4B] dark:text-white tabular-nums">
                  Floor {gamification.suddenDeathBestFloor}
                </div>
              </div>
            </section>

            <section className="lg:col-span-7 p-6 sm:p-8 rounded-[2rem] border-3 border-sky-300 dark:border-sky-500/45 bg-white/95 dark:bg-[#1B1F3B] atelier-surface space-y-4">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <Users className="w-5 h-5 text-sky-500" />
                  <h2 className="font-display text-xl sm:text-2xl font-bold text-[#1E1B4B] dark:text-white">
                    Rival Climbers Ladder
                  </h2>
                </div>
                <span className="text-xs font-bold text-indigo-900/65 dark:text-indigo-200/75">
                  Overtake rivals above you!
                </span>
              </div>

              <div className="space-y-2.5">
                {rivals.map((r, idx) => (
                  <div
                    key={r.id}
                    className={`p-3.5 rounded-2xl border-2 flex items-center justify-between gap-3 ${
                      r.isPlayer
                        ? 'border-amber-400 bg-amber-50 dark:bg-amber-950/40 shadow-sm'
                        : 'border-indigo-950/10 dark:border-white/10 bg-white dark:bg-[#13152A]'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="w-7 text-center font-mono text-sm font-bold text-indigo-900/65 dark:text-indigo-200/75 tabular-nums">
                        #{idx + 1}
                      </span>
                      <img
                        src={getAvatarImage(r.avatarId)}
                        alt={r.name}
                        referrerPolicy="no-referrer"
                        className={`w-10 h-10 rounded-xl object-cover shrink-0 ${
                          r.isPlayer ? getFrameStyle(gamification.equippedFrame) : 'border border-amber-200'
                        }`}
                      />
                      <div className="min-w-0">
                        <div className="font-display text-sm sm:text-base font-bold text-[#1E1B4B] dark:text-white truncate">
                          {r.name} {r.isPlayer ? '(You)' : ''}
                        </div>
                        <div className="text-xs font-semibold text-indigo-900/65 dark:text-indigo-200/75 truncate">
                          {r.title}
                        </div>
                      </div>
                    </div>

                    <div className="text-right shrink-0">
                      <div className="font-mono text-sm sm:text-base font-bold gold-foil-text tabular-nums">
                        {r.xp.toLocaleString('en-US')} XP
                      </div>
                      {!r.isPlayer && r.xp > totalXP && (
                        <div className="text-xs font-bold text-rose-500 dark:text-rose-300 tabular-nums">
                          +{(r.xp - totalXP).toLocaleString('en-US')} ahead
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </section>
          </div>
        </div>
      )}

      {/* TAB 3: EVOLVING MASCOT, STICKER ALBUM, FRAMES, SKINS & TITLES */}
      {activeTab === 'wardrobe' && (
        <div className="space-y-6">
          {/* Evolving Owl Mascot */}
          <section className="p-6 sm:p-8 rounded-[2rem] border-3 border-amber-300 dark:border-amber-500/45 bg-white/95 dark:bg-[#1B1F3B] atelier-surface space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="space-y-1">
                <h2 className="font-display text-xl sm:text-2xl font-bold text-[#1E1B4B] dark:text-white">
                  Evolving Owl Companion: {mascot.current.badge} {mascot.current.name}
                </h2>
                <p className="text-sm font-semibold text-indigo-900/70 dark:text-indigo-200/80">
                  {mascot.next
                    ? `Reach Level ${mascot.next.minLevel} to evolve into ${mascot.next.name}!`
                    : 'Maximum Mythic Evolution Unlocked!'}
                </p>
              </div>
              <span className="font-mono text-sm font-bold text-amber-600 dark:text-amber-300">
                Stage {mascot.current.stage} / 5
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
              {[
                { stage: 1, name: 'Hatchling', lv: 1, icon: '🥚' },
                { stage: 2, name: 'Explorer', lv: 3, icon: '🧭' },
                { stage: 3, name: 'Wizard', lv: 8, icon: '🪄' },
                { stage: 4, name: 'Dragon-Owl', lv: 18, icon: '🐉' },
                { stage: 5, name: 'Golden Legend', lv: 35, icon: '👑' },
              ].map((st) => {
                const unlocked = currentLevel >= st.lv;
                const isCurrent = mascot.current.stage === st.stage;
                return (
                  <div
                    key={st.stage}
                    className={`p-4 rounded-2xl border-2 text-center space-y-1.5 ${
                      isCurrent
                        ? 'border-amber-400 bg-amber-50 dark:bg-amber-950/40 ring-2 ring-amber-300'
                        : unlocked
                        ? 'border-emerald-300 bg-emerald-50/70 dark:bg-emerald-950/30'
                        : 'border-indigo-950/10 dark:border-white/10 opacity-55'
                    }`}
                  >
                    <div className="text-3xl">{st.icon}</div>
                    <div className="font-display text-sm font-bold text-[#1E1B4B] dark:text-white">
                      {st.name}
                    </div>
                    <div className="font-mono text-xs font-bold text-indigo-900/65 dark:text-indigo-200/75">
                      Lv {st.lv}+
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Sticker & Relic Album */}
          <section className="p-6 sm:p-8 rounded-[2rem] border-3 border-purple-300 dark:border-purple-500/45 bg-white/95 dark:bg-[#1B1F3B] atelier-surface space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-xl sm:text-2xl font-bold text-[#1E1B4B] dark:text-white">
                  Sticker & Relic Album
                </h2>
                <p className="text-sm font-semibold text-indigo-900/70 dark:text-indigo-200/80">
                  Dropped inside Mystery Chests & Lucky Wheel spins.
                </p>
              </div>
              <span className="font-mono text-sm font-bold text-purple-600 dark:text-purple-300 tabular-nums">
                {gamification.unlockedStickers.length} / {STICKERS_CATALOG.length} Collected
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
              {STICKERS_CATALOG.map((stk) => {
                const owned = gamification.unlockedStickers.includes(stk.id);
                return (
                  <div
                    key={stk.id}
                    className={`p-4 rounded-2xl border-2 space-y-2 ${
                      owned
                        ? stk.rarity === 'golden'
                          ? 'border-amber-400 bg-amber-50 dark:bg-amber-950/35'
                          : stk.rarity === 'epic'
                          ? 'border-purple-400 bg-purple-50 dark:bg-purple-950/35'
                          : 'border-sky-300 bg-sky-50 dark:bg-sky-950/35'
                        : 'border-indigo-950/10 dark:border-white/10 bg-zinc-50/70 dark:bg-[#13152A]/60 opacity-60'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-3xl">{owned ? stk.emoji : '❓'}</span>
                      <span className="text-xs font-extrabold uppercase text-indigo-900/60 dark:text-indigo-200/70">
                        {stk.rarity}
                      </span>
                    </div>
                    <div className="font-display text-sm font-bold text-[#1E1B4B] dark:text-white truncate">
                      {owned ? stk.name : 'Mystery Relic'}
                    </div>
                    <div className="text-xs font-semibold text-indigo-900/65 dark:text-indigo-200/75 leading-snug">
                      {owned ? stk.description : `${stk.domain} Chest Drop`}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Avatar Frames, Card Skins & Player Titles */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Avatar Frames */}
            <section className="p-6 rounded-[2rem] border-3 border-sky-300 dark:border-sky-500/45 bg-white/95 dark:bg-[#1B1F3B] atelier-surface space-y-4">
              <h3 className="font-display text-xl font-bold text-[#1E1B4B] dark:text-white">
                Avatar Frames
              </h3>
              <div className="space-y-3">
                {AVATAR_FRAMES.map((frame) => {
                  const unlocked = gamification.unlockedFrames.includes(frame.id);
                  const equipped = gamification.equippedFrame === frame.id;
                  return (
                    <button
                      key={frame.id}
                      type="button"
                      disabled={!unlocked}
                      onClick={() => {
                        onHapticTap();
                        onEquipFrame(frame.id);
                      }}
                      className={`w-full p-3.5 rounded-2xl border-2 flex items-center justify-between gap-3 text-left transition-all cursor-pointer disabled:opacity-55 disabled:cursor-default ${
                        equipped
                          ? 'border-amber-400 bg-amber-50 dark:bg-amber-950/35'
                          : 'border-indigo-950/10 dark:border-white/10 hover:border-sky-400'
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <img
                          src={getAvatarImage(profile.avatarId)}
                          alt={frame.name}
                          className={`w-10 h-10 rounded-xl object-cover shrink-0 ${frame.ringClass}`}
                        />
                        <div className="min-w-0">
                          <div className="font-display text-sm font-bold text-[#1E1B4B] dark:text-white truncate">
                            {frame.name}
                          </div>
                          <div className="text-xs font-semibold text-indigo-900/65 dark:text-indigo-200/75 truncate">
                            {frame.unlockHint}
                          </div>
                        </div>
                      </div>
                      {equipped ? (
                        <Check className="w-5 h-5 text-emerald-600 shrink-0 stroke-[3]" />
                      ) : !unlocked ? (
                        <Lock className="w-4 h-4 text-zinc-400 shrink-0" />
                      ) : null}
                    </button>
                  );
                })}
              </div>
            </section>

            {/* Quiz Card Skins */}
            <section className="p-6 rounded-[2rem] border-3 border-emerald-300 dark:border-emerald-500/45 bg-white/95 dark:bg-[#1B1F3B] atelier-surface space-y-4">
              <h3 className="font-display text-xl font-bold text-[#1E1B4B] dark:text-white">
                Quiz Card Skins
              </h3>
              <div className="space-y-3">
                {CARD_SKINS.map((skin) => {
                  const unlocked = gamification.unlockedCardSkins.includes(skin.id);
                  const equipped = gamification.equippedCardSkin === skin.id;
                  return (
                    <button
                      key={skin.id}
                      type="button"
                      disabled={!unlocked}
                      onClick={() => {
                        onHapticTap();
                        onEquipCardSkin(skin.id);
                      }}
                      className={`w-full p-3.5 rounded-2xl border-2 flex items-center justify-between gap-3 text-left transition-all cursor-pointer disabled:opacity-55 disabled:cursor-default ${
                        equipped
                          ? 'border-amber-400 bg-amber-50 dark:bg-amber-950/35'
                          : 'border-indigo-950/10 dark:border-white/10 hover:border-emerald-400'
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className={`w-10 h-10 rounded-xl bg-gradient-to-br ${skin.previewSwatch} border-2 border-white shadow-xs shrink-0`} />
                        <div className="min-w-0">
                          <div className="font-display text-sm font-bold text-[#1E1B4B] dark:text-white truncate">
                            {skin.name}
                          </div>
                          <div className="text-xs font-semibold text-indigo-900/65 dark:text-indigo-200/75 truncate">
                            {skin.unlockHint}
                          </div>
                        </div>
                      </div>
                      {equipped ? (
                        <Check className="w-5 h-5 text-emerald-600 shrink-0 stroke-[3]" />
                      ) : !unlocked ? (
                        <Lock className="w-4 h-4 text-zinc-400 shrink-0" />
                      ) : null}
                    </button>
                  );
                })}
              </div>
            </section>

            {/* Player Titles */}
            <section className="p-6 rounded-[2rem] border-3 border-orange-300 dark:border-orange-500/45 bg-white/95 dark:bg-[#1B1F3B] atelier-surface space-y-4">
              <h3 className="font-display text-xl font-bold text-[#1E1B4B] dark:text-white">
                Explorer Titles
              </h3>
              <div className="space-y-2.5">
                {PLAYER_TITLES.map((t) => {
                  const unlocked = gamification.unlockedTitles.includes(t.id);
                  const equipped = gamification.equippedTitle === t.id;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      disabled={!unlocked}
                      onClick={() => {
                        onHapticTap();
                        onEquipTitle(t.id);
                      }}
                      className={`w-full p-3.5 rounded-2xl border-2 flex items-center justify-between gap-3 text-left transition-all cursor-pointer disabled:opacity-55 disabled:cursor-default ${
                        equipped
                          ? 'border-amber-400 bg-amber-50 dark:bg-amber-950/35'
                          : 'border-indigo-950/10 dark:border-white/10 hover:border-orange-400'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="font-display text-sm font-bold text-[#1E1B4B] dark:text-white truncate">
                          {t.label}
                        </div>
                        <div className="text-xs font-semibold text-indigo-900/65 dark:text-indigo-200/75 truncate">
                          {t.unlockHint}
                        </div>
                      </div>
                      {equipped ? (
                        <Check className="w-5 h-5 text-emerald-600 shrink-0 stroke-[3]" />
                      ) : !unlocked ? (
                        <Lock className="w-4 h-4 text-zinc-400 shrink-0" />
                      ) : null}
                    </button>
                  );
                })}
              </div>
            </section>
          </div>
        </div>
      )}

      {/* TAB 4: "DID YOU KNOW?" MASTERY FACT VAULT */}
      {activeTab === 'facts' && (
        <section className="p-6 sm:p-8 rounded-[2rem] border-3 border-sky-300 dark:border-sky-500/45 bg-white/95 dark:bg-[#1B1F3B] atelier-surface space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="space-y-1">
              <h2 className="font-display text-xl sm:text-2xl font-bold text-[#1E1B4B] dark:text-white">
                Did You Know? Encyclopedia Vault
              </h2>
              <p className="text-sm font-semibold text-indigo-900/70 dark:text-indigo-200/80">
                Answering Hard or Milestone questions right unlocks permanent collectible fact cards here.
              </p>
            </div>
            <span className="font-mono text-sm font-bold text-sky-600 dark:text-sky-300 tabular-nums">
              {gamification.unlockedFacts.length} Cards Unlocked
            </span>
          </div>

          {factDomains.length > 1 && (
            <div className="flex flex-wrap gap-2">
              {factDomains.map((dom) => (
                <button
                  key={dom}
                  type="button"
                  onClick={() => {
                    onHapticTap();
                    setFactDomainFilter(dom);
                  }}
                  className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition-colors cursor-pointer ${
                    factDomainFilter === dom
                      ? 'bg-sky-500 text-white'
                      : 'bg-sky-50 dark:bg-[#13152A] text-indigo-900/75 dark:text-indigo-200/80'
                  }`}
                >
                  {dom === 'all' ? 'All Subjects' : dom}
                </button>
              ))}
            </div>
          )}

          {visibleFacts.length === 0 ? (
            <div className="p-10 rounded-3xl border-2 border-dashed border-sky-300 dark:border-white/15 text-center space-y-2">
              <BookOpen className="w-10 h-10 text-sky-400 mx-auto" />
              <div className="font-display text-lg font-bold text-[#1E1B4B] dark:text-white">
                No Fact Cards Unlocked Yet!
              </div>
              <p className="text-sm font-semibold text-indigo-900/65 dark:text-indigo-200/75 max-w-md mx-auto">
                Play Adventure levels or Sudden Death and answer Hard questions right to build your personal encyclopedia.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {visibleFacts.map((fact) => (
                <div
                  key={fact.cardId}
                  className="p-5 rounded-2xl border-2 border-sky-200 dark:border-white/15 bg-sky-50/50 dark:bg-[#13152A] space-y-2.5"
                >
                  <div className="flex items-center justify-between gap-2 text-xs font-extrabold uppercase text-sky-600 dark:text-sky-300">
                    <span>{fact.domainLabel}</span>
                    <span className="font-mono text-indigo-900/50 dark:text-indigo-200/50">
                      {new Date(fact.unlockedAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                    </span>
                  </div>
                  <div className="font-display text-base font-bold text-[#1E1B4B] dark:text-white leading-snug">
                    {fact.prompt}
                  </div>
                  <div className="text-sm font-bold text-emerald-700 dark:text-emerald-300">
                    Answer: {fact.answer}
                  </div>
                  <p className="text-sm font-semibold text-indigo-900/75 dark:text-indigo-200/80 leading-relaxed">
                    {fact.explanation}
                  </p>
                </div>
              ))}
            </div>
          )}
        </section>
      )}
    </motion.div>
  );
};
