import {
  AvatarFrameId,
  AwardStatus,
  BountyStatus,
  CardSkinId,
  ChestReward,
  DailyMissionStatus,
  DashboardMetrics,
  GamificationState,
  LeagueTierInfo,
  MascotStage,
  PlayerTitleId,
  ReviewLog,
  RivalEntry,
  StickerDef,
} from '../types/study';
import { TOTAL_ROADMAP_LEVELS, XP_PER_CORRECT } from './roadmapLevels';

export interface QuestionXPBreakdown {
  baseXP: number;
  speedBonus: number;
  comboBonus: number;
  multiplier: number;
  total: number;
  tag: string | null;
  microMedal: 'LIGHTNING' | 'BLITZ' | 'CLUTCH' | null;
}

export function getComboMultiplier(combo: number): number {
  if (combo >= 10) return 5;
  if (combo >= 8) return 3;
  if (combo >= 5) return 2.5; // Fever Mode!
  if (combo >= 3) return 1.5;
  return 1;
}

export function isFeverCombo(combo: number): boolean {
  return combo >= 5;
}

export function calculateQuestionXP(options: {
  correct: boolean;
  elapsedMs: number;
  newCombo: number;
  doubleXPActive: boolean;
  remainingMs?: number;
  timedMode?: boolean;
  weekendBoostActive?: boolean;
  realmMasteryActive?: boolean;
}): QuestionXPBreakdown {
  if (!options.correct) {
    return {
      baseXP: 0,
      speedBonus: 0,
      comboBonus: 0,
      multiplier: 1,
      total: 0,
      tag: null,
      microMedal: null,
    };
  }

  const baseXP = XP_PER_CORRECT;
  const speedBonus =
    options.elapsedMs <= 1200 ? 8 : options.elapsedMs <= 1500 ? 5 : options.elapsedMs <= 2600 ? 2 : 0;
  const comboBonus = options.newCombo >= 2 ? Math.min(12, (options.newCombo - 1) * 2) : 0;

  const comboMult = getComboMultiplier(options.newCombo);
  const weekendMult = options.weekendBoostActive ? 1.5 : 1;
  const masteryMult = options.realmMasteryActive ? 1.1 : 1;
  const activeMult = (options.doubleXPActive ? 2 : 1) * Math.max(1, comboMult >= 2.5 ? comboMult : 1) * weekendMult * masteryMult;

  const total = Math.round((baseXP + speedBonus + comboBonus) * activeMult);

  let microMedal: 'LIGHTNING' | 'BLITZ' | 'CLUTCH' | null = null;
  if (options.elapsedMs <= 1200) {
    microMedal = 'LIGHTNING';
  } else if (options.elapsedMs <= 1500) {
    microMedal = 'BLITZ';
  } else if (options.timedMode && typeof options.remainingMs === 'number' && options.remainingMs > 0 && options.remainingMs <= 550) {
    microMedal = 'CLUTCH';
  }

  let tag: string | null = null;
  if (options.doubleXPActive) tag = '2x Boost!';
  else if (isFeverCombo(options.newCombo)) tag = `FEVER ${comboMult}x!`;
  else if (microMedal === 'LIGHTNING') tag = 'LIGHTNING!';
  else if (microMedal === 'CLUTCH') tag = 'CLUTCH!';
  else if (speedBonus >= 5) tag = 'Blitz!';
  else if (comboBonus >= 4) tag = `${options.newCombo}x Streak!`;

  return {
    baseXP,
    speedBonus,
    comboBonus,
    multiplier: Number(activeMult.toFixed(1)),
    total,
    tag,
    microMedal,
  };
}

export function calculateRoundClearBonus(
  correctCount: number,
  totalCount: number,
  isBossLevel = false
): {
  stars: 1 | 2 | 3;
  clearBonusXP: number;
  rankLabel: string;
} {
  if (totalCount <= 0) return { stars: 1, clearBonusXP: 0, rankLabel: 'Explorer' };
  const pct = (correctCount / totalCount) * 100;
  const bossMult = isBossLevel ? 3 : 1;
  if (pct === 100) {
    return { stars: 3, clearBonusXP: 50 * bossMult, rankLabel: isBossLevel ? 'Boss Slain! Perfect!' : 'Perfect Victory!' };
  }
  if (pct >= 75) {
    return { stars: 3, clearBonusXP: 25 * bossMult, rankLabel: isBossLevel ? 'Boss Defeated!' : '3-Star Clear!' };
  }
  if (pct >= 50) {
    return { stars: 2, clearBonusXP: 15 * bossMult, rankLabel: '2-Star Clear!' };
  }
  return { stars: 1, clearBonusXP: 5, rankLabel: 'Stage Complete' };
}

/**
 * Deterministic Explorer Position climbing from #1,200,000,000 toward #1 Champion
 */
export function computeExplorerPosition(
  totalXP: number,
  retentionRate: number,
  currentLevel: number
): {
  position: number;
  percentileLabel: string;
  tierStanding: string;
} {
  const maxPos = TOTAL_ROADMAP_LEVELS;
  if (totalXP <= 0) {
    return {
      position: maxPos,
      percentileLabel: 'Starter Rank',
      tierStanding: 'Rising Challenger',
    };
  }

  const effectiveScore = totalXP * (1 + retentionRate / 200) + currentLevel * 12;
  const decay = Math.exp(-effectiveScore / 85000);
  const rawPos = Math.max(1, Math.round(1 + (maxPos - 1) * decay));

  const topPct = Math.max(0.01, Number(((rawPos / maxPos) * 100).toFixed(rawPos < 1_000_000 ? 2 : 1)));
  const percentileLabel = topPct <= 1 ? 'Top 1%' : `Top ${Math.min(99, Math.round(topPct))}%`;

  let tierStanding = 'Rising Challenger';
  if (totalXP >= 25000) tierStanding = 'Grand Champion';
  else if (totalXP >= 10000) tierStanding = 'Hall of Legend';
  else if (totalXP >= 2500) tierStanding = 'Master Ace';
  else if (totalXP >= 500) tierStanding = 'Star Contender';
  else if (totalXP >= 50) tierStanding = 'Adventure Scout';

  return {
    position: rawPos,
    percentileLabel,
    tierStanding,
  };
}

export function computeAwards(
  metrics: DashboardMetrics,
  reviewLogs: ReviewLog[],
  totalXP: number,
  currentLevel: number,
  levelStars: Record<number, 1 | 2 | 3>
): AwardStatus[] {
  const correctCount = reviewLogs.filter((l) => l.correct).length;
  const domainsCovered = Object.keys(metrics.domainAccuracy).length;
  const threeStarLevels = Object.values(levelStars).filter((s) => s === 3).length;
  const levelsCleared = Object.keys(levelStars).length;

  return [
    {
      id: 'first_spark',
      title: 'First Spark',
      description: 'Answer your very first question right',
      category: 'milestone',
      rarity: 'common',
      xpReward: 20,
      earned: correctCount >= 1,
      current: Math.min(1, correctCount),
      target: 1,
    },
    {
      id: 'level_2',
      title: 'Level Climber',
      description: 'Reach Level 2 on the Adventure Map',
      category: 'milestone',
      rarity: 'common',
      xpReward: 25,
      earned: currentLevel >= 2,
      current: Math.min(2, currentLevel),
      target: 2,
    },
    {
      id: 'xp_100',
      title: '100 XP Club',
      description: 'Collect 100 Total XP',
      category: 'milestone',
      rarity: 'common',
      xpReward: 30,
      earned: totalXP >= 100,
      current: Math.min(100, totalXP),
      target: 100,
    },
    {
      id: 'xp_500',
      title: 'Star Collector',
      description: 'Reach 500 Total XP across any topics',
      category: 'milestone',
      rarity: 'rare',
      xpReward: 60,
      earned: totalXP >= 500,
      current: Math.min(500, totalXP),
      target: 500,
    },
    {
      id: 'xp_2500',
      title: 'Golden Legend',
      description: 'Amass 2,500 Total XP',
      category: 'milestone',
      rarity: 'epic',
      xpReward: 150,
      earned: totalXP >= 2500,
      current: Math.min(2500, totalXP),
      target: 2500,
    },
    {
      id: 'xp_10000',
      title: 'Titan of QuizUp',
      description: 'Reach 10,000 Total XP',
      category: 'milestone',
      rarity: 'legendary',
      xpReward: 500,
      earned: totalXP >= 10000,
      current: Math.min(10000, totalXP),
      target: 10000,
    },
    {
      id: 'lightning_1',
      title: 'Flash Reflex',
      description: 'Score a correct answer in under 1.50s',
      category: 'speed',
      rarity: 'common',
      xpReward: 25,
      earned: metrics.fastestCorrectMs !== null && metrics.fastestCorrectMs <= 1500,
      current: metrics.speedDistribution.blitz > 0 ? 1 : 0,
      target: 1,
    },
    {
      id: 'lightning_10',
      title: 'Supersonic Mind',
      description: 'Answer 15 questions at Blitz speed (<1.5s)',
      category: 'speed',
      rarity: 'rare',
      xpReward: 75,
      earned: metrics.speedDistribution.blitz >= 15,
      current: Math.min(15, metrics.speedDistribution.blitz),
      target: 15,
    },
    {
      id: 'sonic_1s',
      title: 'Laser Snap',
      description: 'Answer correctly in under 1.00 second',
      category: 'speed',
      rarity: 'epic',
      xpReward: 120,
      earned: metrics.fastestCorrectMs !== null && metrics.fastestCorrectMs <= 1000,
      current: metrics.fastestCorrectMs !== null && metrics.fastestCorrectMs <= 1000 ? 1 : 0,
      target: 1,
    },
    {
      id: 'combo_5',
      title: 'Hot Streak 5x',
      description: 'Get 5 correct answers in a row',
      category: 'streak',
      rarity: 'common',
      xpReward: 30,
      earned: metrics.bestComboEver >= 5,
      current: Math.min(5, metrics.bestComboEver),
      target: 5,
    },
    {
      id: 'combo_12',
      title: 'Unstoppable 12x',
      description: 'Build a 12-question unstoppable combo',
      category: 'streak',
      rarity: 'epic',
      xpReward: 140,
      earned: metrics.bestComboEver >= 12,
      current: Math.min(12, metrics.bestComboEver),
      target: 12,
    },
    {
      id: 'daily_3',
      title: '3-Day Explorer',
      description: 'Keep a 3-day learning streak alive',
      category: 'streak',
      rarity: 'rare',
      xpReward: 60,
      earned: metrics.streakDays >= 3,
      current: Math.min(3, metrics.streakDays),
      target: 3,
    },
    {
      id: 'daily_7',
      title: '7-Day Champion',
      description: 'Play QuizUp 7 days in a row',
      category: 'streak',
      rarity: 'legendary',
      xpReward: 200,
      earned: metrics.streakDays >= 7,
      current: Math.min(7, metrics.streakDays),
      target: 7,
    },
    {
      id: 'sharpshooter',
      title: 'Sharpshooter',
      description: 'Maintain 85%+ accuracy over 20+ questions',
      category: 'mastery',
      rarity: 'rare',
      xpReward: 80,
      earned: reviewLogs.length >= 20 && metrics.retentionRate >= 85,
      current: reviewLogs.length >= 20 ? metrics.retentionRate : Math.min(20, reviewLogs.length),
      target: reviewLogs.length >= 20 ? 85 : 20,
    },
    {
      id: 'three_star_1',
      title: 'Gold Star Hero',
      description: 'Earn a 3-Star rating on any Roadmap level',
      category: 'mastery',
      rarity: 'common',
      xpReward: 40,
      earned: threeStarLevels >= 1,
      current: Math.min(1, threeStarLevels),
      target: 1,
    },
    {
      id: 'three_star_5',
      title: 'Constellation Keeper',
      description: 'Earn 3-Star clears on 5 different levels',
      category: 'mastery',
      rarity: 'epic',
      xpReward: 150,
      earned: threeStarLevels >= 5,
      current: Math.min(5, threeStarLevels),
      target: 5,
    },
    {
      id: 'explorer_5',
      title: 'World Explorer',
      description: 'Answer questions in 5+ different subjects',
      category: 'explorer',
      rarity: 'rare',
      xpReward: 70,
      earned: domainsCovered >= 5,
      current: Math.min(5, domainsCovered),
      target: 5,
    },
    {
      id: 'stages_10',
      title: 'Map Conqueror',
      description: 'Complete 10 full stages on the Roadmap',
      category: 'explorer',
      rarity: 'legendary',
      xpReward: 250,
      earned: levelsCleared >= 10,
      current: Math.min(10, levelsCleared),
      target: 10,
    },
  ];
}

export function computeDailyMissions(
  metrics: DashboardMetrics,
  claimedIds: string[]
): DailyMissionStatus[] {
  const claimedSet = new Set(claimedIds);
  const defs = [
    {
      id: 'mission_correct_8',
      title: 'Warm-Up Scholar',
      description: 'Answer 8 questions correctly today',
      current: Math.min(8, metrics.todayCorrectCount),
      target: 8,
      xpReward: 40,
    },
    {
      id: 'mission_blitz_3',
      title: 'Lightning Trio',
      description: 'Score 3 fast Blitz answers (<1.5s) today',
      current: Math.min(3, metrics.todayBlitzCount),
      target: 3,
      xpReward: 50,
    },
    {
      id: 'mission_topics_3',
      title: 'Curious Wanderer',
      description: 'Play across 3 different subjects today',
      current: Math.min(3, metrics.todayDomainsCount),
      target: 3,
      xpReward: 45,
    },
  ];

  return defs.map((d) => ({
    ...d,
    completed: d.current >= d.target,
    claimed: claimedSet.has(d.id),
  }));
}

// --- #9 Evolving Owl Mascot ---
export const MASCOT_STAGES: MascotStage[] = [
  { stage: 1, name: 'Hatchling Owl', minLevel: 1, badge: '🥚', perkLabel: 'Curious Fledgling' },
  { stage: 2, name: 'Explorer Owl', minLevel: 3, badge: '🧭', perkLabel: 'Trail Pathfinder' },
  { stage: 3, name: 'Wizard Owl', minLevel: 8, badge: '🪄', perkLabel: 'Spellbound Scholar' },
  { stage: 4, name: 'Dragon-Owl', minLevel: 18, badge: '🐉', perkLabel: 'Skyfire Guardian' },
  { stage: 5, name: 'Golden Legend Owl', minLevel: 35, badge: '👑', perkLabel: 'Supreme Luminary' },
];

export function getMascotEvolution(currentLevel: number): {
  current: MascotStage;
  next: MascotStage | null;
} {
  let current = MASCOT_STAGES[0];
  for (const st of MASCOT_STAGES) {
    if (currentLevel >= st.minLevel) current = st;
  }
  const idx = MASCOT_STAGES.findIndex((s) => s.stage === current.stage);
  return {
    current,
    next: MASCOT_STAGES[idx + 1] ?? null,
  };
}

// --- #10 Sticker & Relic Album (16 collectibles across 8 domains) ---
export const STICKERS_CATALOG: StickerDef[] = [
  { id: 'stk_beaker', name: 'Bubble Elixir', domain: 'Chemistry', rarity: 'common', emoji: '🧪', description: 'Brewed inside the Neon Element Lab.' },
  { id: 'stk_atom', name: 'Golden Nucleus', domain: 'Chemistry', rarity: 'golden', emoji: '⚛️', description: 'Rare crystalline atomic core.' },
  { id: 'stk_trex', name: 'T-Rex Fossil', domain: 'Molecular Biology', rarity: 'epic', emoji: '🦖', description: 'Ancient giant tooth from Dino Valley.' },
  { id: 'stk_dna', name: 'Prism Helix', domain: 'Molecular Biology', rarity: 'common', emoji: '🧬', description: 'Sparkling blueprint of living things.' },
  { id: 'stk_brain', name: 'Spark Cortex', domain: 'Neuroanatomy', rarity: 'epic', emoji: '🧠', description: 'Crackling hub of lightning ideas.' },
  { id: 'stk_heart', name: 'Pulse Ruby', domain: 'Neuroanatomy', rarity: 'common', emoji: '🫀', description: 'Steady drumbeat of the explorer.' },
  { id: 'stk_compass', name: 'Star Compass', domain: 'Geography', rarity: 'golden', emoji: '🧭', description: 'Points toward every secret island.' },
  { id: 'stk_mountain', name: 'Summit Flag', domain: 'Geography', rarity: 'common', emoji: '🏔️', description: 'Planted atop Cloud Highlands.' },
  { id: 'stk_crown', name: 'Pharaoh Crest', domain: 'World History', rarity: 'golden', emoji: '👑', description: 'Forged in ancient sunlit dunes.' },
  { id: 'stk_scroll', name: 'Time Scroll', domain: 'World History', rarity: 'common', emoji: '📜', description: 'Chronicles of legendary turning points.' },
  { id: 'stk_gem', name: 'Vault Emerald', domain: 'Economics', rarity: 'epic', emoji: '💎', description: 'Treasured jewel of the Civic Vault.' },
  { id: 'stk_scale', name: 'Justice Scale', domain: 'Economics', rarity: 'common', emoji: '⚖️', description: 'Balanced emblem of fair kingdoms.' },
  { id: 'stk_quill', name: 'Phoenix Quill', domain: 'Etymology', rarity: 'epic', emoji: '🪶', description: 'Writes glowing tales across realms.' },
  { id: 'stk_lyre', name: 'Bardic Harp', domain: 'Etymology', rarity: 'common', emoji: '🎵', description: 'Echoes joyful victory chimes.' },
  { id: 'stk_saturn', name: 'Saturn Ring', domain: 'Astronomy & Earth', rarity: 'golden', emoji: '🪐', description: 'Captured from the Star Observatory.' },
  { id: 'stk_rocket', name: 'Comet Booster', domain: 'Astronomy & Earth', rarity: 'common', emoji: '🚀', description: 'Launches explorers to 1.2B levels.' },
];

// --- #11 Avatar Frames, Card Skins & #23 Titles ---
export const AVATAR_FRAMES: Array<{
  id: AvatarFrameId;
  name: string;
  unlockHint: string;
  ringClass: string;
}> = [
  { id: 'classic', name: 'Classic Amber', unlockHint: 'Unlocked by default', ringClass: 'ring-2 ring-amber-400 border-white' },
  { id: 'sunburst', name: 'Sunburst Gold', unlockHint: 'Reach Level 3', ringClass: 'ring-4 ring-amber-400 border-yellow-200 shadow-[0_0_16px_rgba(251,191,36,0.6)]' },
  { id: 'emerald', name: 'Emerald Guardian', unlockHint: 'Defeat 1 Boss Node', ringClass: 'ring-4 ring-emerald-400 border-teal-100 shadow-[0_0_16px_rgba(16,185,129,0.55)]' },
  { id: 'cosmos', name: 'Cosmic Nebula', unlockHint: 'Collect 5 Stickers', ringClass: 'ring-4 ring-purple-500 border-sky-200 shadow-[0_0_18px_rgba(168,85,247,0.6)]' },
  { id: 'champion', name: 'Apex Legend Halo', unlockHint: 'Earn 15 Map Stars', ringClass: 'ring-4 ring-orange-500 border-amber-200 shadow-[0_0_20px_rgba(249,115,22,0.75)]' },
];

export const CARD_SKINS: Array<{
  id: CardSkinId;
  name: string;
  unlockHint: string;
  surfaceClass: string;
  previewSwatch: string;
}> = [
  {
    id: 'storybook',
    name: 'Storybook Cream',
    unlockHint: 'Starter card deck',
    surfaceClass: 'border-amber-300 dark:border-amber-400/40 bg-white/95 dark:bg-[#1B1F3B]',
    previewSwatch: 'from-amber-200 to-orange-100',
  },
  {
    id: 'midnight',
    name: 'Midnight Galaxy',
    unlockHint: 'Reach Level 4',
    surfaceClass: 'border-indigo-400 dark:border-indigo-400/60 bg-gradient-to-br from-indigo-50 via-white to-sky-50 dark:from-[#16193B] dark:via-[#1E224D] dark:to-[#132042]',
    previewSwatch: 'from-indigo-500 to-sky-400',
  },
  {
    id: 'forest',
    name: 'Emerald Meadow',
    unlockHint: 'Answer 25 Questions',
    surfaceClass: 'border-emerald-400 dark:border-emerald-500/50 bg-gradient-to-br from-emerald-50/90 via-white to-teal-50/80 dark:from-[#122629] dark:via-[#172836] dark:to-[#122923]',
    previewSwatch: 'from-emerald-400 to-teal-500',
  },
  {
    id: 'royalgold',
    name: 'Royal Citadel Gold',
    unlockHint: 'Defeat 2 Bosses or 30 Stars',
    surfaceClass: 'border-amber-400 dark:border-amber-400/70 bg-gradient-to-br from-amber-50 via-yellow-50/80 to-orange-50/80 dark:from-[#261E2E] dark:via-[#221B3A] dark:to-[#291E2A]',
    previewSwatch: 'from-yellow-400 via-amber-400 to-orange-500',
  },
];

export const PLAYER_TITLES: Array<{
  id: PlayerTitleId;
  label: string;
  unlockHint: string;
}> = [
  { id: 'rookie', label: 'Curious Explorer', unlockHint: 'Starter title' },
  { id: 'speed_demon', label: 'Speed Demon', unlockHint: 'Score a <1.2s Lightning answer' },
  { id: 'zero_miss', label: 'Zero-Miss Sniper', unlockHint: 'Build a 7x answer combo' },
  { id: 'night_owl', label: 'Night Owl Scholar', unlockHint: 'Unlock 3 Fact Cards' },
  { id: 'boss_slayer', label: 'Boss Slayer', unlockHint: 'Defeat a Boss Checkpoint' },
  { id: 'grand_explorer', label: 'Grand Explorer', unlockHint: 'Reach 1,000 Total XP' },
];

export function getTitleLabel(id: PlayerTitleId): string {
  return PLAYER_TITLES.find((t) => t.id === id)?.label || 'Curious Explorer';
}

export function getFrameStyle(id: AvatarFrameId): string {
  return AVATAR_FRAMES.find((f) => f.id === id)?.ringClass || AVATAR_FRAMES[0].ringClass;
}

export function getCardSkinStyle(id: CardSkinId): string {
  return CARD_SKINS.find((s) => s.id === id)?.surfaceClass || CARD_SKINS[0].surfaceClass;
}

// --- #12 Star Vault Milestones ---
export const STAR_VAULT_MILESTONES = [
  { stars: 5, label: 'Bronze Star Chest', xpReward: 80, spinTokens: 1, shields: 0 },
  { stars: 15, label: 'Silver Star Vault', xpReward: 160, spinTokens: 1, shields: 1 },
  { stars: 30, label: 'Golden Star Vault', xpReward: 300, spinTokens: 2, shields: 1 },
  { stars: 50, label: 'Emerald Mega Vault', xpReward: 450, spinTokens: 2, shields: 2 },
  { stars: 75, label: 'Diamond Vault', xpReward: 700, spinTokens: 3, shields: 2 },
  { stars: 100, label: 'Cosmic Crown Vault', xpReward: 1000, spinTokens: 5, shields: 3 },
];

// --- #15 7-Day Escalating Login Calendar ---
export const LOGIN_CALENDAR_REWARDS = [
  { day: 1, title: 'Day 1', xp: 25, spinTokens: 0, shields: 0, tag: '+25 XP' },
  { day: 2, title: 'Day 2', xp: 40, spinTokens: 1, shields: 0, tag: '+40 XP · 1 Spin' },
  { day: 3, title: 'Day 3', xp: 60, spinTokens: 0, shields: 1, tag: '+60 XP · 1 Shield' },
  { day: 4, title: 'Day 4', xp: 85, spinTokens: 1, shields: 0, tag: '+85 XP · 1 Spin' },
  { day: 5, title: 'Day 5', xp: 110, spinTokens: 1, shields: 0, tag: '+110 XP · 1 Spin' },
  { day: 6, title: 'Day 6', xp: 150, spinTokens: 1, shields: 1, tag: '+150 XP · Shield' },
  { day: 7, title: 'Day 7 Chest', xp: 250, spinTokens: 2, shields: 1, tag: 'Legendary Chest!' },
];

// --- #18 Lucky Spin Wheel Segments ---
export interface WheelSegment {
  id: string;
  label: string;
  shortLabel: string;
  xp: number;
  shields: number;
  spinTokens: number;
  dropSticker?: boolean;
  color: string;
}

export const WHEEL_SEGMENTS: WheelSegment[] = [
  { id: 'w_xp50', label: '+50 Bonus XP', shortLabel: '+50 XP', xp: 50, shields: 0, spinTokens: 0, color: '#38BDF8' },
  { id: 'w_shield', label: 'Streak Shield + 30 XP', shortLabel: 'Shield', xp: 30, shields: 1, spinTokens: 0, color: '#34D399' },
  { id: 'w_xp100', label: '+100 Bonus XP', shortLabel: '+100 XP', xp: 100, shields: 0, spinTokens: 0, color: '#F59E0B' },
  { id: 'w_sticker', label: 'Rare Sticker + 40 XP', shortLabel: 'Sticker', xp: 40, shields: 0, spinTokens: 0, dropSticker: true, color: '#A855F7' },
  { id: 'w_xp75', label: '+75 Bonus XP', shortLabel: '+75 XP', xp: 75, shields: 0, spinTokens: 0, color: '#FB7185' },
  { id: 'w_jackpot', label: 'JACKPOT +250 XP!', shortLabel: '250 XP!', xp: 250, shields: 1, spinTokens: 0, color: '#EAB308' },
];

// --- #17 Rotating 3-Slot Daily + 2 Weekly Bounties ---
export function getWeekKey(date = new Date()): string {
  const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  const dayNum = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil(((d.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
  return `${d.getUTCFullYear()}-W${String(weekNo).padStart(2, '0')}`;
}

export function computeBountyBoard(
  metrics: DashboardMetrics,
  reviewLogs: ReviewLog[],
  gamState: GamificationState,
  todayStr: string
): BountyStatus[] {
  const weekKey = getWeekKey();
  const dailyClaimed = new Set(gamState.bountyClaimed[todayStr] || []);
  const weeklyClaimed = new Set(gamState.bountyClaimed[weekKey] || []);

  const daySeed = todayStr.split('-').reduce((acc, s) => acc * 31 + parseInt(s, 10), 7);
  const dailyPool = [
    {
      id: 'b_daily_speed',
      title: 'Flash Striker',
      description: 'Score 4 Blitz answers (<1.5s) today',
      current: Math.min(4, metrics.todayBlitzCount),
      target: 4,
      xpReward: 65,
      spinReward: 1,
    },
    {
      id: 'b_daily_12',
      title: 'Sharp Mind 12',
      description: 'Answer 12 questions correctly today',
      current: Math.min(12, metrics.todayCorrectCount),
      target: 12,
      xpReward: 75,
      spinReward: 1,
    },
    {
      id: 'b_daily_domains',
      title: 'Realm Hopper',
      description: 'Play across 4 subjects today',
      current: Math.min(4, metrics.todayDomainsCount),
      target: 4,
      xpReward: 60,
      spinReward: 0,
    },
    {
      id: 'b_daily_volume',
      title: 'Steady Climber',
      description: 'Complete 15 total questions today',
      current: Math.min(15, metrics.todayReviewedCount),
      target: 15,
      xpReward: 70,
      spinReward: 1,
    },
  ];

  // Rotate 3 daily bounties smoothly
  const startIdx = Math.abs(daySeed) % dailyPool.length;
  const selectedDaily = [0, 1, 2].map((offset) => {
    const item = dailyPool[(startIdx + offset) % dailyPool.length];
    return {
      ...item,
      scope: 'daily' as const,
      completed: item.current >= item.target,
      claimed: dailyClaimed.has(item.id),
    };
  });

  const weeklyXPVal = gamState.weeklyXP.weekKey === weekKey ? gamState.weeklyXP.xp : 0;
  const weeklyCorrect = reviewLogs.filter((l) => l.correct && getWeekKey(new Date(l.reviewedAt)) === weekKey).length;

  const weeklyDefs = [
    {
      id: 'b_weekly_xp',
      scope: 'weekly' as const,
      title: 'Weekly Trailblazer',
      description: 'Earn 400 League XP this week',
      current: Math.min(400, weeklyXPVal),
      target: 400,
      xpReward: 180,
      spinReward: 2,
      completed: weeklyXPVal >= 400,
      claimed: weeklyClaimed.has('b_weekly_xp'),
    },
    {
      id: 'b_weekly_correct',
      scope: 'weekly' as const,
      title: 'Master Scholar 40',
      description: 'Answer 40 questions right this week',
      current: Math.min(40, weeklyCorrect),
      target: 40,
      xpReward: 150,
      spinReward: 1,
      completed: weeklyCorrect >= 40,
      claimed: weeklyClaimed.has('b_weekly_correct'),
    },
  ];

  return [...selectedDaily, ...weeklyDefs];
}

// --- #19 Limited-Time Weekend Blitz Events ---
export function getActiveWeekendEvent(now = new Date()): {
  active: boolean;
  title: string;
  subtitle: string;
  boostedDomainLabel: string;
} | null {
  const day = now.getDay(); // 0 Sun, 5 Fri, 6 Sat
  if (day !== 0 && day !== 5 && day !== 6) return null;
  const weekNum = Math.floor(now.getTime() / (7 * 86400000));
  const events = [
    { title: 'Weekend Space & Earth Blitz!', subtitle: '1.5x Bonus XP on every question all weekend!', domain: 'Astronomy & Earth' },
    { title: 'Weekend Science Surge!', subtitle: '1.5x Bonus XP across every quiz round!', domain: 'Chemistry' },
    { title: 'Weekend Explorer Rush!', subtitle: '1.5x Bonus XP on every correct answer!', domain: 'Geography' },
  ];
  const chosen = events[weekNum % events.length];
  return {
    active: true,
    title: chosen.title,
    subtitle: chosen.subtitle,
    boostedDomainLabel: chosen.domain,
  };
}

// --- #22 Seasonal Division Leagues ---
const LEAGUE_TIERS: Array<{ id: string; name: string; minWeeklyXP: number; accentClass: string }> = [
  { id: 'bronze', name: 'Bronze League', minWeeklyXP: 0, accentClass: 'text-amber-700 dark:text-amber-300 border-amber-300 bg-amber-50 dark:bg-amber-950/30' },
  { id: 'silver', name: 'Silver League', minWeeklyXP: 150, accentClass: 'text-sky-700 dark:text-sky-300 border-sky-300 bg-sky-50 dark:bg-sky-950/30' },
  { id: 'gold', name: 'Gold League', minWeeklyXP: 350, accentClass: 'text-yellow-700 dark:text-yellow-300 border-yellow-400 bg-yellow-50 dark:bg-yellow-950/30' },
  { id: 'sapphire', name: 'Sapphire League', minWeeklyXP: 700, accentClass: 'text-indigo-700 dark:text-indigo-300 border-indigo-400 bg-indigo-50 dark:bg-indigo-950/30' },
  { id: 'diamond', name: 'Diamond League', minWeeklyXP: 1200, accentClass: 'text-cyan-700 dark:text-cyan-300 border-cyan-400 bg-cyan-50 dark:bg-cyan-950/30' },
  { id: 'champion', name: 'Champion League', minWeeklyXP: 2000, accentClass: 'text-purple-700 dark:text-purple-300 border-purple-400 bg-purple-50 dark:bg-purple-950/30' },
];

export function computeWeeklyLeague(weeklyXP: number): LeagueTierInfo {
  let idx = 0;
  for (let i = 0; i < LEAGUE_TIERS.length; i++) {
    if (weeklyXP >= LEAGUE_TIERS[i].minWeeklyXP) idx = i;
  }
  const current = LEAGUE_TIERS[idx];
  const next = LEAGUE_TIERS[idx + 1] ?? null;
  return {
    ...current,
    nextLeagueName: next ? next.name : null,
    xpToNext: next ? Math.max(0, next.minWeeklyXP - weeklyXP) : 0,
  };
}

// --- #21 Simulated Rival Bots Ladder ---
export function computeRivalLadder(
  playerName: string,
  playerXP: number,
  playerAvatar: GamificationState['equippedFrame'] extends string ? 'owl' | 'chemistry' | 'history' | 'nature' | 'castle' | 'trophy' : 'owl',
  playerTitle: string
): RivalEntry[] {
  const hourDrift = new Date().getHours() * 3;
  const baseOffsets = [
    { id: 'bot_1', name: 'Sparky Fox', avatarId: 'nature' as const, title: 'Speed Demon', delta: -Math.max(20, Math.round(playerXP * 0.14)) },
    { id: 'bot_2', name: 'Nova Panda', avatarId: 'chemistry' as const, title: 'Curious Explorer', delta: -Math.max(5, Math.round(playerXP * 0.04)) },
    { id: 'bot_3', name: 'Captain Comet', avatarId: 'castle' as const, title: 'Boss Slayer', delta: 45 + hourDrift },
    { id: 'bot_4', name: 'Aurora Owl', avatarId: 'trophy' as const, title: 'Grand Explorer', delta: 135 + hourDrift * 2 },
  ];

  const list: RivalEntry[] = [
    ...baseOffsets.map((b) => ({
      id: b.id,
      name: b.name,
      avatarId: b.avatarId,
      title: b.title,
      xp: Math.max(15, playerXP + b.delta),
    })),
    {
      id: 'player_self',
      name: playerName,
      avatarId: playerAvatar,
      title: playerTitle,
      xp: playerXP,
      isPlayer: true,
    },
  ];

  return list.sort((a, b) => b.xp - a.xp);
}

// --- #3 Boss Battle Checkpoints ---
const BOSS_NAMES = [
  'Meadow Titan',
  'Cloud Gargoyle',
  'Citadel Knight',
  'Frost Yeti',
  'Jungle Hydra',
  'Coral Leviathan',
  'Ember Dragon',
  'Crystal Sphinx',
];

export function isBossLevel(level: number): boolean {
  return level > 0 && (level % 5 === 0 || level % 10 === 0);
}

export function getBossInfoForLevel(level: number): {
  isBoss: boolean;
  bossName: string;
  rewardMultiplier: number;
} {
  if (!isBossLevel(level)) {
    return { isBoss: false, bossName: '', rewardMultiplier: 1 };
  }
  const idx = Math.floor(level / 5) % BOSS_NAMES.length;
  return {
    isBoss: true,
    bossName: level % 10 === 0 ? `Grand ${BOSS_NAMES[idx]}` : BOSS_NAMES[idx],
    rewardMultiplier: 3,
  };
}

// --- #2 Mystery Chest Drops ---
export function rollMysteryChest(
  source: string,
  unlockedStickers: string[],
  guaranteeRare = false
): ChestReward {
  const rand = Math.random();
  const baseXP = guaranteeRare ? 90 + Math.floor(Math.random() * 60) : 45 + Math.floor(Math.random() * 55);
  const shields = guaranteeRare || rand > 0.68 ? 1 : 0;
  const spinTokens = guaranteeRare || rand < 0.45 ? 1 : 0;

  const lockedStickers = STICKERS_CATALOG.filter((s) => !unlockedStickers.includes(s.id));
  let sticker: StickerDef | null = null;
  if (lockedStickers.length > 0 && (guaranteeRare || rand > 0.4)) {
    sticker = lockedStickers[Math.floor(Math.random() * lockedStickers.length)];
  }

  return {
    source,
    xp: baseXP,
    shields,
    spinTokens,
    sticker,
  };
}

export function syncCosmeticUnlocks(
  gam: GamificationState,
  opts: {
    currentLevel: number;
    totalXP: number;
    totalReviews: number;
    totalStars: number;
    fastestCorrectMs: number | null;
    bestComboEver: number;
  }
): GamificationState {
  const nextFrames = new Set<AvatarFrameId>(gam.unlockedFrames);
  nextFrames.add('classic');
  if (opts.currentLevel >= 3) nextFrames.add('sunburst');
  if (gam.bossesDefeated >= 1) nextFrames.add('emerald');
  if (gam.unlockedStickers.length >= 5) nextFrames.add('cosmos');
  if (opts.totalStars >= 15) nextFrames.add('champion');

  const nextSkins = new Set<CardSkinId>(gam.unlockedCardSkins);
  nextSkins.add('storybook');
  if (opts.currentLevel >= 4) nextSkins.add('midnight');
  if (opts.totalReviews >= 25) nextSkins.add('forest');
  if (gam.bossesDefeated >= 2 || opts.totalStars >= 30) nextSkins.add('royalgold');

  const nextTitles = new Set<PlayerTitleId>(gam.unlockedTitles);
  nextTitles.add('rookie');
  if (opts.fastestCorrectMs !== null && opts.fastestCorrectMs <= 1200) nextTitles.add('speed_demon');
  if (opts.bestComboEver >= 7) nextTitles.add('zero_miss');
  if (gam.unlockedFacts.length >= 3) nextTitles.add('night_owl');
  if (gam.bossesDefeated >= 1) nextTitles.add('boss_slayer');
  if (opts.totalXP >= 1000) nextTitles.add('grand_explorer');

  const changed =
    nextFrames.size !== gam.unlockedFrames.length ||
    nextSkins.size !== gam.unlockedCardSkins.length ||
    nextTitles.size !== gam.unlockedTitles.length;

  if (!changed) return gam;
  return {
    ...gam,
    unlockedFrames: Array.from(nextFrames),
    unlockedCardSkins: Array.from(nextSkins),
    unlockedTitles: Array.from(nextTitles),
  };
}

