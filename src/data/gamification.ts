import { AwardStatus, DailyMissionStatus, DashboardMetrics, ReviewLog } from '../types/study';
import { TOTAL_ROADMAP_LEVELS, XP_PER_CORRECT } from './roadmapLevels';

export interface QuestionXPBreakdown {
  baseXP: number;
  speedBonus: number;
  comboBonus: number;
  multiplier: number;
  total: number;
  tag: string | null;
}

export function calculateQuestionXP(options: {
  correct: boolean;
  elapsedMs: number;
  newCombo: number;
  doubleXPActive: boolean;
}): QuestionXPBreakdown {
  if (!options.correct) {
    return { baseXP: 0, speedBonus: 0, comboBonus: 0, multiplier: 1, total: 0, tag: null };
  }

  const baseXP = XP_PER_CORRECT;
  const speedBonus = options.elapsedMs <= 1500 ? 5 : options.elapsedMs <= 2600 ? 2 : 0;
  const comboBonus = options.newCombo >= 2 ? Math.min(10, (options.newCombo - 1) * 2) : 0;
  const multiplier = options.doubleXPActive ? 2 : 1;
  const total = (baseXP + speedBonus + comboBonus) * multiplier;

  let tag: string | null = null;
  if (options.doubleXPActive) tag = '2x Boost!';
  else if (speedBonus >= 5) tag = 'Blitz!';
  else if (comboBonus >= 4) tag = `${options.newCombo}x Streak!`;

  return { baseXP, speedBonus, comboBonus, multiplier, total, tag };
}

export function calculateRoundClearBonus(correctCount: number, totalCount: number): {
  stars: 1 | 2 | 3;
  clearBonusXP: number;
  rankLabel: string;
} {
  if (totalCount <= 0) return { stars: 1, clearBonusXP: 0, rankLabel: 'Explorer' };
  const pct = (correctCount / totalCount) * 100;
  if (pct === 100) {
    return { stars: 3, clearBonusXP: 50, rankLabel: 'Perfect Victory!' };
  }
  if (pct >= 75) {
    return { stars: 3, clearBonusXP: 25, rankLabel: '3-Star Clear!' };
  }
  if (pct >= 50) {
    return { stars: 2, clearBonusXP: 15, rankLabel: '2-Star Clear!' };
  }
  return { stars: 1, clearBonusXP: 5, rankLabel: 'Stage Complete' };
}

/**
 * Deterministic Explorer Position climbing from #1,200,000,000 toward #1 Champion
 * so every single XP visibly advances the player's standing.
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

  // Fast rewarding climb on early XP, smoothly tapering toward #1 at legendary scale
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
