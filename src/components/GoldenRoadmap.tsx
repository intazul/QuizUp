import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'motion/react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  Award,
  Check,
  Compass,
  Crown,
  Flame,
  Gift,
  Lock,
  Play,
  Sparkles,
  Star,
  Swords,
} from 'lucide-react';
import {
  LEVELS_PER_TIER,
  RANK_TIERS,
  RoadmapLevelInfo,
  TOTAL_ROADMAP_LEVELS,
  getLevelInfo,
  getTierForLevel,
} from '../data/roadmapLevels';
import { STAR_VAULT_MILESTONES, isBossLevel } from '../data/gamification';
import { AvatarId } from '../types/study';
import { CARTOON_ASSETS, getAvatarImage } from '../assets/cartoonAssets';

interface GoldenRoadmapProps {
  currentLevel: number;
  initialWindowLevel?: number | null;
  avatarId?: AvatarId;
  levelStars: Record<number, 1 | 2 | 3>;
  totalStars?: number;
  claimedStarVaults?: number[];
  claimedSecretIslands?: number[];
  onClaimStarVault?: (starsTarget: number) => void;
  onLaunchSecretIsland?: (islandIndex: number) => void;
  onSelectLevel: (levelInfo: RoadmapLevelInfo) => void;
  onBack: () => void;
  onHapticTap: () => void;
}

const SECRET_ISLAND_STAR_THRESHOLDS = [3, 9, 18, 30, 45, 65, 90, 120];

const SVG_W = 880;
const CENTER_X = 440;
const BEND_AMP = 175;
const ROW_H = 124;
const TOP_PAD = 92;
const BOTTOM_PAD = 112;
const OVERSCAN = 6;

// Browser DOM max height is ~15M-33M px; window 1.2 Billion levels into 2,000-level scrollable sectors (~248,000px each)
const SECTOR_SIZE = 2000;
const TOTAL_SECTORS = Math.ceil(TOTAL_ROADMAP_LEVELS / SECTOR_SIZE);

function getSectorStart(level: number): number {
  const safe = Math.max(1, Math.min(TOTAL_ROADMAP_LEVELS, Math.floor(level)));
  return Math.floor((safe - 1) / SECTOR_SIZE) * SECTOR_SIZE + 1;
}

function getLevelX(levelNum: number): number {
  return CENTER_X + Math.sin((levelNum - 1) * 0.82) * BEND_AMP;
}

function getLevelYInSector(levelNum: number, sectorStart: number): number {
  return TOP_PAD + (levelNum - sectorStart) * ROW_H;
}

type SceneryKind = 'mountain' | 'forest' | 'balloon' | 'cloud' | 'castle' | 'meadow';

function getSceneryForLevel(level: number): { kind: SceneryKind; side: 'left' | 'right'; variant: number } {
  const hash = Math.imul(level ^ 0x9e3779b9, 0x85ebca6b) >>> 0;
  const side: 'left' | 'right' = getLevelX(level) > CENTER_X ? 'left' : 'right';
  const kinds: SceneryKind[] = ['mountain', 'forest', 'balloon', 'mountain', 'meadow', 'cloud'];
  const kind: SceneryKind = level % 10 === 0 ? 'castle' : kinds[hash % kinds.length];
  return { kind, side, variant: (hash >>> 4) % 3 };
}

const RoadsideProp: React.FC<{
  kind: SceneryKind;
  x: number;
  y: number;
  variant: number;
  accentHex: string;
}> = ({ kind, x, y, variant, accentHex }) => {
  if (kind === 'mountain') {
    const scale = 0.92 + variant * 0.12;
    return (
      <g transform={`translate(${x.toFixed(1)}, ${y.toFixed(1)}) scale(${scale})`} opacity="0.95">
        {/* Soft Shadow Oval */}
        <ellipse cx="0" cy="34" rx="56" ry="10" fill="#1E1B4B" fillOpacity="0.08" />
        {/* Back Secondary Peak */}
        <path
          d="M -52 32 L -14 -24 L 22 32 Z"
          fill="#818CF8"
          stroke="#FFFFFF"
          strokeWidth="2.5"
          strokeLinejoin="round"
        />
        <path d="M -25 -8 L -14 -24 L -3 -8 L -10 -11 L -14 -6 L -19 -11 Z" fill="#FFFFFF" />
        {/* Main Snow-Capped Mountain */}
        <path
          d="M -22 32 L 18 -34 L 58 32 Z"
          fill="#6366F1"
          stroke="#FFFFFF"
          strokeWidth="2.5"
          strokeLinejoin="round"
        />
        <path d="M 3 -10 L 18 -34 L 33 -10 L 25 -14 L 18 -7 L 11 -14 Z" fill="#FFFFFF" />
        {/* Cute Pine Trees at Mountain Foot */}
        <path d="M -42 32 L -34 14 L -26 32 Z" fill="#34D399" stroke="#059669" strokeWidth="1.5" />
        <path d="M 36 32 L 45 12 L 54 32 Z" fill="#10B981" stroke="#047857" strokeWidth="1.5" />
      </g>
    );
  }

  if (kind === 'forest') {
    return (
      <g transform={`translate(${x.toFixed(1)}, ${y.toFixed(1)})`} opacity="0.95">
        <ellipse cx="0" cy="28" rx="44" ry="8" fill="#10B981" fillOpacity="0.16" />
        {/* Mint Lollipop Tree */}
        <rect x="-24" y="8" width="6" height="18" rx="3" fill="#B45309" />
        <circle cx="-21" cy="-2" r="16" fill="#34D399" stroke="#FFFFFF" strokeWidth="2.5" />
        <circle cx="-26" cy="-7" r="5" fill="#A7F3D0" fillOpacity="0.7" />
        {/* Coral Blossom Tree */}
        <rect x="8" y="10" width="6" height="16" rx="3" fill="#92400E" />
        <circle cx="11" cy="1" r="14" fill="#FB7185" stroke="#FFFFFF" strokeWidth="2.5" />
        <circle cx="7" cy="-3" r="4" fill="#FECDD3" fillOpacity="0.8" />
        {/* Little Pine */}
        <path d="M -8 26 L 0 4 L 8 26 Z" fill="#10B981" stroke="#FFFFFF" strokeWidth="2" />
      </g>
    );
  }

  if (kind === 'balloon') {
    const colors = ['#F59E0B', '#EC4899', '#38BDF8'];
    const fill = colors[variant % colors.length];
    return (
      <g transform={`translate(${x.toFixed(1)}, ${y.toFixed(1)})`} opacity="0.96">
        <line x1="-8" y1="6" x2="-5" y2="20" stroke="#94A3B8" strokeWidth="1.6" />
        <line x1="8" y1="6" x2="5" y2="20" stroke="#94A3B8" strokeWidth="1.6" />
        <rect x="-7" y="19" width="14" height="10" rx="3" fill="#D97706" stroke="#FFFFFF" strokeWidth="1.8" />
        <ellipse cx="0" cy="-10" rx="20" ry="23" fill={fill} stroke="#FFFFFF" strokeWidth="2.8" />
        <ellipse cx="0" cy="-10" rx="8" ry="22" fill="#FEF3C7" fillOpacity="0.55" />
      </g>
    );
  }

  if (kind === 'castle') {
    return (
      <g transform={`translate(${x.toFixed(1)}, ${y.toFixed(1)})`} opacity="0.96">
        <ellipse cx="0" cy="30" rx="48" ry="9" fill="#1E1B4B" fillOpacity="0.1" />
        <rect x="-26" y="-4" width="52" height="32" rx="4" fill="#FDE68A" stroke="#FFFFFF" strokeWidth="2.5" />
        <rect x="-32" y="-14" width="14" height="42" rx="3" fill="#FBBF24" stroke="#FFFFFF" strokeWidth="2.2" />
        <rect x="18" y="-14" width="14" height="42" rx="3" fill="#FBBF24" stroke="#FFFFFF" strokeWidth="2.2" />
        <path d="M -34 -14 L -25 -30 L -16 -14 Z" fill="#FB7185" stroke="#FFFFFF" strokeWidth="2" />
        <path d="M 16 -14 L 25 -30 L 34 -14 Z" fill="#FB7185" stroke="#FFFFFF" strokeWidth="2" />
        <path d="M -8 28 L -8 12 A 8 8 0 0 1 8 12 L 8 28 Z" fill="#92400E" />
        <circle cx="0" cy="-14" r="7" fill={accentHex} stroke="#FFFFFF" strokeWidth="2" />
      </g>
    );
  }

  if (kind === 'meadow') {
    return (
      <g transform={`translate(${x.toFixed(1)}, ${y.toFixed(1)})`} opacity="0.95">
        <ellipse cx="0" cy="18" rx="36" ry="12" fill="#86EFAC" stroke="#FFFFFF" strokeWidth="2" />
        {/* Toadstool Mushroom */}
        <rect x="-18" y="4" width="7" height="12" rx="3" fill="#FEF3C7" />
        <path d="M -27 6 C -27 -8, -3 -8, -3 6 Z" fill="#F43F5E" stroke="#FFFFFF" strokeWidth="2" />
        <circle cx="-19" cy="-1" r="2.2" fill="#FFFFFF" />
        <circle cx="-11" cy="1" r="1.8" fill="#FFFFFF" />
        {/* Cheerful Flowers */}
        <circle cx="14" cy="10" r="5" fill="#FBBF24" stroke="#FFFFFF" strokeWidth="1.5" />
        <circle cx="24" cy="15" r="4" fill="#38BDF8" stroke="#FFFFFF" strokeWidth="1.5" />
      </g>
    );
  }

  // Fluffy Storybook Cloud
  return (
    <g transform={`translate(${x.toFixed(1)}, ${y.toFixed(1)})`} opacity="0.9">
      <path
        d="M -32 10 A 14 14 0 0 1 -20 -14 A 18 18 0 0 1 16 -12 A 13 13 0 0 1 28 10 Z"
        fill="#FFFFFF"
        fillOpacity="0.92"
        stroke="#BAE6FD"
        strokeWidth="2.5"
      />
    </g>
  );
};

export const GoldenRoadmap: React.FC<GoldenRoadmapProps> = ({
  currentLevel,
  initialWindowLevel,
  avatarId,
  levelStars,
  totalStars,
  claimedStarVaults = [],
  claimedSecretIslands = [],
  onClaimStarVault,
  onLaunchSecretIsland,
  onSelectLevel,
  onBack,
  onHapticTap,
}) => {
  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const initialAnchor = initialWindowLevel ?? currentLevel;

  const [sectorStart, setSectorStart] = useState<number>(() => getSectorStart(initialAnchor));
  const [scrollTop, setScrollTop] = useState(0);
  const [viewportH, setViewportH] = useState(640);
  const [lockedNoticeLevel, setLockedNoticeLevel] = useState<number | null>(null);

  const sectorEnd = Math.min(TOTAL_ROADMAP_LEVELS, sectorStart + SECTOR_SIZE - 1);
  const sectorCount = sectorEnd - sectorStart + 1;
  const sectorCanvasH = TOP_PAD + Math.max(0, sectorCount - 1) * ROW_H + BOTTOM_PAD;
  const currentSectorIdx = Math.floor((sectorStart - 1) / SECTOR_SIZE);

  const currentLevelInfo = useMemo(() => getLevelInfo(currentLevel), [currentLevel]);
  const avatarSrc = getAvatarImage(avatarId);

  const earnedStarsCount = useMemo(
    () => totalStars ?? Object.values(levelStars).reduce((sum, s) => sum + s, 0),
    [levelStars, totalStars]
  );

  const claimableVault = useMemo(
    () =>
      STAR_VAULT_MILESTONES.find(
        (v) => earnedStarsCount >= v.stars && !claimedStarVaults.includes(v.stars)
      ) ?? null,
    [claimedStarVaults, earnedStarsCount]
  );

  const availableSecretIsland = useMemo(() => {
    for (let idx = 0; idx < SECRET_ISLAND_STAR_THRESHOLDS.length; idx++) {
      const islandNum = idx + 1;
      if (
        earnedStarsCount >= SECRET_ISLAND_STAR_THRESHOLDS[idx] &&
        !claimedSecretIslands.includes(islandNum)
      ) {
        return islandNum;
      }
    }
    return null;
  }, [claimedSecretIslands, earnedStarsCount]);

  const starsByTierIndex = useMemo(() => {
    const map: Record<number, number> = {};
    for (const [lvlStr, st] of Object.entries(levelStars)) {
      const lvlNum = Number(lvlStr);
      if (!Number.isFinite(lvlNum) || lvlNum < 1) continue;
      const tIdx = Math.floor((lvlNum - 1) / LEVELS_PER_TIER);
      map[tIdx] = (map[tIdx] || 0) + st;
    }
    return map;
  }, [levelStars]);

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

  // Sync if initialWindowLevel updates externally
  useEffect(() => {
    const anchor = initialWindowLevel ?? currentLevel;
    navigateToLevel(anchor, false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialWindowLevel]);

  // Apply scroll positioning once the target sector mounts
  useEffect(() => {
    const container = scrollContainerRef.current;
    if (!container) return;

    const updateSize = () => setViewportH(container.clientHeight || 640);
    updateSize();

    const pending = pendingAnchorRef.current;
    if (pending && getSectorStart(pending.level) === sectorStart) {
      const raf = requestAnimationFrame(() => {
        updateSize();
        const y = getLevelYInSector(pending.level, sectorStart);
        const h = container.clientHeight || 640;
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
        d += `M ${pts[0].x.toFixed(1)} ${Math.max(14, pts[0].y - 38).toFixed(1)} L ${pts[0].x.toFixed(1)} ${pts[0].y.toFixed(1)}`;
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
        d += ` L ${last.x.toFixed(1)} ${(last.y + 34).toFixed(1)}`;
      }

      return d;
    };

    const full = buildSegment(visibleStart, visibleEnd);
    const unlockedEnd = Math.min(visibleEnd, currentLevel);
    const unlocked = unlockedEnd >= visibleStart ? buildSegment(visibleStart, unlockedEnd) : '';

    return { fullPathD: full, unlockedPathD: unlocked };
  }, [currentLevel, sectorEnd, sectorStart, sliceTopY, visibleEnd, visibleLevels.length, visibleStart]);

  const roadsideProps = useMemo(() => {
    return visibleLevels.map((item) => {
      const nodeX = getLevelX(item.level);
      const y = getLevelYInSector(item.level, sectorStart) - sliceTopY;
      const scenery = getSceneryForLevel(item.level);
      // Place props on the far open side away from the node & its label
      const propX =
        nodeX > CENTER_X
          ? Math.max(82, nodeX - 285)
          : Math.min(SVG_W - 82, nodeX + 285);
      return {
        level: item.level,
        x: propX,
        y,
        ...scenery,
      };
    });
  }, [sectorStart, sliceTopY, visibleLevels]);

  return (
    <motion.section
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
      aria-label="QuizUp Adventure Map"
      className="h-[calc(100dvh-0.75rem)] sm:h-[calc(100dvh-1rem)] flex flex-col gap-2 w-full max-w-7xl mx-auto"
    >
      {/* Clean Spacious Top Bar */}
      <div className="shrink-0 flex flex-wrap items-center justify-between gap-2.5 px-1 py-0.5">
        <button
          onClick={() => {
            onHapticTap();
            onBack();
          }}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl border-2 border-indigo-950/15 dark:border-white/15 bg-white dark:bg-[#1E2242] text-sm font-bold text-[#1E1B4B] dark:text-white hover:border-amber-400 transition-all cursor-pointer cartoon-btn-3d whitespace-nowrap shrink-0"
        >
          <ArrowLeft className="w-4 h-4" />
          Dashboard
        </button>

        {/* Star Vault & Secret Island Strip */}
        <div className="flex flex-wrap items-center justify-center gap-2">
          {claimableVault && onClaimStarVault && (
            <motion.button
              type="button"
              whileHover={{ scale: 1.04 }}
              whileTap={{ scale: 0.96 }}
              onClick={() => {
                onHapticTap();
                onClaimStarVault(claimableVault.stars);
              }}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-2xl bg-gradient-to-r from-emerald-400 to-teal-500 text-white border-2 border-emerald-600 text-xs sm:text-sm font-bold cartoon-btn-3d cursor-pointer whitespace-nowrap"
            >
              <Gift className="w-4 h-4" />
              Open {claimableVault.stars}★ Vault!
            </motion.button>
          )}

          {availableSecretIsland !== null && onLaunchSecretIsland && (
            <motion.button
              type="button"
              whileHover={{ scale: 1.04 }}
              whileTap={{ scale: 0.96 }}
              onClick={() => {
                onHapticTap();
                onLaunchSecretIsland(availableSecretIsland);
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-2xl bg-gradient-to-r from-purple-500 to-indigo-500 text-white border-2 border-purple-700 text-xs sm:text-sm font-bold cartoon-btn-3d cursor-pointer whitespace-nowrap"
            >
              <Sparkles className="w-4 h-4" />
              Secret Island #{availableSecretIsland}!
            </motion.button>
          )}
        </div>

        <div className="flex items-center gap-2">
          <motion.button
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.97 }}
            onClick={() => {
              onHapticTap();
              onSelectLevel(currentLevelInfo);
            }}
            className="inline-flex items-center gap-2 px-4 sm:px-5 py-2.5 text-sm font-bold rounded-2xl bg-gradient-to-r from-amber-400 to-orange-400 text-[#1E1B4B] border-2 border-amber-500 cartoon-btn-3d cursor-pointer whitespace-nowrap shrink-0"
          >
            <Play className="w-4 h-4 fill-current" />
            <span>Play Lv {currentLevel.toLocaleString('en-US')}</span>
          </motion.button>
        </div>
      </div>

      {/* Expansive Kid-Friendly Mountain & Storybook Adventure Map Canvas */}
      <div
        className={`relative flex-1 min-h-0 rounded-[2rem] border-3 border-sky-300 dark:border-sky-500/40 bg-gradient-to-b ${centerTier.tier.skyTintLight} dark:bg-none dark:bg-[#171B36] atelier-surface overflow-hidden transition-colors duration-500`}
      >
        {/* Fixed Scenic Backdrop: Sunny Rainbow, Clouds, Rolling Mountains & Castle Silhouette */}
        <svg
          viewBox="0 0 1200 720"
          preserveAspectRatio="xMidYMid slice"
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 w-full h-full z-0"
        >
          <defs>
            <linearGradient id="backdropSkyGlow" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#38BDF8" stopOpacity="0.18" />
              <stop offset="60%" stopColor={centerTier.tier.accentHex} stopOpacity="0.1" />
              <stop offset="100%" stopColor="#34D399" stopOpacity="0.14" />
            </linearGradient>
            <linearGradient id="farMountainGrad" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#818CF8" stopOpacity="0.28" />
              <stop offset="100%" stopColor="#C7D2FE" stopOpacity="0.06" />
            </linearGradient>
            <linearGradient id="nearMountainGrad" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#34D399" stopOpacity="0.26" />
              <stop offset="100%" stopColor="#A7F3D0" stopOpacity="0.08" />
            </linearGradient>
          </defs>

          <rect width="1200" height="720" fill="url(#backdropSkyGlow)" />

          {/* Cheerful Sun & Halo */}
          <circle cx="145" cy="110" r="88" fill="#FDE68A" fillOpacity="0.34" />
          <circle cx="145" cy="110" r="46" fill="#FBBF24" fillOpacity="0.48" />
          <circle cx="145" cy="110" r="32" fill="#FEF08A" fillOpacity="0.7" />

          {/* Gentle Pastel Rainbow Arc */}
          <path d="M 330 240 A 260 220 0 0 1 870 240" fill="none" stroke="#FB7185" strokeWidth="10" strokeOpacity="0.14" strokeLinecap="round" />
          <path d="M 340 240 A 250 210 0 0 1 860 240" fill="none" stroke="#FBBF24" strokeWidth="10" strokeOpacity="0.16" strokeLinecap="round" />
          <path d="M 350 240 A 240 200 0 0 1 850 240" fill="none" stroke="#34D399" strokeWidth="10" strokeOpacity="0.15" strokeLinecap="round" />
          <path d="M 360 240 A 230 190 0 0 1 840 240" fill="none" stroke="#38BDF8" strokeWidth="10" strokeOpacity="0.16" strokeLinecap="round" />

          {/* Fluffy Horizon Clouds */}
          <g fill="#FFFFFF" fillOpacity="0.58">
            <path d="M 270 115 A 22 22 0 0 1 305 90 A 28 28 0 0 1 358 95 A 20 20 0 0 1 378 115 Z" />
            <path d="M 860 95 A 24 24 0 0 1 900 68 A 32 32 0 0 1 960 72 A 22 22 0 0 1 984 95 Z" />
            <path d="M 1010 185 A 18 18 0 0 1 1040 165 A 24 24 0 0 1 1085 168 A 18 18 0 0 1 1104 185 Z" />
          </g>

          {/* Far Snow-Capped Mountain Range */}
          <path
            d="M -20 620 L 140 360 L 290 520 L 470 310 L 650 510 L 840 335 L 1030 490 L 1220 350 L 1220 720 L -20 720 Z"
            fill="url(#farMountainGrad)"
          />
          {/* Snowcaps on Distant Peaks */}
          <polygon points="140,360 108,412 132,402 146,418 172,408" fill="#FFFFFF" fillOpacity="0.45" />
          <polygon points="470,310 432,368 458,356 476,374 508,362" fill="#FFFFFF" fillOpacity="0.45" />
          <polygon points="840,335 802,388 830,378 848,395 878,382" fill="#FFFFFF" fillOpacity="0.45" />

          {/* Rolling Foreground Meadow Hills */}
          <path
            d="M -20 640 Q 220 510 470 620 T 950 595 T 1220 625 L 1220 720 L -20 720 Z"
            fill="url(#nearMountainGrad)"
          />
        </svg>

        {/* Soft Castle Watermark Nestled in the Valley */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-10 flex justify-center opacity-12 dark:opacity-10 select-none z-0"
        >
          <img
            src={CARTOON_ASSETS.roadmapCastle}
            alt=""
            referrerPolicy="no-referrer"
            className="w-[360px] sm:w-[460px] rounded-3xl object-cover"
          />
        </div>

        {/* Live Kingdom & Altitude Floating Pill */}
        <div className="pointer-events-none absolute top-4 right-4 z-30 px-4 py-2.5 rounded-2xl bg-white/95 dark:bg-[#1E2242]/95 border-2 border-amber-200 dark:border-white/15 text-right shadow-sm">
          <div className="font-display text-sm font-bold text-[#1E1B4B] dark:text-white">
            {centerTier.tier.realmName} · {centerLevelInfo.label}
          </div>
          <div className="font-mono text-xs font-bold text-indigo-900/70 dark:text-indigo-200/80 tabular-nums">
            Lv {centerViewportLevel.toLocaleString('en-US')} / {TOTAL_ROADMAP_LEVELS.toLocaleString('en-US')}
          </div>
        </div>

        {/* Locked Level Gentle Feedback Banner */}
        {lockedNoticeLevel !== null && (
          <div className="absolute top-4 left-4 z-30 flex items-center gap-3 px-4 py-2.5 rounded-2xl border-2 border-amber-400 bg-white/95 dark:bg-[#1E2242]/95 text-xs sm:text-sm font-bold shadow-md">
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
        <div className="hidden sm:flex flex-col items-center justify-between gap-2 absolute right-3.5 top-1/2 -translate-y-1/2 z-30 px-2 py-3 rounded-2xl bg-white/90 dark:bg-[#1E2242]/90 border-2 border-sky-200 dark:border-white/15 shadow-sm">
          <span className="font-mono text-xs font-bold text-sky-600 dark:text-sky-300">1</span>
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
            className="h-44 w-2 accent-amber-500 cursor-pointer"
            style={{ writingMode: 'vertical-lr' }}
          />
          <span className="font-mono text-xs font-bold text-amber-600 dark:text-amber-300">1.2B</span>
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
            {/* Virtualized SVG Winding Adventure Path + Roadside Mountains, Trees & Balloons */}
            <svg
              viewBox={`0 0 ${SVG_W} ${sliceH}`}
              preserveAspectRatio="none"
              aria-hidden="true"
              style={{ top: sliceTopY, height: sliceH }}
              className="pointer-events-none absolute inset-x-0 w-full"
            >
              <defs>
                <linearGradient id="cartoonRoadLocked" x1="0%" y1="0%" x2="0%" y2="100%">
                  <stop offset="0%" stopColor="#93C5FD" stopOpacity="0.72" />
                  <stop offset="50%" stopColor="#A5B4FC" stopOpacity="0.78" />
                  <stop offset="100%" stopColor="#93C5FD" stopOpacity="0.72" />
                </linearGradient>
                <linearGradient id="cartoonRoadActive" x1="0%" y1="0%" x2="0%" y2="100%">
                  <stop offset="0%" stopColor="#F59E0B" />
                  <stop offset="50%" stopColor="#FBBF24" />
                  <stop offset="100%" stopColor="#34D399" />
                </linearGradient>
              </defs>

              {/* Child-Friendly Mountains, Trees, Balloons & Castles Along the Road */}
              <g className="hidden sm:inline">
                {roadsideProps.map((prop) => (
                  <RoadsideProp
                    key={prop.level}
                    kind={prop.kind}
                    x={prop.x}
                    y={prop.y}
                    variant={prop.variant}
                    accentHex={centerTier.tier.accentHex}
                  />
                ))}
              </g>

              {/* Road Shadow */}
              <path
                d={fullPathD}
                fill="none"
                stroke="#1E1B4B"
                strokeOpacity="0.1"
                strokeWidth="32"
                strokeLinecap="round"
              />
              {/* Creamy Storybook Road Curb */}
              <path
                d={fullPathD}
                fill="none"
                stroke="#FFFFFF"
                strokeOpacity="0.92"
                strokeWidth="26"
                strokeLinecap="round"
              />
              {/* Locked Road Cobble Trail */}
              <path
                d={fullPathD}
                fill="none"
                stroke="url(#cartoonRoadLocked)"
                strokeWidth="14"
                strokeDasharray="12 12"
                strokeLinecap="round"
              />

              {/* Unlocked Golden-Emerald Trail */}
              {unlockedPathD && (
                <>
                  <path
                    d={unlockedPathD}
                    fill="none"
                    stroke="url(#cartoonRoadActive)"
                    strokeWidth="18"
                    strokeLinecap="round"
                  />
                  <path
                    d={unlockedPathD}
                    fill="none"
                    stroke="#FEF9C3"
                    strokeOpacity="0.6"
                    strokeWidth="4"
                    strokeDasharray="10 14"
                    strokeLinecap="round"
                  />
                </>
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
              const isBoss = isBossLevel(item.level);
              const isMilestone = item.kind === 'milestone';
              const isIntense = item.kind === 'intense';
              const isMega = item.level % 1_000_000 === 0;
              const isTierStart = (item.level - 1) % LEVELS_PER_TIER === 0;
              const tierIdx = Math.floor((item.level - 1) / LEVELS_PER_TIER);
              const tierInfo = RANK_TIERS[tierIdx];
              const isRealmMastered = (starsByTierIndex[tierIdx] || 0) >= 6 || (tierInfo ? currentLevel > tierInfo.endLevel : false);
              const stars = levelStars[item.level] || 0;
              const placeLabelLeft = x > CENTER_X + 10;

              return (
                <React.Fragment key={item.level}>
                  {isTierStart && tierInfo && (
                    <div
                      style={{ top: y - 62 }}
                      className="pointer-events-none absolute inset-x-4 flex items-center gap-3 z-0"
                    >
                      <div className="flex-1 h-0.5 rounded-full bg-gradient-to-r from-transparent to-amber-400/75" />
                      <span className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-amber-100 dark:bg-amber-950/75 border-2 border-amber-300 dark:border-amber-500/45 font-display text-xs sm:text-sm font-bold text-amber-800 dark:text-amber-300 whitespace-nowrap shadow-xs">
                        <Crown className="w-4 h-4" />
                        {tierInfo.name} Kingdom · {tierInfo.realmName}
                        {isRealmMastered && (
                          <span className="ml-1 px-2 py-0.5 rounded-full bg-emerald-500 text-white text-xs font-extrabold">
                            Mastery +10% XP
                          </span>
                        )}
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
                          className={`pointer-events-none absolute -inset-4 rounded-full border-2 ${
                            isBoss ? 'bg-rose-500/35 border-rose-500' : 'bg-amber-400/35 border-amber-400'
                          }`}
                        />
                        {/* Explorer Cartoon Avatar Pin Floating Above Current Level */}
                        <div className="pointer-events-none absolute -top-10 left-1/2 -translate-x-1/2 w-9 h-9 rounded-xl border-2 border-white shadow-md overflow-hidden bg-amber-100">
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
                      aria-label={`Level ${item.level}: ${item.label}${isBoss ? ' (Boss 3x XP)' : ''}${isLocked ? ' (Locked)' : ''}`}
                      className={`relative flex items-center justify-center rounded-full transition-all cursor-pointer cartoon-btn-3d ${
                        isCurrent && isBoss
                          ? 'w-16 h-16 bg-gradient-to-b from-rose-500 to-orange-500 text-white border-3 border-amber-300 shadow-[0_0_26px_rgba(244,63,94,0.85)]'
                          : isCurrent
                          ? 'w-16 h-16 bg-gradient-to-b from-amber-300 to-orange-400 text-[#1E1B4B] border-3 border-white shadow-[0_0_26px_rgba(251,191,36,0.85)]'
                          : isCompleted
                          ? 'w-13 h-13 bg-gradient-to-b from-emerald-400 to-emerald-500 text-white border-2 border-white'
                          : isBoss
                          ? 'w-14 h-14 bg-gradient-to-b from-rose-500 to-orange-600 text-white border-2 border-amber-300 shadow-md'
                          : isMega
                          ? 'w-15 h-15 bg-gradient-to-b from-purple-400 to-indigo-500 text-white border-2 border-amber-300'
                          : isMilestone
                          ? 'w-13 h-13 bg-amber-100 dark:bg-amber-950/60 text-amber-600 dark:text-amber-300 border-2 border-amber-400'
                          : isIntense
                          ? 'w-12 h-12 bg-rose-50 dark:bg-rose-950/40 text-rose-500 dark:text-rose-300 border-2 border-rose-300 dark:border-rose-500/40'
                          : 'w-11 h-11 bg-white/95 dark:bg-[#23274D] text-indigo-400 dark:text-indigo-300 border-2 border-sky-200 dark:border-white/15'
                      }`}
                    >
                      {isCompleted ? (
                        <Check className="w-5 h-5 stroke-[3]" />
                      ) : isCurrent && isBoss ? (
                        <Swords className="w-6 h-6" />
                      ) : isCurrent ? (
                        <Play className="w-6 h-6 fill-current ml-0.5" />
                      ) : isBoss ? (
                        <Swords className="w-5 h-5" />
                      ) : isMega ? (
                        <Crown className="w-6 h-6" />
                      ) : isMilestone ? (
                        <Award className="w-5 h-5" />
                      ) : isIntense ? (
                        <Flame className="w-4 h-4" />
                      ) : (
                        <Lock className="w-4 h-4 opacity-75" />
                      )}
                    </motion.button>

                    {/* Earned Stars Strip under Cleared Levels */}
                    {stars > 0 && (
                      <div className="pointer-events-none absolute -bottom-3.5 left-1/2 -translate-x-1/2 flex items-center gap-0.5 px-1.5 py-0.5 rounded-full bg-white/95 dark:bg-[#1E2242] border border-amber-300 shadow-xs">
                        {[1, 2, 3].map((s) => (
                          <Star
                            key={s}
                            className={`w-3 h-3 ${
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
                      className={`absolute top-1/2 -translate-y-1/2 max-w-[140px] sm:max-w-[225px] cursor-pointer group ${
                        placeLabelLeft
                          ? 'right-full mr-3.5 sm:mr-4 text-right'
                          : 'left-full ml-3.5 sm:ml-4 text-left'
                      }`}
                    >
                      <div
                        className={`text-sm sm:text-base font-display font-bold tracking-tight truncate ${
                          isCurrent && isBoss
                            ? 'text-rose-600 dark:text-rose-300'
                            : isCurrent
                            ? 'text-[#1E1B4B] dark:text-amber-300'
                            : isCompleted
                            ? 'text-emerald-700 dark:text-emerald-300'
                            : isBoss
                            ? 'text-rose-600 dark:text-rose-300'
                            : 'text-indigo-950/75 dark:text-indigo-200/80 group-hover:text-[#1E1B4B] dark:group-hover:text-white'
                        }`}
                      >
                        {item.label}
                      </div>
                      <div
                        className={`text-xs font-bold tabular-nums truncate ${
                          isBoss
                            ? 'text-rose-600 dark:text-rose-300'
                            : isCurrent
                            ? 'text-orange-600 dark:text-amber-400'
                            : 'text-indigo-950/55 dark:text-indigo-200/60'
                        }`}
                      >
                        {isBoss && !isCompleted
                          ? `Lv ${item.level.toLocaleString('en-US')} · Boss 3x XP`
                          : isCurrent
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
