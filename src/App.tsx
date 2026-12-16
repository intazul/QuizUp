import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { BarChart3, Download, Search, Settings, Sparkles, Trophy, User, WifiOff } from 'lucide-react';
import {
  Deck,
  DifficultyMode,
  Question,
  QuestionNote,
  ReviewLog,
  ReviewRating,
  SRSState,
  ScholarProfile,
  StudyPreferences,
} from './types/study';
import {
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
  RoadmapLevelInfo,
  TOTAL_ROADMAP_LEVELS,
  XP_PER_CORRECT,
  computeLevelProgress,
  getLevelInfo,
} from './data/roadmapLevels';
import { computeAwards, computeDailyMissions, computeExplorerPosition } from './data/gamification';
import { calculateNextSRS, createInitialSRSState } from './utils/srs';
import { HapticPattern, triggerHaptic } from './utils/haptics';
import { useOnlineStatus, usePWAInstall } from './hooks/usePWAInstall';
import { DashboardView } from './components/DashboardView';
import { GoldenRoadmap } from './components/GoldenRoadmap';
import { StudySessionView } from './components/StudySessionView';
import { StatisticsView } from './components/StatisticsView';
import { ProfileView } from './components/ProfileView';
import { SettingsView } from './components/SettingsView';
import { CommandPaletteModal } from './components/CommandPaletteModal';
import { TopicPickerModal } from './components/TopicPickerModal';

type AppView = 'dashboard' | 'roadmap' | 'quiz' | 'stats' | 'profile' | 'settings';

function getInitialViewFromUrl(): AppView {
  if (typeof window === 'undefined') return 'dashboard';
  const param = new URLSearchParams(window.location.search).get('view');
  if (param === 'settings' || param === 'profile' || param === 'stats' || param === 'roadmap') {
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

function getTodayDateString(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export default function App() {
  const [ready, setReady] = useState(false);
  const [activeView, setActiveView] = useState<AppView>(getInitialViewFromUrl);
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
  const [unlockToast, setUnlockToast] = useState<{ title: string; xp: number } | null>(null);

  const sessionNonceRef = useRef(0);
  const syncChannelRef = useRef<BroadcastChannel | null>(null);

  const [sessionConfig, setSessionConfig] = useState<{
    deck: Deck;
    questions: Question[];
    startLevel: number;
    key: number;
    isDaily?: boolean;
    activeLevelNumber?: number;
    retryArgs: () => void;
  } | null>(null);

  const isOnline = useOnlineStatus();
  const { isInstallable, isInstalled, install } = usePWAInstall();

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

  // Keep URL query param synced for Settings / Profile / Stats / Roadmap deep-linking
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const url = new URL(window.location.href);
    if (activeView === 'settings' || activeView === 'profile' || activeView === 'stats' || activeView === 'roadmap') {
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
    () => computeDashboardMetrics(srsStates, reviewLogs, preferences, flaggedIds),
    [srsStates, reviewLogs, preferences, flaggedIds]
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

      await Promise.all([saveSRSState(nextState), saveReviewLog(log)]);
      syncChannelRef.current?.postMessage({ type: 'refresh' });
    },
    [srsStates]
  );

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
    <div className="min-h-screen overflow-x-hidden flex flex-col bg-[#FFF9ED] dark:bg-[#13152A] text-[#1E1B4B] dark:text-[#FFF9ED] transition-colors duration-300">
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
                  setShowPalette(true);
                }}
                aria-label="Quick Search & Sprints"
                title="Quick Search & Sprints (⌘K)"
                className="p-2.5 rounded-2xl transition-all cursor-pointer text-sky-600 dark:text-sky-300 hover:bg-sky-100/80 dark:hover:bg-white/10"
              >
                <Search className="w-4 h-4" />
              </button>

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
                selectedTopics={preferences.selectedTopics}
                avatarId={profile.avatarId}
                levelStars={levelStars}
                onOpenTopicPicker={() => setShowTopicPicker(true)}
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

          {inActiveSession && sessionConfig && (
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
                onRecordReview={handleRecordReview}
                onToggleFlag={handleToggleFlag}
                onSaveNote={handleSaveNote}
                onRetryMissed={(missed) =>
                  startCustomQuestionList('Retry Missed Questions', missed)
                }
                onPlayNextLevel={
                  sessionConfig.activeLevelNumber && sessionConfig.activeLevelNumber < TOTAL_ROADMAP_LEVELS
                    ? () => {
                        const nextLvl = Math.min(
                          TOTAL_ROADMAP_LEVELS,
                          Math.max(levelProgress.currentLevel, sessionConfig.activeLevelNumber! + 1)
                        );
                        startLevelSession(getLevelInfo(nextLvl));
                      }
                    : undefined
                }
                onSessionComplete={(_correctCount, _totalCount, clearBonusXP, stars) => {
                  const updates: Promise<void>[] = [];
                  if (clearBonusXP > 0) {
                    const nextBonus = bonusXP + clearBonusXP;
                    setBonusXP(nextBonus);
                    updates.push(saveBonusXP(nextBonus));
                  }
                  if (sessionConfig.activeLevelNumber) {
                    const lvl = sessionConfig.activeLevelNumber;
                    const existingStars = levelStars[lvl] || 0;
                    if (stars > existingStars) {
                      const nextStars = { ...levelStars, [lvl]: stars };
                      setLevelStars(nextStars);
                      updates.push(saveLevelStars(nextStars));
                    }
                  }
                  if (sessionConfig.isDaily) {
                    setDailyChallengeDate(todayStr);
                    updates.push(saveDailyChallengeDate(todayStr));
                  }
                  if (updates.length > 0) {
                    void Promise.all(updates).then(() => {
                      syncChannelRef.current?.postMessage({ type: 'refresh' });
                    });
                  }
                }}
                onExit={() => {
                  setSessionConfig(null);
                  setActiveView('roadmap');
                }}
                onRestartQuiz={sessionConfig.retryArgs}
                onHaptic={(pattern, comboCount) => haptic(pattern, comboCount)}
              />
            </motion.div>
          )}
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

      {/* Award / Mission Unlock Toast */}
      <AnimatePresence>
        {unlockToast && (
          <motion.div
            initial={{ opacity: 0, y: 20, scale: 0.94 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.94 }}
            className="fixed bottom-4 right-4 z-50 flex items-center gap-3 px-4 py-3 rounded-2xl border-2 border-amber-400 bg-white dark:bg-[#1E2242] text-[#1E1B4B] dark:text-white shadow-xl"
          >
            <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-amber-400 to-orange-400 flex items-center justify-center text-[#1E1B4B] shrink-0">
              <Trophy className="w-4 h-4" />
            </div>
            <div>
              <div className="font-display text-xs font-bold">{unlockToast.title}</div>
              <div className="font-mono text-[11px] font-bold text-amber-600 dark:text-amber-300">
                +{unlockToast.xp} Bonus XP Earned!
              </div>
            </div>
          </motion.div>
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
