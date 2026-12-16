import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'motion/react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  Award,
  BookOpen,
  Check,
  Compass,
  Crown,
  Flame,
  Lock,
  Play,
  Sparkles,
  Star,
} from 'lucide-react';
import {
  LEVELS_PER_TIER,
  RANK_TIERS,
  RoadmapLevelInfo,
  TOTAL_ROADMAP_LEVELS,
  getLevelInfo,
  getTierForLevel,
} from '../data/roadmapLevels';
import { SUBJECT_DOMAINS } from '../data/questionBank';
import { AvatarId } from '../types/study';
import { CARTOON_ASSETS, getAvatarImage } from '../assets/cartoonAssets';

interface GoldenRoadmapProps {
  currentLevel: number;
  initialWindowLevel?: number | null;
  selectedTopics: string[];
  avatarId?: AvatarId;
  levelStars: Record<number, 1 | 2 | 3>;
  onOpenTopicPicker: () => void;
  onSelectLevel: (levelInfo: RoadmapLevelInfo) => void;
  onBack: () => void;
  onHapticTap: () => void;
}

const SVG_W = 600;
const CENTER_X = 300;
const BEND_AMP = 114;
const ROW_H = 112;
const TOP_PAD = 84;
const BOTTOM_PAD = 104;
const OVERSCAN = 6;

// Browser DOM max height is ~15M-33M px; window 1.2 Billion levels into 2,000-level scrollable sectors (~224,000px each)
const SECTOR_SIZE = 2000;
const TOTAL_SECTORS = Math.ceil(TOTAL_ROADMAP_LEVELS / SECTOR_SIZE);

function getSectorStart(level: number): number {
  const safe = Math.max(1, Math.min(TOTAL_ROADMAP_LEVELS, Math.floor(level)));
  return Math.floor((safe - 1) / SECTOR_SIZE) * SECTOR_SIZE + 1;
}

function getLevelX(levelNum: number): number {
  return CENTER_X + Math.sin((levelNum - 1) * 0.86) * BEND_AMP;
}

function getLevelYInSector(levelNum: number, sectorStart: number): number {
  return TOP_PAD + (levelNum - sectorStart) * ROW_H;
}

export const GoldenRoadmap: React.FC<GoldenRoadmapProps> = ({
  currentLevel,
  initialWindowLevel,
  selectedTopics,
  avatarId,
  levelStars,
  onOpenTopicPicker,
  onSelectLevel,
  onBack,
  onHapticTap,
}) => {
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const initialAnchor = initialWindowLevel ?? currentLevel;

  const [sectorStart, setSectorStart] = useState<number>(() => getSectorStart(initialAnchor));
  const [scrollTop, setScrollTop] = useState(0);
  const [viewportH, setViewportH] = useState(600);
  const [lockedNoticeLevel, setLockedNoticeLevel] = useState<number | null>(null);
  const [jumpInput, setJumpInput] = useState('');

  const sectorEnd = Math.min(TOTAL_ROADMAP_LEVELS, sectorStart + SECTOR_SIZE - 1);
  const sectorCount = sectorEnd - sectorStart + 1;
  const sectorCanvasH = TOP_PAD + Math.max(0, sectorCount - 1) * ROW_H + BOTTOM_PAD;
  const currentSectorIdx = Math.floor((sectorStart - 1) / SECTOR_SIZE);

  const currentLevelInfo = useMemo(() => getLevelInfo(currentLevel), [currentLevel]);
  const avatarSrc = getAvatarImage(avatarId);

  const topicLabel = useMemo(() => {
    if (selectedTopics.length === 0 || selectedTopics.length >= SUBJECT_DOMAINS.length) {
      return 'All 8 Topics';
    }
    if (selectedTopics.length === 1) {
      return SUBJECT_DOMAINS.find((d) => d.id === selectedTopics[0])?.label || selectedTopics[0];
    }
    return `${selectedTopics.length} Topics`;
  }, [selectedTopics]);

  // Direct scroll & sector locator for ANY level from 1 to 1,200,000,000
  const pendingAnchorRef = useRef<{ level: number; smooth: boolean } | null>({
    level: initialAnchor,
    smooth: false,
  });

  const navigateToLevel = useCallback(
    (targetLevel: number, smooth = true) => {
      const safe = Math.max(1, Math.min(TOTAL_ROADMAP_LEVELS, Math.floor(targetLevel)));
      const targetSector = getSectorStart(safe);

      if (targetSector !== sectorStart) {
        pendingAnchorRef.current = { level: safe, smooth: false };
        setSectorStart(targetSector);
        return;
      }

      const container = scrollContainerRef.current;
      if (!container) {
        pendingAnchorRef.current = { level: safe, smooth };
        return;
      }

      const y = getLevelYInSector(safe, targetSector);
      const h = container.clientHeight || viewportH;
      const top = Math.max(0, y - h * 0.48);
      container.scrollTo({ top, behavior: smooth ? 'smooth' : 'auto' });
      setScrollTop(top);
    },
    [sectorStart, viewportH]
  );

  // Sync if initialWindowLevel or currentLevel updates externally
  useEffect(() => {
    const anchor = initialWindowLevel ?? currentLevel;
    navigateToLevel(anchor, false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialWindowLevel]);

  // Apply scroll positioning once the target sector mounts
  useEffect(() => {
    const container = scrollContainerRef.current;
    if (!container) return;

    const updateSize = () => setViewportH(container.clientHeight || 600);
    updateSize();

    const pending = pendingAnchorRef.current;
    if (pending && getSectorStart(pending.level) === sectorStart) {
      const raf = requestAnimationFrame(() => {
        updateSize();
        const y = getLevelYInSector(pending.level, sectorStart);
        const h = container.clientHeight || 600;
        const top = Math.max(0, y - h * 0.48);
        container.scrollTo({ top, behavior: pending.smooth ? 'smooth' : 'auto' });
        setScrollTop(top);
        pendingAnchorRef.current = null;
      });
      const ro = new ResizeObserver(updateSize);
      ro.observe(container);
      return () => {
        cancelAnimationFrame(raf);
        ro.disconnect();
      };
    }

    const ro = new ResizeObserver(updateSize);
    ro.observe(container);
    return () => ro.disconnect();
  }, [sectorStart]);

  const handleScroll = useCallback((e: React.UIEvent<HTMLDivElement>) => {
    setScrollTop(e.currentTarget.scrollTop);
  }, []);

  const { visibleStart, visibleEnd, visibleLevels } = useMemo(() => {
    const rawRelStart = Math.floor((scrollTop - TOP_PAD) / ROW_H) - OVERSCAN;
    const rawRelEnd = Math.ceil((scrollTop + viewportH - TOP_PAD) / ROW_H) + OVERSCAN;
    const s = Math.max(sectorStart, sectorStart + rawRelStart);
    const e = Math.min(sectorEnd, Math.max(s, sectorStart + rawRelEnd));

    const arr: RoadmapLevelInfo[] = [];
    for (let lvl = s; lvl <= e; lvl++) {
      arr.push(getLevelInfo(lvl));
    }
    return { visibleStart: s, visibleEnd: e, visibleLevels: arr };
  }, [scrollTop, sectorEnd, sectorStart, viewportH]);

  const centerViewportLevel = useMemo(() => {
    const centerY = scrollTop + viewportH * 0.5;
    const approx = sectorStart + Math.round((centerY - TOP_PAD) / ROW_H);
    return Math.max(sectorStart, Math.min(sectorEnd, approx));
  }, [scrollTop, sectorEnd, sectorStart, viewportH]);

  const centerLevelInfo = useMemo(() => getLevelInfo(centerViewportLevel), [centerViewportLevel]);
  const centerTier = useMemo(() => getTierForLevel(centerViewportLevel), [centerViewportLevel]);

  const isOffCurrentLevel = Math.abs(centerViewportLevel - currentLevel) >= 4;

  const sliceTopY = Math.max(0, getLevelYInSector(visibleStart, sectorStart) - ROW_H * 0.5);
  const sliceBottomY = Math.min(sectorCanvasH, getLevelYInSector(visibleEnd, sectorStart) + ROW_H * 0.5);
  const sliceH = Math.max(ROW_H, sliceBottomY - sliceTopY);

  const { fullPathD, unlockedPathD } = useMemo(() => {
    if (visibleLevels.length === 0) return { fullPathD: '', unlockedPathD: '' };

    const buildSegment = (fromLevel: number, toLevel: number): string => {
      if (toLevel < fromLevel) return '';
      const pts: Array<{ level: number; x: number; y: number }> = [];
      for (let lvl = fromLevel; lvl <= toLevel; lvl++) {
        pts.push({
          level: lvl,
          x: getLevelX(lvl),
          y: getLevelYInSector(lvl, sectorStart) - sliceTopY,
        });
      }

      let d = '';
      if (fromLevel > sectorStart) {
        const prevX = getLevelX(fromLevel - 1);
        const prevY = getLevelYInSector(fromLevel - 1, sectorStart) - sliceTopY;
        const first = pts[0];
        const midX = (prevX + first.x) / 2;
        const midY = (prevY + first.y) / 2;
        d += `M ${midX.toFixed(1)} ${midY.toFixed(1)} C ${midX.toFixed(1)} ${((midY + first.y) / 2).toFixed(1)}, ${first.x.toFixed(1)} ${((midY + first.y) / 2).toFixed(1)}, ${first.x.toFixed(1)} ${first.y.toFixed(1)}`;
      } else {
        d += `M ${pts[0].x.toFixed(1)} ${Math.max(14, pts[0].y - 36).toFixed(1)} L ${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)}`;
      }

      for (let i = 0; i < pts.length - 1; i++) {
        const a = pts[i];
        const b = pts[i + 1];
        const midY = (a.y + b.y) / 2;
        d += ` C ${a.x.toFixed(1)} ${midY.toFixed(1)}, ${b.x.toFixed(1)} ${midY.toFixed(1)}, ${b.x.toFixed(1)} ${b.y.toFixed(1)}`;
      }

      const last = pts[pts.length - 1];
      if (toLevel < sectorEnd) {
        const nextX = getLevelX(toLevel + 1);
        const nextY = getLevelYInSector(toLevel + 1, sectorStart) - sliceTopY;
        const midX = (last.x + nextX) / 2;
        const midY = (last.y + nextY) / 2;
        d += ` C ${last.x.toFixed(1)} ${((last.y + midY) / 2).toFixed(1)}, ${midX.toFixed(1)} ${((last.y + midY) / 2).toFixed(1)}, ${midX.toFixed(1)} ${midY.toFixed(1)}`;
      } else {
        d += ` L ${last.x.toFixed(1)} ${(last.y + 32).toFixed(1)}`;
      }

      return d;
    };

    const full = buildSegment(visibleStart, visibleEnd);
    const unlockedEnd = Math.min(visibleEnd, currentLevel);
    const unlocked = unlockedEnd >= visibleStart ? buildSegment(visibleStart, unlockedEnd) : '';

    return { fullPathD: full, unlockedPathD: unlocked };
  }, [currentLevel, sectorEnd, sectorStart, sliceTopY, visibleEnd, visibleLevels.length, visibleStart]);

  const handleJumpSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = jumpInput.replace(/[,\s_]/g, '');
    const parsed = parseInt(cleaned, 10);
    if (!Number.isNaN(parsed) && parsed >= 1) {
      onHapticTap();
      setLockedNoticeLevel(null);
      navigateToLevel(Math.min(TOTAL_ROADMAP_LEVELS, parsed), false);
      setJumpInput('');
    }
  };

  return (
    <motion.section
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
      aria-labelledby="roadmap-heading"
      className="h-[calc(100dvh-1.5rem)] sm:h-[calc(100dvh-2.25rem)] flex flex-col gap-2.5 w-full max-w-4xl mx-auto"
    >
      {/* Top Bar */}
      <div className="shrink-0 flex flex-wrap items-center justify-between gap-2">
        <button
          onClick={() => {
            onHapticTap();
            onBack();
          }}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-2xl border-2 border-indigo-950/15 dark:border-white/15 bg-white dark:bg-[#1E2242] text-xs font-bold text-[#1E1B4B] dark:text-white hover:border-amber-400 transition-all cursor-pointer cartoon-btn-3d"
        >
          <ArrowLeft className="w-4 h-4" />
          Dashboard
        </button>

        <div className="hidden md:flex items-center gap-2.5">
          <img
            src={CARTOON_ASSETS.roadmapCastle}
            alt="QuizUp Castle"
            referrerPolicy="no-referrer"
            className="w-9 h-9 rounded-xl object-cover border-2 border-amber-300 shadow-xs"
          />
          <div>
            <h1
              id="roadmap-heading"
              className="font-display text-lg font-bold tracking-tight text-[#1E1B4B] dark:text-white leading-tight"
            >
              QuizUp Adventure Map
            </h1>
            <div className="text-[11px] font-bold text-indigo-900/65 dark:text-indigo-200/75 tabular-nums">
              {currentLevelInfo.realmName} · Lv {currentLevel.toLocaleString('en-US')} / 1,200,000,000
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => {
              onHapticTap();
              onOpenTopicPicker();
            }}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-bold rounded-2xl border-2 border-sky-300 dark:border-sky-500/45 bg-sky-50 dark:bg-sky-950/40 text-sky-800 dark:text-sky-200 hover:border-amber-400 transition-colors cursor-pointer"
          >
            <BookOpen className="w-3.5 h-3.5" />
            <span>{topicLabel}</span>
          </button>

          <motion.button
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.97 }}
            onClick={() => {
              onHapticTap();
              onSelectLevel(currentLevelInfo);
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-bold rounded-2xl bg-gradient-to-r from-amber-400 to-orange-400 text-[#1E1B4B] border-2 border-amber-500 cartoon-btn-3d cursor-pointer whitespace-nowrap"
          >
            <Play className="w-3.5 h-3.5 fill-current" />
            <span>Play Lv {currentLevel.toLocaleString('en-US')}</span>
          </motion.button>
        </div>
      </div>

      {/* 12 Cosmic Kingdoms Quick-Warp + 1.2B Level Jump Bar */}
      <div className="shrink-0 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2 px-3 py-2 rounded-2xl border-2 border-amber-200/90 dark:border-white/10 bg-white/90 dark:bg-[#1B1F3B]/90">
        <div className="flex items-center gap-1 overflow-x-auto no-scrollbar pb-0.5 sm:pb-0">
          {RANK_TIERS.map((tier, idx) => {
            const isViewing = idx === centerTier.tierIndex;
            const isUnlocked = currentLevel >= tier.startLevel;
            return (
              <button
                key={tier.id}
                type="button"
                onClick={() => {
                  onHapticTap();
                  setLockedNoticeLevel(null);
                  navigateToLevel(tier.startLevel, false);
                }}
                title={`${tier.name} · ${tier.realmName} (Lv ${tier.startLevel.toLocaleString('en-US')})`}
                className={`px-2.5 py-1 rounded-xl text-[11px] font-bold transition-all whitespace-nowrap cursor-pointer border ${
                  isViewing
                    ? `bg-gradient-to-r ${tier.badgeGradient} text-[#1E1B4B] border-white shadow-xs`
                    : isUnlocked
                    ? 'bg-emerald-50 dark:bg-emerald-950/35 border-emerald-200 dark:border-emerald-500/30 text-emerald-700 dark:text-emerald-300 hover:border-amber-400'
                    : 'bg-sky-50/70 dark:bg-white/5 border-transparent text-indigo-900/60 dark:text-indigo-200/60 hover:border-sky-300'
                }`}
              >
                {tier.name === 'Apex Legend' ? 'Apex' : tier.name === 'Grandmaster' ? 'Grand' : tier.name}
              </button>
            );
          })}
        </div>

        <form onSubmit={handleJumpSubmit} className="flex items-center gap-1.5 shrink-0">
          <input
            type="text"
            inputMode="numeric"
            value={jumpInput}
            onChange={(e) => setJumpInput(e.target.value)}
            placeholder="Jump Lv (1..1.2B)"
            className="w-32 px-2.5 py-1 text-xs font-mono font-bold rounded-xl border-2 border-sky-200 dark:border-white/15 bg-sky-50/60 dark:bg-[#13152A] text-[#1E1B4B] dark:text-white focus:outline-none focus:border-amber-400"
          />
          <button
            type="submit"
            className="px-2.5 py-1 text-[11px] font-bold rounded-xl bg-sky-500 text-white hover:bg-sky-600 transition-colors cursor-pointer"
          >
            Go
          </button>
        </form>
      </div>

      {/* Biome-Reactive 1.2-Billion-Level Virtualized Canvas */}
      <div
        className={`relative flex-1 min-h-0 rounded-[2rem] border-3 border-sky-300 dark:border-sky-500/40 bg-gradient-to-b ${centerTier.tier.skyTintLight} dark:bg-none dark:bg-[#171B36] bg-atelier-dots atelier-surface overflow-hidden transition-colors duration-500`}
      >
        {/* Soft Biome-Tinted Aura & Castle Watermark */}
        <svg
          viewBox="0 0 800 600"
          preserveAspectRatio="xMidYMid slice"
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 w-full h-full z-0"
        >
          <circle cx="400" cy="140" r="280" fill={centerTier.tier.accentHex} fillOpacity="0.14" />
          <circle cx="140" cy="480" r="190" fill={centerTier.tier.accentHex} fillOpacity="0.09" />
          <circle cx="680" cy="460" r="200" fill="#38BDF8" fillOpacity="0.1" />
        </svg>
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-8 flex justify-center opacity-15 dark:opacity-10 select-none z-0"
        >
          <img
            src={CARTOON_ASSETS.roadmapCastle}
            alt=""
            referrerPolicy="no-referrer"
            className="w-[340px] sm:w-[440px] rounded-3xl object-cover"
          />
        </div>

        {/* Live Kingdom & Altitude Floating Pill */}
        <div className="pointer-events-none absolute top-3.5 right-3.5 z-30 px-3.5 py-2 rounded-2xl bg-white/92 dark:bg-[#1E2242]/92 border-2 border-amber-200 dark:border-white/15 text-right shadow-sm">
          <div className="font-display text-xs sm:text-sm font-bold text-[#1E1B4B] dark:text-white">
            {centerTier.tier.realmName} · {centerLevelInfo.label}
          </div>
          <div className="font-mono text-[10px] font-bold text-indigo-900/65 dark:text-indigo-200/75 tabular-nums">
            Lv {centerViewportLevel.toLocaleString('en-US')} / {TOTAL_ROADMAP_LEVELS.toLocaleString('en-US')}
          </div>
        </div>

        {/* Locked Level Gentle Feedback Banner */}
        {lockedNoticeLevel !== null && (
          <div className="absolute top-3.5 left-3.5 z-30 flex items-center gap-3 px-4 py-2 rounded-2xl border-2 border-amber-400 bg-white/95 dark:bg-[#1E2242]/95 text-xs font-bold shadow-md">
            <span className="text-[#1E1B4B] dark:text-white tabular-nums">
              Lv {lockedNoticeLevel.toLocaleString('en-US')} unlocks in {(lockedNoticeLevel - currentLevel).toLocaleString('en-US')} levels!
            </span>
            <button
              type="button"
              onClick={() => {
                onHapticTap();
                setLockedNoticeLevel(null);
                navigateToLevel(currentLevel, true);
              }}
              className="text-amber-600 dark:text-amber-300 underline underline-offset-2 cursor-pointer"
            >
              Locate Lv {currentLevel.toLocaleString('en-US')}
            </button>
          </div>
        )}

        {/* Right-Edge Galactic Sector Scrubber (1 -> 1.2B Levels) */}
        <div className="hidden sm:flex flex-col items-center justify-between gap-1.5 absolute right-3 top-1/2 -translate-y-1/2 z-30 px-1.5 py-3 rounded-2xl bg-white/85 dark:bg-[#1E2242]/85 border-2 border-sky-200 dark:border-white/15 shadow-sm">
          <span className="font-mono text-[9px] font-bold text-sky-600 dark:text-sky-300">1</span>
          <input
            type="range"
            min={0}
            max={TOTAL_SECTORS - 1}
            value={currentSectorIdx}
            onChange={(e) => {
              const idx = Number(e.target.value);
              const target = idx * SECTOR_SIZE + 1;
              setLockedNoticeLevel(null);
              navigateToLevel(target, false);
            }}
            aria-label="Scroll across 1.2 billion levels"
            className="h-36 w-2 accent-amber-500 cursor-pointer"
            style={{ writingMode: 'vertical-lr' }}
          />
          <span className="font-mono text-[9px] font-bold text-amber-600 dark:text-amber-300">1.2B</span>
        </div>

        {/* Scrollable 2,000-Level Active Window Canvas */}
        <div
          ref={scrollContainerRef}
          onScroll={handleScroll}
          className="relative z-10 h-full w-full overflow-y-auto overflow-x-hidden atelier-scroll"
        >
          {/* Previous Sector Bridge */}
          {sectorStart > 1 && (
            <div className="flex justify-center pt-4 pb-1">
              <button
                type="button"
                onClick={() => {
                  onHapticTap();
                  navigateToLevel(Math.max(1, sectorStart - 1), false);
                }}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-2xl border-2 border-sky-300 dark:border-sky-500/40 bg-white/95 dark:bg-[#23274D] text-xs font-bold text-[#1E1B4B] dark:text-white hover:border-amber-400 transition-colors cursor-pointer shadow-xs"
              >
                <ArrowUp className="w-3.5 h-3.5 text-sky-500" />
                Earlier Levels ({Math.max(1, sectorStart - SECTOR_SIZE).toLocaleString('en-US')}–{(sectorStart - 1).toLocaleString('en-US')})
              </button>
            </div>
          )}

          <div
            className="relative w-full mx-auto"
            style={{ height: sectorCanvasH, maxWidth: `${SVG_W}px` }}
          >
            {/* Virtualized SVG Winding Adventure Path */}
            <svg
              viewBox={`0 0 ${SVG_W} ${sliceH}`}
              preserveAspectRatio="none"
              aria-hidden="true"
              style={{ top: sliceTopY, height: sliceH }}
              className="pointer-events-none absolute inset-x-0 w-full"
            >
              <defs>
                <linearGradient id="cartoonRoadLocked" x1="0%" y1="0%" x2="0%" y2="100%">
                  <stop offset="0%" stopColor="#93C5FD" stopOpacity="0.6" />
                  <stop offset="50%" stopColor="#A5B4FC" stopOpacity="0.7" />
                  <stop offset="100%" stopColor="#93C5FD" stopOpacity="0.6" />
                </linearGradient>
                <linearGradient id="cartoonRoadActive" x1="0%" y1="0%" x2="0%" y2="100%">
                  <stop offset="0%" stopColor="#F59E0B" />
                  <stop offset="50%" stopColor="#FBBF24" />
                  <stop offset="100%" stopColor="#34D399" />
                </linearGradient>
              </defs>

              <path
                d={fullPathD}
                fill="none"
                stroke="#FFFFFF"
                strokeOpacity="0.88"
                strokeWidth="20"
                strokeLinecap="round"
              />
              <path
                d={fullPathD}
                fill="none"
                stroke="url(#cartoonRoadLocked)"
                strokeWidth="10"
                strokeDasharray="10 10"
                strokeLinecap="round"
              />

              {unlockedPathD && (
                <path
                  d={unlockedPathD}
                  fill="none"
                  stroke="url(#cartoonRoadActive)"
                  strokeWidth="13"
                  strokeLinecap="round"
                />
              )}
            </svg>

            {/* Virtualized Level Stepping Stones */}
            {visibleLevels.map((item) => {
              const x = getLevelX(item.level);
              const y = getLevelYInSector(item.level, sectorStart);
              const leftPct = (x / SVG_W) * 100;

              const isCompleted = item.level < currentLevel;
              const isCurrent = item.level === currentLevel;
              const isLocked = item.level > currentLevel;
              const isMilestone = item.kind === 'milestone';
              const isIntense = item.kind === 'intense';
              const isMega = item.level % 1_000_000 === 0;
              const isTierStart = (item.level - 1) % LEVELS_PER_TIER === 0;
              const tierIdx = Math.floor((item.level - 1) / LEVELS_PER_TIER);
              const tierInfo = RANK_TIERS[tierIdx];
              const stars = levelStars[item.level] || 0;
              const placeLabelLeft = x > CENTER_X + 10;

              return (
                <React.Fragment key={item.level}>
                  {isTierStart && tierInfo && (
                    <div
                      style={{ top: y - 58 }}
                      className="pointer-events-none absolute inset-x-4 flex items-center gap-3 z-0"
                    >
                      <div className="flex-1 h-0.5 rounded-full bg-gradient-to-r from-transparent to-amber-400/75" />
                      <span className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full bg-amber-100 dark:bg-amber-950/75 border border-amber-300 dark:border-amber-500/45 font-display text-xs font-bold text-amber-800 dark:text-amber-300 whitespace-nowrap shadow-xs">
                        <Crown className="w-3.5 h-3.5" />
                        {tierInfo.name} Kingdom · {tierInfo.realmName}
                      </span>
                      <div className="flex-1 h-0.5 rounded-full bg-gradient-to-l from-transparent to-amber-400/75" />
                    </div>
                  )}

                  {/* Level Stepping Stone Node */}
                  <div
                    style={{ left: `${leftPct}%`, top: y }}
                    className="absolute -translate-x-1/2 -translate-y-1/2 z-10"
                  >
                    {isCurrent && (
                      <>
                        <motion.span
                          aria-hidden="true"
                          animate={{ scale: [1, 1.35, 1], opacity: [0.7, 0.15, 0.7] }}
                          transition={{ duration: 2.1, repeat: Infinity, ease: 'easeInOut' }}
                          className="pointer-events-none absolute -inset-3.5 rounded-full bg-amber-400/35 border-2 border-amber-400"
                        />
                        {/* Explorer Cartoon Avatar Pin Floating Above Current Level */}
                        <div className="pointer-events-none absolute -top-9 left-1/2 -translate-x-1/2 w-8 h-8 rounded-xl border-2 border-white shadow-md overflow-hidden bg-amber-100">
                          <img
                            src={avatarSrc}
                            alt="You are here"
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-cover"
                          />
                        </div>
                      </>
                    )}

                    <motion.button
                      whileHover={isLocked ? { scale: 1.06 } : { scale: 1.12 }}
                      whileTap={{ scale: 0.92 }}
                      onClick={() => {
                        onHapticTap();
                        if (isLocked) {
                          setLockedNoticeLevel(item.level);
                        } else {
                          setLockedNoticeLevel(null);
                          onSelectLevel(item);
                        }
                      }}
                      aria-label={`Level ${item.level}: ${item.label}${isLocked ? ' (Locked)' : ''}`}
                      className={`relative flex items-center justify-center rounded-full transition-all cursor-pointer cartoon-btn-3d ${
                        isCurrent
                          ? 'w-15 h-15 bg-gradient-to-b from-amber-300 to-orange-400 text-[#1E1B4B] border-3 border-white shadow-[0_0_24px_rgba(251,191,36,0.8)]'
                          : isCompleted
                          ? 'w-12 h-12 bg-gradient-to-b from-emerald-400 to-emerald-500 text-white border-2 border-white'
                          : isMega
                          ? 'w-14 h-14 bg-gradient-to-b from-purple-400 to-indigo-500 text-white border-2 border-amber-300'
                          : isMilestone
                          ? 'w-12 h-12 bg-amber-100 dark:bg-amber-950/60 text-amber-600 dark:text-amber-300 border-2 border-amber-400'
                          : isIntense
                          ? 'w-11 h-11 bg-rose-50 dark:bg-rose-950/40 text-rose-500 dark:text-rose-300 border-2 border-rose-300 dark:border-rose-500/40'
                          : 'w-10 h-10 bg-white/95 dark:bg-[#23274D] text-indigo-400 dark:text-indigo-300 border-2 border-sky-200 dark:border-white/15'
                      }`}
                    >
                      {isCompleted ? (
                        <Check className="w-5 h-5 stroke-[3]" />
                      ) : isCurrent ? (
                        <Play className="w-5 h-5 fill-current ml-0.5" />
                      ) : isMega ? (
                        <Crown className="w-5 h-5" />
                      ) : isMilestone ? (
                        <Award className="w-5 h-5" />
                      ) : isIntense ? (
                        <Flame className="w-4 h-4" />
                      ) : (
                        <Lock className="w-3.5 h-3.5 opacity-75" />
                      )}
                    </motion.button>

                    {/* Earned Stars Strip under Cleared Levels */}
                    {stars > 0 && (
                      <div className="pointer-events-none absolute -bottom-3.5 left-1/2 -translate-x-1/2 flex items-center gap-0.5 px-1.5 py-0.5 rounded-full bg-white/95 dark:bg-[#1E2242] border border-amber-300 shadow-xs">
                        {[1, 2, 3].map((s) => (
                          <Star
                            key={s}
                            className={`w-2.5 h-2.5 ${
                              s <= stars ? 'text-amber-400 fill-amber-400' : 'text-zinc-300 dark:text-zinc-600'
                            }`}
                          />
                        ))}
                      </div>
                    )}

                    {/* Node Label */}
                    <button
                      type="button"
                      onClick={() => {
                        onHapticTap();
                        if (isLocked) {
                          setLockedNoticeLevel(item.level);
                        } else {
                          setLockedNoticeLevel(null);
                          onSelectLevel(item);
                        }
                      }}
                      className={`absolute top-1/2 -translate-y-1/2 max-w-[125px] sm:max-w-[195px] cursor-pointer group ${
                        placeLabelLeft
                          ? 'right-full mr-3 sm:mr-4 text-right'
                          : 'left-full ml-3 sm:ml-4 text-left'
                      }`}
                    >
                      <div
                        className={`text-xs sm:text-sm font-display font-bold tracking-tight truncate ${
                          isCurrent
                            ? 'text-[#1E1B4B] dark:text-amber-300'
                            : isCompleted
                            ? 'text-emerald-700 dark:text-emerald-300'
                            : 'text-indigo-950/60 dark:text-indigo-200/65 group-hover:text-[#1E1B4B] dark:group-hover:text-white'
                        }`}
                      >
                        {item.label}
                      </div>
                      <div
                        className={`text-[10px] sm:text-[11px] font-bold tabular-nums truncate ${
                          isCurrent
                            ? 'text-orange-600 dark:text-amber-400'
                            : 'text-indigo-950/45 dark:text-indigo-200/45'
                        }`}
                      >
                        {isCurrent
                          ? `You are here · ${item.questionCount} Qs`
                          : `Lv ${item.level.toLocaleString('en-US')} · ${item.kindLabel}`}
                      </div>
                    </button>
                  </div>
                </React.Fragment>
              );
            })}
          </div>

          {/* Next Sector Bridge */}
          {sectorEnd < TOTAL_ROADMAP_LEVELS && (
            <div className="flex justify-center pt-1 pb-6">
              <button
                type="button"
                onClick={() => {
                  onHapticTap();
                  navigateToLevel(sectorEnd + 1, false);
                }}
                className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-2xl border-2 border-amber-300 dark:border-amber-500/40 bg-amber-50 dark:bg-[#23274D] text-xs font-bold text-[#1E1B4B] dark:text-white hover:border-amber-400 transition-colors cursor-pointer shadow-xs"
              >
                <Sparkles className="w-3.5 h-3.5 text-amber-500" />
                Explore Next 2,000 Levels ({(sectorEnd + 1).toLocaleString('en-US')}–{Math.min(TOTAL_ROADMAP_LEVELS, sectorEnd + SECTOR_SIZE).toLocaleString('en-US')})
                <ArrowDown className="w-3.5 h-3.5 text-amber-500" />
              </button>
            </div>
          )}
        </div>

        {/* Floating "Locate My Level" Compass Button */}
        {isOffCurrentLevel && (
          <motion.button
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 10 }}
            whileTap={{ scale: 0.96 }}
            onClick={() => {
              onHapticTap();
              setLockedNoticeLevel(null);
              navigateToLevel(currentLevel, true);
            }}
            className="absolute bottom-4 left-4 sm:left-auto sm:right-14 z-30 inline-flex items-center gap-2 px-4 py-2.5 text-xs font-bold rounded-2xl bg-gradient-to-r from-sky-400 to-indigo-500 text-white border-2 border-white shadow-lg cartoon-btn-3d cursor-pointer"
          >
            <Compass className="w-4 h-4" />
            Find My Level (Lv {currentLevel.toLocaleString('en-US')})
          </motion.button>
        )}
      </div>
    </motion.section>
  );
};
