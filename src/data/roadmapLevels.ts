import { DifficultyMode } from '../types/study';
import { TOTAL_BANK_QUESTIONS } from './questionBank';

export interface RankTier {
  id: string;
  name: string;
  realmName: string;
  startLevel: number;
  endLevel: number;
  accentHex: string;
  badgeGradient: string;
  skyTintLight: string;
  skyTintDark: string;
}

export const LEVELS_PER_TIER = 100_000_000;
export const TOTAL_ROADMAP_LEVELS = 1_200_000_000; // 1.2 Billion Levels (> 1 Billion)

export const RANK_TIERS: RankTier[] = [
  {
    id: 'bronze',
    name: 'Bronze',
    realmName: 'Sunlit Meadow',
    startLevel: 1,
    endLevel: 100_000_000,
    accentHex: '#F59E0B',
    badgeGradient: 'from-amber-400 to-orange-500',
    skyTintLight: 'from-[#FFF8E7] via-[#FFFDF7] to-[#ECFDF5]',
    skyTintDark: 'from-[#1C1A35] via-[#1B1F3B] to-[#13222E]',
  },
  {
    id: 'silver',
    name: 'Silver',
    realmName: 'Cloud Highlands',
    startLevel: 100_000_001,
    endLevel: 200_000_000,
    accentHex: '#38BDF8',
    badgeGradient: 'from-sky-300 to-slate-400',
    skyTintLight: 'from-[#EFF8FF] via-[#F8FAFC] to-[#E0F2FE]',
    skyTintDark: 'from-[#171F3A] via-[#192340] to-[#131B33]',
  },
  {
    id: 'gold',
    name: 'Gold',
    realmName: 'Golden Citadel',
    startLevel: 200_000_001,
    endLevel: 300_000_000,
    accentHex: '#FBBF24',
    badgeGradient: 'from-yellow-300 via-amber-400 to-orange-400',
    skyTintLight: 'from-[#FEF9C3] via-[#FFFBEB] to-[#FFEDD5]',
    skyTintDark: 'from-[#241E2C] via-[#1E1B3A] to-[#261B2E]',
  },
  {
    id: 'platinum',
    name: 'Platinum',
    realmName: 'Frost Glacier',
    startLevel: 300_000_001,
    endLevel: 400_000_000,
    accentHex: '#22D3EE',
    badgeGradient: 'from-cyan-300 to-sky-500',
    skyTintLight: 'from-[#ECFEFF] via-[#F0FDFA] to-[#E0F2FE]',
    skyTintDark: 'from-[#132539] via-[#17213E] to-[#102836]',
  },
  {
    id: 'emerald',
    name: 'Emerald',
    realmName: 'Whispering Jungle',
    startLevel: 400_000_001,
    endLevel: 500_000_000,
    accentHex: '#10B981',
    badgeGradient: 'from-emerald-400 to-teal-500',
    skyTintLight: 'from-[#ECFDF5] via-[#F7FEE7] to-[#D1FAE5]',
    skyTintDark: 'from-[#122629] via-[#162238] to-[#102924]',
  },
  {
    id: 'sapphire',
    name: 'Sapphire',
    realmName: 'Coral Sea',
    startLevel: 500_000_001,
    endLevel: 600_000_000,
    accentHex: '#3B82F6',
    badgeGradient: 'from-blue-400 to-indigo-500',
    skyTintLight: 'from-[#EFF6FF] via-[#F0F9FF] to-[#DBEAFE]',
    skyTintDark: 'from-[#141D3F] via-[#161F42] to-[#111936]',
  },
  {
    id: 'ruby',
    name: 'Ruby',
    realmName: 'Ember Peaks',
    startLevel: 600_000_001,
    endLevel: 700_000_000,
    accentHex: '#F43F5E',
    badgeGradient: 'from-rose-400 to-red-500',
    skyTintLight: 'from-[#FFF1F2] via-[#FFF7ED] to-[#FFE4E6]',
    skyTintDark: 'from-[#2A172B] via-[#1E1938] to-[#2B1525]',
  },
  {
    id: 'obsidian',
    name: 'Obsidian',
    realmName: 'Crystal Caverns',
    startLevel: 700_000_001,
    endLevel: 800_000_000,
    accentHex: '#8B5CF6',
    badgeGradient: 'from-violet-400 to-purple-600',
    skyTintLight: 'from-[#F5F3FF] via-[#FAF5FF] to-[#EDE9FE]',
    skyTintDark: 'from-[#1B1638] via-[#191432] to-[#14112B]',
  },
  {
    id: 'diamond',
    name: 'Diamond',
    realmName: 'Prism Aurora',
    startLevel: 800_000_001,
    endLevel: 900_000_000,
    accentHex: '#06B6D4',
    badgeGradient: 'from-cyan-300 via-teal-300 to-indigo-400',
    skyTintLight: 'from-[#ECFEFF] via-[#F5F3FF] to-[#E0E7FF]',
    skyTintDark: 'from-[#14233C] via-[#1B1D42] to-[#18173A]',
  },
  {
    id: 'master',
    name: 'Master',
    realmName: 'Star Observatory',
    startLevel: 900_000_001,
    endLevel: 1_000_000_000,
    accentHex: '#EC4899',
    badgeGradient: 'from-pink-400 to-rose-500',
    skyTintLight: 'from-[#FDF2F8] via-[#FFF7ED] to-[#FCE7F3]',
    skyTintDark: 'from-[#251738] via-[#1E1B3A] to-[#261630]',
  },
  {
    id: 'grandmaster',
    name: 'Grandmaster',
    realmName: 'Cosmic Nebula',
    startLevel: 1_000_000_001,
    endLevel: 1_100_000_000,
    accentHex: '#A855F7',
    badgeGradient: 'from-fuchsia-400 via-purple-500 to-indigo-500',
    skyTintLight: 'from-[#FAF5FF] via-[#EFF6FF] to-[#F3E8FF]',
    skyTintDark: 'from-[#1E143B] via-[#1A163D] to-[#231438]',
  },
  {
    id: 'apex',
    name: 'Apex Legend',
    realmName: 'Crown of Wonders',
    startLevel: 1_100_000_001,
    endLevel: 1_200_000_000,
    accentHex: '#F59E0B',
    badgeGradient: 'from-amber-300 via-yellow-400 to-orange-500',
    skyTintLight: 'from-[#FEF3C7] via-[#FFFBEB] to-[#E0F2FE]',
    skyTintDark: 'from-[#261E30] via-[#1E1A3C] to-[#1A2042]',
  },
];

export type LevelNodeKind = 'standard' | 'progressive' | 'intense' | 'milestone';

export interface RoadmapLevelInfo {
  level: number;
  rankName: string;
  realmName: string;
  tierId: string;
  tierIndex: number;
  division: number;
  romanDivision: string;
  label: string;
  kind: LevelNodeKind;
  kindLabel: string;
  questionCount: number;
  difficultyMode: DifficultyMode;
  bankSeedOffset: number;
}

const ROMAN_DIVS = ['I', 'II', 'III', 'IV', 'V'];

export function getTierForLevel(level: number): { tier: RankTier; tierIndex: number } {
  const safeLevel = Math.max(1, Math.min(TOTAL_ROADMAP_LEVELS, Math.floor(level)));
  const tierIndex = Math.min(
    RANK_TIERS.length - 1,
    Math.floor((safeLevel - 1) / LEVELS_PER_TIER)
  );
  return { tier: RANK_TIERS[tierIndex], tierIndex };
}

export function getLevelInfo(level: number): RoadmapLevelInfo {
  const safeLevel = Math.max(1, Math.min(TOTAL_ROADMAP_LEVELS, Math.floor(level)));
  const { tier, tierIndex } = getTierForLevel(safeLevel);
  const offsetInTier = (safeLevel - 1) % LEVELS_PER_TIER;
  const division = offsetInTier + 1;
  const divBand = Math.min(4, Math.floor((offsetInTier / LEVELS_PER_TIER) * 5));
  const romanDivision = ROMAN_DIVS[divBand] || 'I';

  const baseCount = safeLevel > 100 ? 12 : safeLevel > 15 ? 10 : 8;

  let kind: LevelNodeKind = 'progressive';
  let kindLabel = safeLevel > 50 ? 'Master Escalation' : 'Easy → Hard';
  let questionCount = baseCount;
  let difficultyMode: DifficultyMode = 'progressive';

  if (safeLevel % 10 === 0) {
    kind = 'milestone';
    kindLabel =
      safeLevel % 1_000_000 === 0
        ? 'Mega Landmark'
        : safeLevel % 100 === 0
        ? 'Grand Milestone'
        : 'Treasure Gate';
    questionCount = safeLevel % 100 === 0 ? 16 : 12;
    difficultyMode = safeLevel >= 40 ? 'hard' : 'progressive';
  } else if (safeLevel % 5 === 0 || safeLevel >= 250) {
    kind = 'intense';
    kindLabel = safeLevel >= 250 ? 'Apex Gauntlet' : 'Boss Sprint';
    questionCount = Math.max(10, baseCount);
    difficultyMode = safeLevel >= 30 && safeLevel % 5 === 0 ? 'hard' : 'progressive';
  } else if (safeLevel <= 3 && safeLevel % 2 === 1) {
    kind = 'standard';
    kindLabel = 'Starter Quest';
    questionCount = 8;
    difficultyMode = 'progressive';
  }

  return {
    level: safeLevel,
    rankName: tier.name,
    realmName: tier.realmName,
    tierId: tier.id,
    tierIndex,
    division,
    romanDivision,
    label: `${tier.name} ${division.toLocaleString('en-US')}`,
    kind,
    kindLabel,
    questionCount,
    difficultyMode,
    bankSeedOffset: (safeLevel * 1_048_573) % TOTAL_BANK_QUESTIONS,
  };
}

export const XP_PER_CORRECT = 10;
export const XP_PER_LEVEL = 50;

export function computeLevelProgress(correctCount: number, bonusXP: number = 0): {
  currentLevel: number;
  levelInfo: RoadmapLevelInfo;
  progressPct: number;
  totalXP: number;
  baseXP: number;
  bonusXP: number;
  xpInLevel: number;
  xpPerLevel: number;
} {
  const baseXP = correctCount * XP_PER_CORRECT;
  const totalXP = baseXP + Math.max(0, Math.floor(bonusXP));
  const rawLevel = Math.floor(totalXP / XP_PER_LEVEL) + 1;
  const currentLevel = Math.max(1, Math.min(TOTAL_ROADMAP_LEVELS, rawLevel));
  const xpInLevel = currentLevel >= TOTAL_ROADMAP_LEVELS ? XP_PER_LEVEL : totalXP % XP_PER_LEVEL;
  const progressPct = Math.round((xpInLevel / XP_PER_LEVEL) * 100);

  return {
    currentLevel,
    levelInfo: getLevelInfo(currentLevel),
    progressPct,
    totalXP,
    baseXP,
    bonusXP: Math.max(0, Math.floor(bonusXP)),
    xpInLevel,
    xpPerLevel: XP_PER_LEVEL,
  };
}
