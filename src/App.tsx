import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { BarChart3, Download, Gift, Settings, Sparkles, Trophy, User, WifiOff } from 'lucide-react';
import {
  AvatarFrameId,
  BountyStatus,
  CardSkinId,
  ChestReward,
  Deck,
  DifficultyMode,
  FactCardEntry,
  GamificationState,
  PlayerTitleId,
  Question,
  QuestionNote,
  ReviewLog,
  ReviewRating,
  SRSState,
  ScholarProfile,
  StudyPreferences,
} from './types/study';
import {
  DEFAULT_GAMIFICATION_STATE,
  DEFAULT_PREFERENCES,
  DEFAULT_PROFILE,
  computeDashboardMetrics,
  exportAllOfflineData,
  getMissedCardIds,
  importOfflineData,
  initializeStorage,
  resetAllProgress,
  saveBonusXP,
  saveClaimedMissions,
  saveDailyChallengeDate,
  saveFlaggedIds,
  saveGamificationState,
  saveLevelStars,
  savePreferences,
  saveQuestionNote,
  saveReviewLog,
  saveRewardedAwardIds,
  saveSRSState,
  saveScholarProfile,
} from './db/storage';
import { TOTAL_BANK_QUESTIONS, getBankQuestionByIndex, sampleBankQuestions } from './data/questionBank';
import {
  LEVELS_PER_TIER,
  RoadmapLevelInfo,
  TOTAL_ROADMAP_LEVELS,
  XP_PER_CORRECT,
  computeLevelProgress,
  getLevelInfo,
} from './data/roadmapLevels';
import {
  LOGIN_CALENDAR_REWARDS,
  STAR_VAULT_MILESTONES,
  STICKERS_CATALOG,
  WheelSegment,
  computeAwards,
  computeBountyBoard,
  computeDailyMissions,
  computeExplorerPosition,
  computeWeeklyLeague,
  getActiveWeekendEvent,
  getBossInfoForLevel,
  getWeekKey,
  rollMysteryChest,
  syncCosmeticUnlocks,
} from './data/gamification';
import { calculateNextSRS, createInitialSRSState } from './utils/srs';
import { HapticPattern, triggerHaptic } from './utils/haptics';
import { useOnlineStatus, usePWAInstall } from './hooks/usePWAInstall';
import { DashboardView } from './components/DashboardView';
import { GoldenRoadmap } from './components/GoldenRoadmap';
import { StudySessionView } from './components/StudySessionView';
import { StatisticsView } from './components/StatisticsView';
import { ProfileView } from './components/ProfileView';
import { SettingsView } from './components/SettingsView';
import { ArcadeTabId, ArcadeView } from './components/ArcadeView';
import { MysteryChestModal } from './components/MysteryChestModal';
import { CommandPaletteModal } from './components/CommandPaletteModal';
import { TopicPickerModal } from './components/TopicPickerModal';

type AppView = 'dashboard' | 'roadmap' | 'quiz' | 'arcade' | 'stats' | 'profile' | 'settings';

function getInitialViewFromUrl(): AppView {
  if (typeof window === 'undefined') return 'dashboard';
  const param = new URLSearchParams(window.location.search).get('view');
  if (
    param === 'settings' ||
    param === 'profile' ||
    param === 'stats' ||
    param === 'roadmap' ||
    param === 'arcade'
  ) {
    return param;
  }
  return 'dashboard';
}

function getCryptoSeed(): number {
  if (typeof window !== 'undefined' && window.crypto?.getRandomValues) {
    const arr = new Uint32Array(1);
    window.crypto.getRandomValues(arr);
    return arr[0];
  }
  return (Date.now() ^ Math.floor(Math.random() * 0xffffffff)) >>> 0;
}

function formatDateKey(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function getTodayDateString(): string {
  return formatDateKey(new Date());
}

export default function App() {
  const [ready, setReady] = useState(false);
  const [activeView, setActiveView] = useState<AppView>(getInitialViewFromUrl);
  const [arcadeTab, setArcadeTab] = useState<ArcadeTabId>('rewards');
  const [roadmapInitialLevel, setRoadmapInitialLevel] = useState<number | null>(null);
  const [showPalette, setShowPalette] = useState(false);
  const [showTopicPicker, setShowTopicPicker] = useState(false);

  const [srsStates, setSrsStates] = useState<Record<string, SRSState>>({});
  const [reviewLogs, setReviewLogs] = useState<ReviewLog[]>([]);
  const [preferences, setPreferences] = useState<StudyPreferences>(DEFAULT_PREFERENCES);
  const [profile, setProfile] = useState<ScholarProfile>(DEFAULT_PROFILE);
  const [flaggedIds, setFlaggedIds] = useState<string[]>([]);
  const [notes, setNotes] = useState<Record<string, QuestionNote>>({});
  const [dailyChallengeDate, setDailyChallengeDate] = useState<string | null>(null);
  const [bonusXP, setBonusXP] = useState(0);
  const [levelStars, setLevelStars] = useState<Record<number, 1 | 2 | 3>>({});
  const [claimedMissions, setClaimedMissions] = useState<Record<string, string[]>>({});
  const [rewardedAwardIds, setRewardedAwardIds] = useState<string[]>([]);
  const [gamification, setGamification] = useState<GamificationState>(DEFAULT_GAMIFICATION_STATE);
  const [pendingChest, setPendingChest] = useState<ChestReward | null>(null);
  const [unlockToast, setUnlockToast] = useState<{ title: string; xp: number; sub?: string } | null>(null);

  const sessionNonceRef = useRef(0);
  const syncChannelRef = useRef<BroadcastChannel | null>(null);
  const gamificationRef = useRef<GamificationState>(DEFAULT_GAMIFICATION_STATE);
  gamificationRef.current = gamification;

  const [sessionConfig, setSessionConfig] = useState<{
    deck: Deck;
    questions: Question[];
    startLevel: number;
    key: number;
    isDaily?: boolean;
    isSuddenDeath?: boolean;
    secretIslandIndex?: number;
    activeLevelNumber?: number;
    retryArgs: () => void;
  } | null>(null);

  const isOnline = useOnlineStatus();
  const { isInstallable, isInstalled, install } = usePWAInstall();

  const commitGamification = useCallback(
    (updater: (prev: GamificationState) => GamificationState) => {
      const next = updater(gamificationRef.current);
      gamificationRef.current = next;
      setGamification(next);
      void saveGamificationState(next).then(() => {
        syncChannelRef.current?.postMessage({ type: 'refresh' });
      });
      return next;
    },
    []
  );

  const loadAll = useCallback(async () => {
    const data = await initializeStorage();
    setSrsStates(data.srsStates);
    setReviewLogs(data.reviewLogs);
    setPreferences(data.preferences);
    setProfile(data.profile);
    setFlaggedIds(data.flaggedIds);
    setNotes(data.notes);
    setDailyChallengeDate(data.dailyChallengeDate);
    setBonusXP(data.bonusXP);
    setLevelStars(data.levelStars);
    setClaimedMissions(data.claimedMissions);
    setRewardedAwardIds(data.rewardedAwardIds);

    let nextGam = data.gamificationState || DEFAULT_GAMIFICATION_STATE;
    let gamChanged = false;

    // Roll weekly XP cleanly on new ISO week
    const currWeekKey = getWeekKey();
    if (nextGam.weeklyXP.weekKey !== currWeekKey) {
      nextGam = { ...nextGam, weeklyXP: { weekKey: currWeekKey, xp: 0 } };
      gamChanged = true;
    }

    // #16 Auto-Equip Streak Freeze Shield if user missed yesterday
    const now = new Date();
    const todayKey = formatDateKey(now);
    const yest = new Date(now);
    yest.setDate(yest.getDate() - 1);
    const yesterdayKey = formatDateKey(yest);
    const twoDays = new Date(now);
    twoDays.setDate(twoDays.getDate() - 2);
    const twoDaysKey = formatDateKey(twoDays);

    const activeDays = new Set<string>(nextGam.activeStreakDates || []);
    for (const log of data.reviewLogs) {
      activeDays.add(formatDateKey(new Date(log.reviewedAt)));
    }
    if (
      !activeDays.has(todayKey) &&
      !activeDays.has(yesterdayKey) &&
      activeDays.has(twoDaysKey) &&
      nextGam.shields > 0 &&
      nextGam.lastShieldSaveDate !== yesterdayKey
    ) {
      nextGam = {
        ...nextGam,
        shields: nextGam.shields - 1,
        activeStreakDates: [...nextGam.activeStreakDates, yesterdayKey],
        lastShieldSaveDate: yesterdayKey,
      };
      gamChanged = true;
      setUnlockToast({
        title: 'Streak Shield Saved Your Streak!',
        xp: 0,
        sub: `${nextGam.shields} Shield${nextGam.shields === 1 ? '' : 's'} remaining`,
      });
    }

    gamificationRef.current = nextGam;
    setGamification(nextGam);
    if (gamChanged) {
      void saveGamificationState(nextGam);
    }
    setReady(true);
  }, []);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  // Cross-tab state sync
  useEffect(() => {
    if (typeof BroadcastChannel === 'undefined') return;
    const channel = new BroadcastChannel('quizup-state-sync');
    syncChannelRef.current = channel;
    channel.onmessage = (event) => {
      if (event.data?.type === 'refresh') {
        void loadAll();
      }
    };
    return () => {
      channel.close();
      syncChannelRef.current = null;
    };
  }, [loadAll]);

  // Keep URL query param synced for Settings / Profile / Stats / Roadmap / Arcade deep-linking
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const url = new URL(window.location.href);
    if (
      activeView === 'settings' ||
      activeView === 'profile' ||
      activeView === 'stats' ||
      activeView === 'roadmap' ||
      activeView === 'arcade'
    ) {
      url.searchParams.set('view', activeView);
    } else {
      url.searchParams.delete('view');
    }
    window.history.replaceState({}, '', url.toString());
  }, [activeView]);

  useEffect(() => {
    const root = document.documentElement;
    if (preferences.theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [preferences.theme]);

  // Global Cmd+K / Ctrl+K shortcut for Command Palette
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setShowPalette((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const haptic = useCallback(
    (pattern: HapticPattern = 'tap', comboCount?: number) => {
      triggerHaptic(pattern, {
        hapticsEnabled: preferences.hapticsEnabled,
        soundEnabled: preferences.soundEnabled,
        comboCount,
      });
    },
    [preferences.hapticsEnabled, preferences.soundEnabled]
  );

  const metrics = useMemo(
    () => computeDashboardMetrics(srsStates, reviewLogs, preferences, flaggedIds, gamification),
    [flaggedIds, gamification, preferences, reviewLogs, srsStates]
  );

  // Compute total XP from base +10 XP per correct answer + speed/combo/2x question bonuses + clear/mission/award bonusXP
  const levelProgress = useMemo(() => {
    let correctCount = 0;
    let extraQuestionXP = 0;
    for (const log of reviewLogs) {
      if (log.correct) {
        correctCount += 1;
        if (typeof log.xpEarned === 'number' && log.xpEarned > XP_PER_CORRECT) {
          extraQuestionXP += log.xpEarned - XP_PER_CORRECT;
        }
      }
    }
    return computeLevelProgress(correctCount, bonusXP + extraQuestionXP);
  }, [bonusXP, reviewLogs]);

  const explorerRank = useMemo(
    () => computeExplorerPosition(levelProgress.totalXP, metrics.retentionRate, levelProgress.currentLevel),
    [levelProgress.currentLevel, levelProgress.totalXP, metrics.retentionRate]
  );

  const todayStr = getTodayDateString();
  const dailyCompleted = dailyChallengeDate === todayStr;

  const todayClaimedIds = claimedMissions[todayStr] || [];
  const missions = useMemo(
    () => computeDailyMissions(metrics, todayClaimedIds),
    [metrics, todayClaimedIds]
  );

  const totalStars = useMemo(
    () => Object.values(levelStars).reduce((sum, s) => sum + s, 0),
    [levelStars]
  );

  const bounties = useMemo(
    () => computeBountyBoard(metrics, reviewLogs, gamification, todayStr),
    [gamification, metrics, reviewLogs, todayStr]
  );

  const weekendEvent = useMemo(() => getActiveWeekendEvent(), []);
  const weeklyLeague = useMemo(
    () => computeWeeklyLeague(gamification.weeklyXP.xp),
    [gamification.weeklyXP.xp]
  );

  const arcadeReadyCount = useMemo(() => {
    const checkInReady = gamification.lastCheckInDate !== todayStr ? 1 : 0;
    const bountiesReady = bounties.filter((b) => b.completed && !b.claimed).length;
    const vaultsReady = STAR_VAULT_MILESTONES.filter(
      (v) => totalStars >= v.stars && !gamification.claimedStarVaults.includes(v.stars)
    ).length;
    return checkInReady + gamification.spinTokens + bountiesReady + vaultsReady;
  }, [bounties, gamification.claimedStarVaults, gamification.lastCheckInDate, gamification.spinTokens, todayStr, totalStars]);

  const awards = useMemo(
    () => computeAwards(metrics, reviewLogs, levelProgress.totalXP, levelProgress.currentLevel, levelStars),
    [levelProgress.currentLevel, levelProgress.totalXP, levelStars, metrics, reviewLogs]
  );

  // Auto-grant XP reward once whenever an Award unlocks
  useEffect(() => {
    if (!ready) return;
    const rewardedSet = new Set(rewardedAwardIds);
    const newlyEarned = awards.filter((a) => a.earned && !rewardedSet.has(a.id));
    if (newlyEarned.length === 0) return;

    const addedXP = newlyEarned.reduce((sum, a) => sum + a.xpReward, 0);
    const nextRewarded = [...rewardedAwardIds, ...newlyEarned.map((a) => a.id)];
    const nextBonus = bonusXP + addedXP;

    setRewardedAwardIds(nextRewarded);
    setBonusXP(nextBonus);
    setUnlockToast({
      title: newlyEarned.length === 1 ? `Award Unlocked: ${newlyEarned[0].title}!` : `${newlyEarned.length} New Awards Unlocked!`,
      xp: addedXP,
    });

    void Promise.all([saveRewardedAwardIds(nextRewarded), saveBonusXP(nextBonus)]).then(() => {
      syncChannelRef.current?.postMessage({ type: 'refresh' });
    });
  }, [awards, bonusXP, ready, rewardedAwardIds]);

  // #18 Auto Spin Tokens on Level-Up / Daily Goal + Cosmetic Frame/Skin/Title Unlocks
  useEffect(() => {
    if (!ready) return;
    const curr = gamificationRef.current;
    let next = curr;
    let changed = false;

    if (levelProgress.currentLevel > curr.lastRewardedLevel) {
      const gained = Math.min(5, levelProgress.currentLevel - curr.lastRewardedLevel);
      next = {
        ...next,
        spinTokens: next.spinTokens + gained,
        lastRewardedLevel: levelProgress.currentLevel,
      };
      changed = true;
      setUnlockToast({
        title: `Level ${levelProgress.currentLevel} Reached!`,
        xp: 0,
        sub: `+${gained} Lucky Wheel Spin Token${gained === 1 ? '' : 's'}!`,
      });
    }

    if (
      metrics.todayReviewedCount >= preferences.dailyGoal &&
      curr.lastDailyGoalRewardDate !== todayStr
    ) {
      next = {
        ...next,
        spinTokens: next.spinTokens + 1,
        lastDailyGoalRewardDate: todayStr,
      };
      changed = true;
      setUnlockToast({
        title: 'Daily Goal Crushed!',
        xp: 0,
        sub: '+1 Lucky Wheel Spin Token earned!',
      });
    }

    const synced = syncCosmeticUnlocks(next, {
      currentLevel: levelProgress.currentLevel,
      totalXP: levelProgress.totalXP,
      totalReviews: reviewLogs.length,
      totalStars,
      fastestCorrectMs: metrics.fastestCorrectMs,
      bestComboEver: metrics.bestComboEver,
    });
    if (synced !== next) {
      next = synced;
      changed = true;
    }

    if (changed) {
      gamificationRef.current = next;
      setGamification(next);
      void saveGamificationState(next);
    }
  }, [
    levelProgress.currentLevel,
    levelProgress.totalXP,
    metrics.bestComboEver,
    metrics.fastestCorrectMs,
    metrics.todayReviewedCount,
    preferences.dailyGoal,
    ready,
    reviewLogs.length,
    todayStr,
    totalStars,
  ]);

  useEffect(() => {
    if (!unlockToast) return;
    const t = window.setTimeout(() => setUnlockToast(null), 4000);
    return () => window.clearTimeout(t);
  }, [unlockToast]);

  const seenQuestionIds = useMemo(() => new Set(Object.keys(srsStates)), [srsStates]);

  const startLevelSession = useCallback(
    (levelInfo: RoadmapLevelInfo) => {
      const effectiveMode: DifficultyMode =
        preferences.difficultyMode !== 'progressive'
          ? preferences.difficultyMode
          : levelInfo.difficultyMode;

      sessionNonceRef.current += 1;
      const randomSeed = (getCryptoSeed() ^ (Date.now() >>> 0) ^ (sessionNonceRef.current * 65537)) >>> 0;

      const levelDeck: Deck = {
        id: 'deck-universal',
        title: `Lv ${levelInfo.level.toLocaleString('en-US')} · ${levelInfo.label}`,
        description: `${levelInfo.realmName} · ${levelInfo.kindLabel}`,
        createdAt: Date.now(),
        lastStudiedAt: Date.now(),
        isSystem: true,
        questionCount: levelInfo.questionCount,
      };

      const qs = sampleBankQuestions({
        count: levelInfo.questionCount,
        offset: 0,
        span: TOTAL_BANK_QUESTIONS,
        seed: randomSeed,
        difficultyMode: effectiveMode,
        levelHint: levelInfo.level,
        domainFilters: preferences.selectedTopics,
        excludeIds: seenQuestionIds,
      });

      setSessionConfig({
        deck: levelDeck,
        questions: qs,
        startLevel: levelProgress.currentLevel,
        key: Date.now() + sessionNonceRef.current,
        activeLevelNumber: levelInfo.level,
        retryArgs: () => startLevelSession(levelInfo),
      });
      setActiveView('quiz');
    },
    [levelProgress.currentLevel, preferences.difficultyMode, preferences.selectedTopics, seenQuestionIds]
  );

  const startDomainSprint = useCallback(
    (domainId: string, label: string) => {
      sessionNonceRef.current += 1;
      const randomSeed = (getCryptoSeed() ^ (Date.now() >>> 0) ^ (sessionNonceRef.current * 4099)) >>> 0;
      const sprintCount = preferences.quizLength || 10;
      const qs = sampleBankQuestions({
        count: sprintCount,
        offset: 0,
        span: TOTAL_BANK_QUESTIONS,
        seed: randomSeed,
        difficultyMode: preferences.difficultyMode,
        levelHint: levelProgress.currentLevel,
        domainFilter: domainId,
        excludeIds: seenQuestionIds,
      });
      const domDeck: Deck = {
        id: 'deck-universal',
        title: `${label} Sprint`,
        description: `${sprintCount} non-repeating ${label} questions`,
        createdAt: Date.now(),
        lastStudiedAt: Date.now(),
        isSystem: true,
        questionCount: qs.length,
      };
      setSessionConfig({
        deck: domDeck,
        questions: qs,
        startLevel: levelProgress.currentLevel,
        key: Date.now() + sessionNonceRef.current,
        retryArgs: () => startDomainSprint(domainId, label),
      });
      setActiveView('quiz');
    },
    [levelProgress.currentLevel, preferences.difficultyMode, preferences.quizLength, seenQuestionIds]
  );

  const startDailyChallenge = useCallback(() => {
    const daySeed = todayStr
      .split('-')
      .reduce((acc, part) => acc * 131 + parseInt(part, 10), 17);
    const qs = sampleBankQuestions({
      count: 12,
      offset: 0,
      span: TOTAL_BANK_QUESTIONS,
      seed: daySeed,
      difficultyMode: 'progressive',
      levelHint: Math.max(10, levelProgress.currentLevel),
      domainFilters: preferences.selectedTopics,
      excludeIds: seenQuestionIds,
    });
    const dailyDeck: Deck = {
      id: 'deck-universal',
      title: `Daily Quest · ${todayStr}`,
      description: '12 cross-topic MCQs for today',
      createdAt: Date.now(),
      lastStudiedAt: Date.now(),
      isSystem: true,
      questionCount: qs.length,
    };
    setSessionConfig({
      deck: dailyDeck,
      questions: qs,
      startLevel: levelProgress.currentLevel,
      key: Date.now(),
      isDaily: true,
      retryArgs: () => startDailyChallenge(),
    });
    setActiveView('quiz');
  }, [levelProgress.currentLevel, preferences.selectedTopics, seenQuestionIds, todayStr]);

  const startCustomQuestionList = useCallback(
    (title: string, list: Question[]) => {
      const sorted = [...list].sort((a, b) => a.difficulty - b.difficulty);
      const customDeck: Deck = {
        id: 'deck-universal',
        title,
        description: 'Targeted MCQ review',
        createdAt: Date.now(),
        lastStudiedAt: Date.now(),
        isSystem: true,
        questionCount: sorted.length,
      };

      setSessionConfig({
        deck: customDeck,
        questions: sorted,
        startLevel: levelProgress.currentLevel,
        key: Date.now(),
        retryArgs: () => startCustomQuestionList(title, sorted),
      });
      setActiveView('quiz');
    },
    [levelProgress.currentLevel]
  );

  const handleStartDueReview = useCallback(() => {
    const now = Date.now();
    const dueQs: Question[] = [];
    for (const st of Object.values(srsStates)) {
      if (st.dueAt <= now && st.cardId.startsWith('bank-')) {
        const idx = parseInt(st.cardId.replace('bank-', ''), 10);
        if (!Number.isNaN(idx)) dueQs.push(getBankQuestionByIndex(idx));
      }
      if (dueQs.length >= 20) break;
    }
    if (dueQs.length > 0) {
      startCustomQuestionList('Due Spaced Review', dueQs);
    }
  }, [srsStates, startCustomQuestionList]);

  const handleDrillMissed = useCallback(() => {
    const missedIds = getMissedCardIds(reviewLogs);
    const qs = missedIds
      .slice(0, 20)
      .map((id) => {
        const idx = parseInt(id.replace('bank-', ''), 10);
        return Number.isNaN(idx) ? null : getBankQuestionByIndex(idx);
      })
      .filter((q): q is Question => q !== null);
    if (qs.length > 0) {
      startCustomQuestionList('Missed Questions Drill', qs);
    }
  }, [reviewLogs, startCustomQuestionList]);

  const handleDrillFlagged = useCallback(() => {
    const qs = flaggedIds
      .slice(0, 25)
      .map((id) => {
        const idx = parseInt(id.replace('bank-', ''), 10);
        return Number.isNaN(idx) ? null : getBankQuestionByIndex(idx);
      })
      .filter((q): q is Question => q !== null);
    if (qs.length > 0) {
      startCustomQuestionList('Saved Favorites Review', qs);
    }
  }, [flaggedIds, startCustomQuestionList]);

  const startSuddenDeath = useCallback(() => {
    sessionNonceRef.current += 1;
    const randomSeed = (getCryptoSeed() ^ (Date.now() >>> 0) ^ (sessionNonceRef.current * 8191)) >>> 0;
    const qs = sampleBankQuestions({
      count: 60,
      offset: 0,
      span: TOTAL_BANK_QUESTIONS,
      seed: randomSeed,
      difficultyMode: 'progressive',
      levelHint: Math.max(5, levelProgress.currentLevel),
      domainFilters: preferences.selectedTopics,
      excludeIds: seenQuestionIds,
    });
    const suddenDeck: Deck = {
      id: 'deck-universal',
      title: 'Sudden Death Endless Rush',
      description: '1 miss ends your run · Timer accelerates every 5 floors!',
      createdAt: Date.now(),
      lastStudiedAt: Date.now(),
      isSystem: true,
      questionCount: qs.length,
    };
    setSessionConfig({
      deck: suddenDeck,
      questions: qs,
      startLevel: levelProgress.currentLevel,
      key: Date.now() + sessionNonceRef.current,
      isSuddenDeath: true,
      retryArgs: () => startSuddenDeath(),
    });
    setActiveView('quiz');
  }, [levelProgress.currentLevel, preferences.selectedTopics, seenQuestionIds]);

  const startSecretIsland = useCallback(
    (islandIndex: number) => {
      sessionNonceRef.current += 1;
      const randomSeed = (getCryptoSeed() ^ (islandIndex * 31337)) >>> 0;
      const qs = sampleBankQuestions({
        count: 8,
        offset: 0,
        span: TOTAL_BANK_QUESTIONS,
        seed: randomSeed,
        difficultyMode: 'medium',
        levelHint: levelProgress.currentLevel + 5,
        domainFilters: preferences.selectedTopics,
        excludeIds: seenQuestionIds,
      });
      const islandDeck: Deck = {
        id: 'deck-universal',
        title: `Secret Island #${islandIndex}`,
        description: 'Hidden Bonus Mini-Quest · Guaranteed Treasure Chest!',
        createdAt: Date.now(),
        lastStudiedAt: Date.now(),
        isSystem: true,
        questionCount: qs.length,
      };
      setSessionConfig({
        deck: islandDeck,
        questions: qs,
        startLevel: levelProgress.currentLevel,
        key: Date.now() + sessionNonceRef.current,
        secretIslandIndex: islandIndex,
        retryArgs: () => startSecretIsland(islandIndex),
      });
      setActiveView('quiz');
    },
    [levelProgress.currentLevel, preferences.selectedTopics, seenQuestionIds]
  );

  const handleRecordReview = useCallback(
    async (
      question: Question,
      rating: ReviewRating,
      correct: boolean,
      elapsedMs: number,
      xpEarned: number
    ) => {
      const now = Date.now();
      const current =
        srsStates[question.id] || createInitialSRSState(question.id, question.deckId);
      const nextState = calculateNextSRS(current, rating, now);

      const log: ReviewLog = {
        id: `log-${now}-${Math.random().toString(36).slice(2, 7)}`,
        cardId: question.id,
        deckId: question.deckId,
        questionType: 'mcq',
        difficulty: question.difficulty,
        domainLabel: question.domainLabel,
        rating,
        correct,
        elapsedMs,
        reviewedAt: now,
        intervalAfter: nextState.interval,
        xpEarned,
      };

      setSrsStates((prev) => ({ ...prev, [question.id]: nextState }));
      setReviewLogs((prev) => [log, ...prev]);

      // Track Weekly League XP & unlock Hard-difficulty Fact Cards (#22 & #24)
      const weekKey = getWeekKey();
      commitGamification((prev) => {
        const baseWeekXP = prev.weeklyXP.weekKey === weekKey ? prev.weeklyXP.xp : 0;
        let nextFacts = prev.unlockedFacts;
        if (correct && question.difficulty === 3 && !prev.unlockedFacts.some((f) => f.cardId === question.id)) {
          const entry: FactCardEntry = {
            cardId: question.id,
            prompt: question.prompt,
            answer: question.answer,
            explanation: question.explanation,
            domainLabel: question.domainLabel,
            unlockedAt: now,
          };
          nextFacts = [entry, ...prev.unlockedFacts].slice(0, 120);
        }
        return {
          ...prev,
          weeklyXP: { weekKey, xp: baseWeekXP + xpEarned },
          unlockedFacts: nextFacts,
        };
      });

      await Promise.all([saveSRSState(nextState), saveReviewLog(log)]);
      syncChannelRef.current?.postMessage({ type: 'refresh' });
    },
    [commitGamification, srsStates]
  );

  const addXPAndLeague = useCallback(
    (amount: number) => {
      if (amount <= 0) return;
      const nextBonus = bonusXP + amount;
      setBonusXP(nextBonus);
      void saveBonusXP(nextBonus);
      const weekKey = getWeekKey();
      commitGamification((prev) => ({
        ...prev,
        weeklyXP: {
          weekKey,
          xp: (prev.weeklyXP.weekKey === weekKey ? prev.weeklyXP.xp : 0) + amount,
        },
      }));
    },
    [bonusXP, commitGamification]
  );

  const handleClaimDailyLogin = useCallback(() => {
    const curr = gamificationRef.current;
    if (curr.lastCheckInDate === todayStr) return;
    const completedCycleCount = curr.claimedCalendarDays.length >= 7 ? 0 : curr.claimedCalendarDays.length;
    const dayNum = completedCycleCount + 1;
    const rewardDef = LOGIN_CALENDAR_REWARDS[dayNum - 1] || LOGIN_CALENDAR_REWARDS[0];
    const nextDays = completedCycleCount === 0 ? [1] : [...curr.claimedCalendarDays, dayNum];

    commitGamification((prev) => ({
      ...prev,
      loginStreak: prev.loginStreak + 1,
      lastCheckInDate: todayStr,
      claimedCalendarDays: nextDays,
      spinTokens: prev.spinTokens + rewardDef.spinTokens,
      shields: prev.shields + rewardDef.shields,
    }));
    addXPAndLeague(rewardDef.xp);

    if (dayNum === 7) {
      setPendingChest(rollMysteryChest('Day 7 Legendary Chest', curr.unlockedStickers, true));
    } else {
      setUnlockToast({
        title: `Day ${dayNum} Check-In Claimed!`,
        xp: rewardDef.xp,
        sub: rewardDef.spinTokens > 0 ? `+${rewardDef.spinTokens} Spin Token!` : undefined,
      });
    }
  }, [addXPAndLeague, commitGamification, todayStr]);

  const handleSpinWheel = useCallback(
    (segment: WheelSegment) => {
      const curr = gamificationRef.current;
      if (curr.spinTokens <= 0) return;

      let droppedStickerId: string | null = null;
      let extraDuplicateXP = 0;
      let stickerName = '';
      if (segment.dropSticker) {
        const locked = STICKERS_CATALOG.filter((s) => !curr.unlockedStickers.includes(s.id));
        if (locked.length > 0) {
          const picked = locked[Math.floor(Math.random() * locked.length)];
          droppedStickerId = picked.id;
          stickerName = `${picked.emoji} ${picked.name}`;
        } else {
          extraDuplicateXP = 60;
        }
      }

      commitGamification((prev) => ({
        ...prev,
        spinTokens: Math.max(0, prev.spinTokens - 1) + segment.spinTokens,
        shields: prev.shields + segment.shields,
        unlockedStickers: droppedStickerId
          ? [...prev.unlockedStickers, droppedStickerId]
          : prev.unlockedStickers,
      }));
      addXPAndLeague(segment.xp + extraDuplicateXP);
      setUnlockToast({
        title: droppedStickerId ? `Sticker Won: ${stickerName}!` : `Wheel Prize: ${segment.label}`,
        xp: segment.xp + extraDuplicateXP,
      });
    },
    [addXPAndLeague, commitGamification]
  );

  const handleClaimStarVault = useCallback(
    (starsTarget: number) => {
      const vault = STAR_VAULT_MILESTONES.find((v) => v.stars === starsTarget);
      if (!vault) return;
      const curr = gamificationRef.current;
      if (totalStars < vault.stars || curr.claimedStarVaults.includes(vault.stars)) return;

      commitGamification((prev) => ({
        ...prev,
        claimedStarVaults: [...prev.claimedStarVaults, vault.stars],
        spinTokens: prev.spinTokens + vault.spinTokens,
        shields: prev.shields + vault.shields,
      }));
      addXPAndLeague(vault.xpReward);
      setUnlockToast({
        title: `${vault.label} Opened!`,
        xp: vault.xpReward,
        sub: `+${vault.spinTokens} Spin${vault.shields > 0 ? ` · +${vault.shields} Shield` : ''}`,
      });
    },
    [addXPAndLeague, commitGamification, totalStars]
  );

  const handleClaimBounty = useCallback(
    (bounty: BountyStatus) => {
      const key = bounty.scope === 'weekly' ? getWeekKey() : todayStr;
      const curr = gamificationRef.current;
      const existing = curr.bountyClaimed[key] || [];
      if (existing.includes(bounty.id)) return;

      commitGamification((prev) => ({
        ...prev,
        bountyClaimed: {
          ...prev.bountyClaimed,
          [key]: [...(prev.bountyClaimed[key] || []), bounty.id],
        },
        spinTokens: prev.spinTokens + bounty.spinReward,
      }));
      addXPAndLeague(bounty.xpReward);
      setUnlockToast({
        title: `Bounty Claimed: ${bounty.title}`,
        xp: bounty.xpReward,
        sub: bounty.spinReward > 0 ? `+${bounty.spinReward} Spin Token!` : undefined,
      });
    },
    [addXPAndLeague, commitGamification, todayStr]
  );

  const handleClaimPendingChest = useCallback(() => {
    if (!pendingChest) return;
    const reward = pendingChest;
    setPendingChest(null);
    commitGamification((prev) => ({
      ...prev,
      shields: prev.shields + reward.shields,
      spinTokens: prev.spinTokens + reward.spinTokens,
      chestsOpened: prev.chestsOpened + 1,
      unlockedStickers:
        reward.sticker && !prev.unlockedStickers.includes(reward.sticker.id)
          ? [...prev.unlockedStickers, reward.sticker.id]
          : prev.unlockedStickers,
    }));
    addXPAndLeague(reward.xp);
  }, [addXPAndLeague, commitGamification, pendingChest]);

  const handleClaimMission = useCallback(
    (missionId: string, xpReward: number) => {
      if (todayClaimedIds.includes(missionId)) return;
      haptic('complete');
      const nextClaimed = {
        ...claimedMissions,
        [todayStr]: [...todayClaimedIds, missionId],
      };
      const nextBonus = bonusXP + xpReward;
      setClaimedMissions(nextClaimed);
      setBonusXP(nextBonus);
      setUnlockToast({ title: 'Daily Mission Complete!', xp: xpReward });
      void Promise.all([saveClaimedMissions(nextClaimed), saveBonusXP(nextBonus)]).then(() => {
        syncChannelRef.current?.postMessage({ type: 'refresh' });
      });
    },
    [bonusXP, claimedMissions, haptic, todayClaimedIds, todayStr]
  );

  const handleToggleFlag = useCallback((cardId: string) => {
    setFlaggedIds((prev) => {
      const next = prev.includes(cardId)
        ? prev.filter((id) => id !== cardId)
        : [cardId, ...prev];
      void saveFlaggedIds(next).then(() => {
        syncChannelRef.current?.postMessage({ type: 'refresh' });
      });
      return next;
    });
  }, []);

  const handleSaveNote = useCallback((cardId: string, noteText: string) => {
    const entry: QuestionNote = {
      cardId,
      note: noteText.trim(),
      updatedAt: Date.now(),
    };
    setNotes((prev) => {
      const next = { ...prev };
      if (!entry.note) {
        delete next[cardId];
      } else {
        next[cardId] = entry;
      }
      return next;
    });
    void saveQuestionNote(entry).then(() => {
      syncChannelRef.current?.postMessage({ type: 'refresh' });
    });
  }, []);

  const handleUpdatePreferences = useCallback(async (next: StudyPreferences) => {
    setPreferences(next);
    await savePreferences(next);
    syncChannelRef.current?.postMessage({ type: 'refresh' });
  }, []);

  const handleUpdateProfile = useCallback(async (next: ScholarProfile) => {
    setProfile(next);
    await saveScholarProfile(next);
    syncChannelRef.current?.postMessage({ type: 'refresh' });
  }, []);

  const handleExportBackup = useCallback(async () => {
    const json = await exportAllOfflineData();
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `quizup-offline-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  }, []);

  const handleImportBackup = useCallback(
    async (json: string) => {
      await importOfflineData(json);
      await loadAll();
      syncChannelRef.current?.postMessage({ type: 'refresh' });
    },
    [loadAll]
  );

  const handleResetProgress = useCallback(async () => {
    await resetAllProgress();
    setSrsStates({});
    setReviewLogs([]);
    setFlaggedIds([]);
    setNotes({});
    setDailyChallengeDate(null);
    setBonusXP(0);
    setLevelStars({});
    setClaimedMissions({});
    setRewardedAwardIds([]);
    gamificationRef.current = DEFAULT_GAMIFICATION_STATE;
    setGamification(DEFAULT_GAMIFICATION_STATE);
    setPendingChest(null);
    syncChannelRef.current?.postMessage({ type: 'refresh' });
  }, []);

  if (!ready) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#FFF9ED] dark:bg-[#13152A] text-[#1E1B4B] dark:text-white">
        <span className="font-display text-sm font-bold tracking-wide">Loading QuizUp adventure...</span>
      </div>
    );
  }

  const inActiveSession = activeView === 'quiz' && sessionConfig !== null;
  const isDashboard = activeView === 'dashboard';
  const isSingleViewport = isDashboard || activeView === 'roadmap' || inActiveSession;

  const earnedAwardsCount = awards.filter((a) => a.earned).length;
  const claimableMissionsCount = missions.filter((m) => m.completed && !m.claimed).length;

  return (
    <div className="min-h-screen overflow-x-clip flex flex-col bg-[#FFF9ED] dark:bg-[#13152A] text-[#1E1B4B] dark:text-[#FFF9ED] transition-colors duration-300">
      {/* Borderless Playful Header: Rendered on Dashboard Only */}
      {isDashboard && (
        <header className="sticky top-0 z-30 bg-[#FFF9ED]/85 dark:bg-[#13152A]/85 backdrop-blur-md">
          <div className="max-w-6xl mx-auto px-4 sm:px-8 h-14 sm:h-16 flex items-center justify-between gap-4">
            <button
              onClick={() => {
                haptic('tap');
                setActiveView('dashboard');
              }}
              className="group inline-flex items-center gap-2.5 text-[#1E1B4B] dark:text-white whitespace-nowrap shrink-0 cursor-pointer"
            >
              <div className="relative flex items-center justify-center w-8 h-8 rounded-2xl bg-gradient-to-br from-amber-400 to-orange-400 border-2 border-amber-500 shadow-xs">
                <svg
                  viewBox="0 0 28 28"
                  aria-hidden="true"
                  className="w-5 h-5 text-[#1E1B4B] transition-transform duration-500 group-hover:rotate-45"
                >
                  <polygon points="14,3 17.3,10.2 25,11.2 19.3,16.5 20.8,24.2 14,20.4 7.2,24.2 8.7,16.5 3,11.2 10.7,10.2" fill="currentColor" />
                </svg>
              </div>
              <div className="flex items-baseline gap-2.5">
                <span className="font-display text-xl sm:text-2xl font-bold tracking-tight">
                  QuizUp
                </span>
                <span className="hidden sm:inline text-xs font-bold text-indigo-900/60 dark:text-indigo-200/70 tabular-nums">
                  {levelProgress.levelInfo.rankName} · Lv {levelProgress.currentLevel.toLocaleString('en-US')} · {preferences.timedMode ? '5s Race' : 'Relaxed'}
                </span>
              </div>
            </button>

            {/* Borderless Cartoon Action Buttons */}
            <div className="flex items-center gap-1.5 shrink-0">
              <button
                onClick={() => {
                  haptic('tap');
                  startDailyChallenge();
                }}
                aria-label="Daily Quest"
                title={dailyCompleted ? 'Daily Quest (Completed)' : 'Daily Quest (New!)'}
                className="relative p-2.5 rounded-2xl transition-all cursor-pointer text-amber-600 dark:text-amber-300 hover:bg-amber-100/80 dark:hover:bg-white/10"
              >
                <Sparkles className="w-4 h-4" />
                {!dailyCompleted && (
                  <span
                    aria-hidden="true"
                    className="absolute top-2 right-2 w-2 h-2 rounded-full bg-orange-500"
                  />
                )}
              </button>

              <button
                onClick={() => {
                  haptic('tap');
                  setArcadeTab('rewards');
                  setActiveView('arcade');
                }}
                aria-label="Reward Arcade"
                title="Reward Arcade, Wheel & Collections"
                className="relative p-2.5 rounded-2xl transition-all cursor-pointer text-sky-600 dark:text-sky-300 hover:bg-sky-100/80 dark:hover:bg-white/10"
              >
                <Gift className="w-4 h-4" />
                {arcadeReadyCount > 0 && (
                  <span
                    aria-hidden="true"
                    className="absolute top-2 right-2 w-2 h-2 rounded-full bg-rose-500"
                  />
                )}
              </button>

              <button
                onClick={() => {
                  haptic('tap');
                  setActiveView('profile');
                }}
                aria-label="Profile & Awards"
                title="Profile, Missions & Awards"
                className="relative p-2.5 rounded-2xl transition-all cursor-pointer text-emerald-600 dark:text-emerald-300 hover:bg-emerald-100/80 dark:hover:bg-white/10"
              >
                <User className="w-4 h-4" />
                {claimableMissionsCount > 0 && (
                  <span
                    aria-hidden="true"
                    className="absolute top-2 right-2 w-2 h-2 rounded-full bg-emerald-500"
                  />
                )}
              </button>

              <button
                onClick={() => {
                  haptic('tap');
                  setActiveView('stats');
                }}
                aria-label="Stats"
                title="Brain Lab Stats"
                className="p-2.5 rounded-2xl transition-all cursor-pointer text-purple-600 dark:text-purple-300 hover:bg-purple-100/80 dark:hover:bg-white/10"
              >
                <BarChart3 className="w-4 h-4" />
              </button>

              <button
                onClick={() => {
                  haptic('tap');
                  setActiveView('settings');
                }}
                aria-label="Settings"
                title="Settings"
                className="p-2.5 rounded-2xl transition-all cursor-pointer text-rose-600 dark:text-rose-300 hover:bg-rose-100/80 dark:hover:bg-white/10"
              >
                <Settings className="w-4 h-4" />
              </button>
            </div>
          </div>
        </header>
      )}

      {/* Main Content with Smooth View Transitions */}
      <main
        className={`flex-1 w-full max-w-6xl mx-auto px-4 sm:px-8 ${
          isSingleViewport ? 'py-2 sm:py-3' : 'py-6 sm:py-8'
        }`}
      >
        <AnimatePresence mode="wait">
          {activeView === 'dashboard' && (
            <motion.div
              key="view-dashboard"
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
            >
              <DashboardView
                profile={profile}
                metrics={metrics}
                gamification={gamification}
                currentLevel={levelProgress.currentLevel}
                levelProgressPct={levelProgress.progressPct}
                levelInfo={levelProgress.levelInfo}
                totalXP={levelProgress.totalXP}
                xpInLevel={levelProgress.xpInLevel}
                xpPerLevel={levelProgress.xpPerLevel}
                explorerPosition={explorerRank.position}
                explorerTierStanding={explorerRank.tierStanding}
                earnedAwardsCount={earnedAwardsCount}
                totalAwardsCount={awards.length}
                claimableMissionsCount={claimableMissionsCount}
                arcadeReadyCount={arcadeReadyCount}
                totalStars={totalStars}
                weekendEvent={weekendEvent}
                weeklyLeague={weeklyLeague}
                timedMode={preferences.timedMode}
                dailyCompleted={dailyCompleted}
                selectedTopics={preferences.selectedTopics}
                onOpenTopicPicker={() => setShowTopicPicker(true)}
                onStartQuiz={() => {
                  setRoadmapInitialLevel(null);
                  setActiveView('roadmap');
                }}
                onQuickPlayCurrentLevel={() => startLevelSession(levelProgress.levelInfo)}
                onLaunchDailyChallenge={startDailyChallenge}
                onStartSuddenDeath={startSuddenDeath}
                onOpenArcade={(tab) => {
                  setArcadeTab(tab || 'rewards');
                  setActiveView('arcade');
                }}
                onOpenRoadmapAtTier={(startLvl) => {
                  setRoadmapInitialLevel(startLvl);
                  setActiveView('roadmap');
                }}
                onOpenProfile={() => setActiveView('profile')}
                onStartDueReview={handleStartDueReview}
                onDrillMissed={handleDrillMissed}
                onDrillFlagged={handleDrillFlagged}
                onHapticTap={() => haptic('tap')}
              />
            </motion.div>
          )}

          {activeView === 'arcade' && (
            <motion.div
              key="view-arcade"
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
            >
              <ArcadeView
                initialTab={arcadeTab}
                profile={profile}
                currentLevel={levelProgress.currentLevel}
                totalXP={levelProgress.totalXP}
                totalStars={totalStars}
                gamification={gamification}
                bounties={bounties}
                todayStr={todayStr}
                onClaimDailyLogin={handleClaimDailyLogin}
                onSpinWheel={handleSpinWheel}
                onClaimStarVault={handleClaimStarVault}
                onClaimBounty={handleClaimBounty}
                onEquipFrame={(frameId: AvatarFrameId) =>
                  commitGamification((prev) => ({ ...prev, equippedFrame: frameId }))
                }
                onEquipCardSkin={(skinId: CardSkinId) =>
                  commitGamification((prev) => ({ ...prev, equippedCardSkin: skinId }))
                }
                onEquipTitle={(titleId: PlayerTitleId) =>
                  commitGamification((prev) => ({ ...prev, equippedTitle: titleId }))
                }
                onBack={() => setActiveView('dashboard')}
                onHapticTap={() => haptic('tap')}
                onHapticWheel={() => haptic('wheel')}
                onHapticChest={() => haptic('chest')}
              />
            </motion.div>
          )}

          {activeView === 'profile' && (
            <motion.div
              key="view-profile"
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
            >
              <ProfileView
                profile={profile}
                metrics={metrics}
                gamification={gamification}
                weeklyLeagueName={weeklyLeague.name}
                reviewLogs={reviewLogs}
                currentLevel={levelProgress.currentLevel}
                levelProgressPct={levelProgress.progressPct}
                levelInfo={levelProgress.levelInfo}
                totalXP={levelProgress.totalXP}
                xpInLevel={levelProgress.xpInLevel}
                xpPerLevel={levelProgress.xpPerLevel}
                explorerPosition={explorerRank.position}
                explorerPercentileLabel={explorerRank.percentileLabel}
                explorerTierStanding={explorerRank.tierStanding}
                awards={awards}
                missions={missions}
                onClaimMission={handleClaimMission}
                onUpdateProfile={handleUpdateProfile}
                onOpenArcade={(tab) => {
                  setArcadeTab(tab || 'wardrobe');
                  setActiveView('arcade');
                }}
                onOpenRoadmap={() => {
                  setRoadmapInitialLevel(null);
                  setActiveView('roadmap');
                }}
                onBack={() => setActiveView('dashboard')}
                onHapticTap={() => haptic('tap')}
              />
            </motion.div>
          )}

          {activeView === 'roadmap' && (
            <motion.div
              key="view-roadmap"
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
            >
              <GoldenRoadmap
                currentLevel={levelProgress.currentLevel}
                initialWindowLevel={roadmapInitialLevel}
                avatarId={profile.avatarId}
                levelStars={levelStars}
                totalStars={totalStars}
                claimedStarVaults={gamification.claimedStarVaults}
                claimedSecretIslands={gamification.claimedSecretIslands}
                onClaimStarVault={handleClaimStarVault}
                onLaunchSecretIsland={startSecretIsland}
                onSelectLevel={startLevelSession}
                onBack={() => setActiveView('dashboard')}
                onHapticTap={() => haptic('tap')}
              />
            </motion.div>
          )}

          {activeView === 'stats' && (
            <motion.div
              key="view-stats"
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
            >
              <StatisticsView
                metrics={metrics}
                srsStates={srsStates}
                reviewLogs={reviewLogs}
                flaggedIds={flaggedIds}
                notes={notes}
                totalXP={levelProgress.totalXP}
                explorerPosition={explorerRank.position}
                onDrillMissed={handleDrillMissed}
                onDrillFlagged={handleDrillFlagged}
                onPracticeSingle={(q) => startCustomQuestionList(`Question #${q.index}`, [q])}
                onBack={() => setActiveView('dashboard')}
                onHapticTap={() => haptic('tap')}
              />
            </motion.div>
          )}

          {activeView === 'settings' && (
            <motion.div
              key="view-settings"
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
            >
              <SettingsView
                preferences={preferences}
                localStats={{
                  reviews: reviewLogs.length,
                  trackedCards: Object.keys(srsStates).length,
                  flagged: flaggedIds.length,
                  notes: Object.keys(notes).length,
                }}
                onUpdatePreferences={handleUpdatePreferences}
                onExportBackup={handleExportBackup}
                onImportBackup={handleImportBackup}
                onResetProgress={handleResetProgress}
                onBack={() => setActiveView('dashboard')}
                onHapticTap={() => haptic('tap')}
              />
            </motion.div>
          )}

          {inActiveSession && sessionConfig && (() => {
            const activeLvl = sessionConfig.activeLevelNumber;
            const bossInfo = activeLvl ? getBossInfoForLevel(activeLvl) : undefined;
            const ghostRecord = activeLvl ? gamification.levelBestScores[activeLvl] ?? null : null;
            let realmMasteryActive = false;
            if (activeLvl) {
              const tIdx = Math.floor((activeLvl - 1) / LEVELS_PER_TIER);
              const realmStars = Object.entries(levelStars).reduce((acc, [lStr, st]) => {
                const lNum = Number(lStr);
                return Math.floor((lNum - 1) / LEVELS_PER_TIER) === tIdx ? acc + st : acc;
              }, 0);
              realmMasteryActive = realmStars >= 6;
            }
            return (
              <motion.div
                key={`view-quiz-${sessionConfig.key}`}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
              >
                <StudySessionView
                  key={sessionConfig.key}
                  deck={sessionConfig.deck}
                  questions={sessionConfig.questions}
                  srsStates={srsStates}
                  flaggedIds={flaggedIds}
                  notes={notes}
                  startLevel={sessionConfig.startLevel}
                  currentLevel={levelProgress.currentLevel}
                  currentRankLabel={levelProgress.levelInfo.label}
                  explorerPosition={explorerRank.position}
                  timedMode={preferences.timedMode}
                  autoAdvanceDefault={preferences.autoAdvanceQuiz}
                  equippedCardSkin={gamification.equippedCardSkin}
                  bossInfo={bossInfo}
                  isSuddenDeath={sessionConfig.isSuddenDeath}
                  suddenDeathBestFloor={gamification.suddenDeathBestFloor}
                  weekendBoostActive={Boolean(weekendEvent?.active)}
                  realmMasteryActive={realmMasteryActive}
                  personalBestGhost={ghostRecord}
                  onRecordReview={handleRecordReview}
                  onToggleFlag={handleToggleFlag}
                  onSaveNote={handleSaveNote}
                  onRetryMissed={(missed, isSecondWind) =>
                    startCustomQuestionList(
                      isSecondWind ? 'Second Wind Comeback!' : 'Retry Missed Questions',
                      missed
                    )
                  }
                  onPlayNextLevel={
                    activeLvl && activeLvl < TOTAL_ROADMAP_LEVELS
                      ? () => {
                          const nextLvl = Math.min(
                            TOTAL_ROADMAP_LEVELS,
                            Math.max(levelProgress.currentLevel, activeLvl + 1)
                          );
                          startLevelSession(getLevelInfo(nextLvl));
                        }
                      : undefined
                  }
                  onSessionComplete={(correctCount, totalCount, clearBonusXP, stars, avgMs, totalEarnedXP) => {
                    const updates: Promise<void>[] = [];
                    if (clearBonusXP > 0) {
                      addXPAndLeague(clearBonusXP);
                    }
                    const winPct = totalCount > 0 ? Math.round((correctCount / totalCount) * 100) : 0;

                    if (activeLvl) {
                      const existingStars = levelStars[activeLvl] || 0;
                      if (stars > existingStars) {
                        const nextStars = { ...levelStars, [activeLvl]: stars };
                        setLevelStars(nextStars);
                        updates.push(saveLevelStars(nextStars));
                      }
                    }

                    if (sessionConfig.isDaily) {
                      setDailyChallengeDate(todayStr);
                      updates.push(saveDailyChallengeDate(todayStr));
                    }

                    // Update Ghosts, Boss victories, Sudden Death Floor, Secret Islands & Mystery Chest Drops
                    const currGam = gamificationRef.current;
                    const isBossWin = Boolean(bossInfo?.isBoss && winPct >= 50);
                    const isSecretWin = Boolean(sessionConfig.secretIslandIndex && winPct >= 50);

                    commitGamification((prev) => {
                      let nextBestScores = prev.levelBestScores;
                      if (activeLvl) {
                        const prevGhost = prev.levelBestScores[activeLvl];
                        const improved =
                          !prevGhost ||
                          winPct > prevGhost.bestPct ||
                          (winPct === prevGhost.bestPct && avgMs < prevGhost.bestAvgMs);
                        if (improved) {
                          nextBestScores = {
                            ...prev.levelBestScores,
                            [activeLvl]: {
                              bestPct: winPct,
                              bestAvgMs: avgMs,
                              bestXP: Math.max(prevGhost?.bestXP || 0, totalEarnedXP),
                            },
                          };
                        }
                      }

                      const nextSecretIslands =
                        isSecretWin &&
                        sessionConfig.secretIslandIndex &&
                        !prev.claimedSecretIslands.includes(sessionConfig.secretIslandIndex)
                          ? [...prev.claimedSecretIslands, sessionConfig.secretIslandIndex]
                          : prev.claimedSecretIslands;

                      return {
                        ...prev,
                        levelBestScores: nextBestScores,
                        bossesDefeated: prev.bossesDefeated + (isBossWin ? 1 : 0),
                        suddenDeathBestFloor:
                          sessionConfig.isSuddenDeath && correctCount > prev.suddenDeathBestFloor
                            ? correctCount
                            : prev.suddenDeathBestFloor,
                        claimedSecretIslands: nextSecretIslands,
                      };
                    });

                    // Mystery Chest Drops (#2)
                    if (isBossWin) {
                      setPendingChest(
                        rollMysteryChest(`Boss Victory: ${bossInfo?.bossName}`, currGam.unlockedStickers, true)
                      );
                    } else if (isSecretWin) {
                      setPendingChest(
                        rollMysteryChest(`Secret Island #${sessionConfig.secretIslandIndex}`, currGam.unlockedStickers, true)
                      );
                    } else if (stars === 3 && winPct >= 75 && Math.random() < 0.55) {
                      setPendingChest(
                        rollMysteryChest('3-Star Victory Chest', currGam.unlockedStickers, false)
                      );
                    } else if (winPct >= 50 && Math.random() < 0.25) {
                      setPendingChest(
                        rollMysteryChest('Adventure Bonus Chest', currGam.unlockedStickers, false)
                      );
                    }

                    if (updates.length > 0) {
                      void Promise.all(updates).then(() => {
                        syncChannelRef.current?.postMessage({ type: 'refresh' });
                      });
                    }
                  }}
                  onExit={() => {
                    const returnToDashboard = sessionConfig.isSuddenDeath;
                    setSessionConfig(null);
                    setActiveView(returnToDashboard ? 'dashboard' : 'roadmap');
                  }}
                  onRestartQuiz={sessionConfig.retryArgs}
                  onHaptic={(pattern, comboCount) => haptic(pattern, comboCount)}
                />
              </motion.div>
            );
          })()}
        </AnimatePresence>
      </main>

      {/* Quiet Footer (hidden on single-viewport Dashboard, Roadmap & Active Quiz) */}
      {!isSingleViewport && (
        <footer className="border-t-2 border-amber-200/70 dark:border-white/10 py-6">
          <div className="max-w-6xl mx-auto px-4 sm:px-8 flex flex-wrap items-center justify-between gap-4 text-xs font-bold text-indigo-900/60 dark:text-indigo-200/70">
            <span>QuizUp · 100% Offline Device Storage</span>
            {!isInstalled && isInstallable && (
              <button
                onClick={() => {
                  haptic('tap');
                  void install();
                }}
                className="inline-flex items-center gap-1.5 font-bold text-amber-600 dark:text-amber-300 hover:underline cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" /> Install Offline App
              </button>
            )}
          </div>
        </footer>
      )}

      {/* Award / Mission / Shield Unlock Toast */}
      <AnimatePresence>
        {unlockToast && (
          <motion.div
            initial={{ opacity: 0, y: 20, scale: 0.94 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.94 }}
            className="fixed bottom-4 right-4 z-50 flex items-center gap-3 px-4 py-3 rounded-2xl border-2 border-amber-400 bg-white dark:bg-[#1E2242] text-[#1E1B4B] dark:text-white shadow-xl"
          >
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-amber-400 to-orange-400 flex items-center justify-center text-[#1E1B4B] shrink-0">
              <Trophy className="w-4 h-4" />
            </div>
            <div>
              <div className="font-display text-sm font-bold">{unlockToast.title}</div>
              <div className="font-mono text-xs font-bold text-amber-600 dark:text-amber-300">
                {unlockToast.sub
                  ? unlockToast.sub
                  : unlockToast.xp > 0
                  ? `+${unlockToast.xp} Bonus XP Earned!`
                  : 'Reward Unlocked!'}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Mystery Chest Tap-to-Open Modal */}
      <AnimatePresence>
        {pendingChest && (
          <MysteryChestModal
            reward={pendingChest}
            onClaimAndClose={handleClaimPendingChest}
            onHapticChest={() => haptic('chest')}
            onHapticTap={() => haptic('tap')}
          />
        )}
      </AnimatePresence>

      {/* Offline Indicator */}
      {!isOnline && (
        <div className="fixed bottom-4 left-4 z-40 inline-flex items-center gap-2 px-3.5 py-2 rounded-2xl bg-amber-400 text-[#1E1B4B] border-2 border-amber-500 text-xs font-bold shadow-md">
          <WifiOff className="w-3.5 h-3.5" />
          Playing Offline
        </div>
      )}

      <AnimatePresence>
        {showTopicPicker && (
          <TopicPickerModal
            selectedTopics={preferences.selectedTopics}
            onSaveTopics={(topics) =>
              void handleUpdatePreferences({
                ...preferences,
                selectedTopics: topics,
              })
            }
            onClose={() => setShowTopicPicker(false)}
            onHapticTap={() => haptic('tap')}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {showPalette && (
          <CommandPaletteModal
            theme={preferences.theme}
            timedMode={preferences.timedMode}
            quizLength={preferences.quizLength}
            dailyCompleted={dailyCompleted}
            onLaunchDailyChallenge={startDailyChallenge}
            onLaunchDomainSprint={startDomainSprint}
            onPracticeSingle={(q) => startCustomQuestionList(`Question #${q.index}`, [q])}
            onNavigate={(view) => {
              if (view === 'roadmap') {
                setRoadmapInitialLevel(null);
                setActiveView('roadmap');
              } else {
                setActiveView(view);
              }
            }}
            onToggleTheme={() =>
              void handleUpdatePreferences({
                ...preferences,
                theme: preferences.theme === 'dark' ? 'light' : 'dark',
              })
            }
            onToggleTimedMode={() =>
              void handleUpdatePreferences({
                ...preferences,
                timedMode: !preferences.timedMode,
              })
            }
            onClose={() => setShowPalette(false)}
            onHapticTap={() => haptic('tap')}
          />
        )}
      </AnimatePresence>
    </div>
  );
}
