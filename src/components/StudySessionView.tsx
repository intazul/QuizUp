import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  ArrowLeft,
  ArrowRight,
  Award,
  Bookmark,
  Check,
  Clock,
  Flame,
  HelpCircle,
  Infinity as InfinityIcon,
  Keyboard,
  PencilLine,
  RotateCcw,
  Skull,
  Sparkles,
  Star,
  Swords,
  Trophy,
  X,
  Zap,
} from 'lucide-react';
import {
  CardSkinId,
  DIFFICULTY_LABELS,
  Deck,
  DifficultyLevel,
  LevelGhostRecord,
  Question,
  QuestionNote,
  ReviewRating,
  SRSState,
} from '../types/study';
import {
  calculateQuestionXP,
  calculateRoundClearBonus,
  getCardSkinStyle,
  getComboMultiplier,
  isFeverCombo,
} from '../data/gamification';
import { HapticPattern } from '../utils/haptics';
import { createInitialSRSState, previewIntervals } from '../utils/srs';
import { CARTOON_ASSETS } from '../assets/cartoonAssets';

interface StudySessionViewProps {
  deck: Deck;
  questions: Question[];
  srsStates: Record<string, SRSState>;
  flaggedIds: string[];
  notes: Record<string, QuestionNote>;
  startLevel: number;
  currentLevel: number;
  currentRankLabel: string;
  explorerPosition: number;
  timedMode: boolean;
  autoAdvanceDefault?: boolean;
  equippedCardSkin?: CardSkinId;
  bossInfo?: { isBoss: boolean; bossName: string; rewardMultiplier: number };
  isSuddenDeath?: boolean;
  suddenDeathBestFloor?: number;
  weekendBoostActive?: boolean;
  realmMasteryActive?: boolean;
  personalBestGhost?: LevelGhostRecord | null;
  onRecordReview: (
    question: Question,
    rating: ReviewRating,
    correct: boolean,
    elapsedMs: number,
    xpEarned: number
  ) => Promise<void>;
  onToggleFlag: (cardId: string) => void;
  onSaveNote: (cardId: string, note: string) => void;
  onRetryMissed: (missedQuestions: Question[], isSecondWind?: boolean) => void;
  onPlayNextLevel?: () => void;
  onSessionComplete?: (
    correctCount: number,
    totalCount: number,
    clearBonusXP: number,
    stars: 1 | 2 | 3,
    avgMs: number,
    totalEarnedXP: number
  ) => void;
  onExit: () => void;
  onRestartQuiz: () => void;
  onHaptic: (pattern: HapticPattern, comboCount?: number) => void;
}

interface SessionResultItem {
  question: Question;
  correct: boolean;
  timedOut: boolean;
  chosenIndex: number;
  elapsedMs: number;
  xpEarned: number;
  tag: string | null;
}

const OPTION_KEYS = ['A', 'B', 'C', 'D'];
const OPTION_BADGE_COLORS = [
  'bg-sky-400 text-[#1E1B4B] border-sky-500',
  'bg-pink-400 text-white border-pink-500',
  'bg-amber-400 text-[#1E1B4B] border-amber-500',
  'bg-emerald-400 text-[#1E1B4B] border-emerald-500',
];
const QUESTION_TIME_LIMIT_MS = 5000;

export const StudySessionView: React.FC<StudySessionViewProps> = ({
  deck,
  questions,
  srsStates,
  flaggedIds,
  notes,
  startLevel,
  currentLevel,
  currentRankLabel,
  explorerPosition,
  timedMode,
  autoAdvanceDefault = false,
  equippedCardSkin = 'storybook',
  bossInfo,
  isSuddenDeath = false,
  suddenDeathBestFloor = 0,
  weekendBoostActive = false,
  realmMasteryActive = false,
  personalBestGhost = null,
  onRecordReview,
  onToggleFlag,
  onSaveNote,
  onRetryMissed,
  onPlayNextLevel,
  onSessionComplete,
  onExit,
  onRestartQuiz,
  onHaptic,
}) => {
  const [currentIdx, setCurrentIdx] = useState(0);
  const [selectedIdx, setSelectedIdx] = useState<number | null>(null);
  const [isTimedOut, setIsTimedOut] = useState(false);
  const [doubleBoostsLeft, setDoubleBoostsLeft] = useState(1);
  const [doubleBoostActive, setDoubleBoostActive] = useState(false);
  const [wagersLeft, setWagersLeft] = useState(1);
  const [wagerActive, setWagerActive] = useState(false);
  const [autoAdvance, setAutoAdvance] = useState(autoAdvanceDefault);
  const [showShortcuts, setShowShortcuts] = useState(false);
  const [showHint, setShowHint] = useState(false);
  const [showNoteEditor, setShowNoteEditor] = useState(false);
  const [noteDraft, setNoteDraft] = useState('');
  const [results, setResults] = useState<SessionResultItem[]>([]);
  const [sessionCompleted, setSessionCompleted] = useState(false);

  const [currentCombo, setCurrentCombo] = useState(0);
  const [maxSessionCombo, setMaxSessionCombo] = useState(0);
  const [lastBreakdown, setLastBreakdown] = useState<{
    total: number;
    tag: string | null;
    microMedal?: 'LIGHTNING' | 'BLITZ' | 'CLUTCH' | null;
    spentMs: number;
  } | null>(null);

  const isAdvancingRef = useRef(false);
  const cardStartTimeRef = useRef<number>(Date.now());
  const sessionStartTimeRef = useRef<number>(Date.now());
  const [elapsedSec, setElapsedSec] = useState(0);
  const [questionElapsedMs, setQuestionElapsedMs] = useState(0);

  // Sudden Death progressively speeds up every 5 floors!
  const activeTimeLimitMs = isSuddenDeath
    ? Math.max(3000, QUESTION_TIME_LIMIT_MS - Math.floor(currentIdx / 5) * 500)
    : QUESTION_TIME_LIMIT_MS;

  const [timeLeftMs, setTimeLeftMs] = useState(activeTimeLimitMs);

  const currentQuestion = questions[currentIdx];
  const isAnswered = selectedIdx !== null || isTimedOut;
  const isFlagged = currentQuestion ? flaggedIds.includes(currentQuestion.id) : false;

  const sessionQuestionXP = useMemo(
    () => results.reduce((sum, r) => sum + r.xpEarned, 0),
    [results]
  );

  // Reset per-question state & timer on card change
  useEffect(() => {
    isAdvancingRef.current = false;
    cardStartTimeRef.current = Date.now();
    setSelectedIdx(null);
    setIsTimedOut(false);
    setDoubleBoostActive(false);
    setWagerActive(false);
    setLastBreakdown(null);
    setShowHint(false);
    setShowNoteEditor(false);
    setQuestionElapsedMs(0);
    setTimeLeftMs(activeTimeLimitMs);
    if (currentQuestion) {
      setNoteDraft(notes[currentQuestion.id]?.note || '');
    }
  }, [activeTimeLimitMs, currentIdx, currentQuestion?.id]);

  // Precision countdown (when timedMode=true or isSuddenDeath) or untimed stopwatch
  const effectiveTimed = timedMode || isSuddenDeath;
  useEffect(() => {
    if (sessionCompleted || showShortcuts) return;
    const timer = window.setInterval(() => {
      const now = Date.now();
      setElapsedSec(Math.floor((now - sessionStartTimeRef.current) / 1000));

      if (selectedIdx === null && !isTimedOut) {
        const spent = now - cardStartTimeRef.current;
        setQuestionElapsedMs(spent);
        if (effectiveTimed) {
          const remaining = Math.max(0, activeTimeLimitMs - spent);
          setTimeLeftMs(remaining);
          if (remaining <= 0) {
            setIsTimedOut(true);
            setSelectedIdx(-1);
            setCurrentCombo(0);
            setLastBreakdown({ total: 0, tag: wagerActive ? 'Wager Lost!' : null, spentMs: activeTimeLimitMs });
            onHaptic('error');
          }
        }
      }
    }, 50);
    return () => window.clearInterval(timer);
  }, [activeTimeLimitMs, effectiveTimed, isTimedOut, onHaptic, selectedIdx, sessionCompleted, showShortcuts, wagerActive]);

  const currentSRS = useMemo(() => {
    if (!currentQuestion) return null;
    return (
      srsStates[currentQuestion.id] ||
      createInitialSRSState(currentQuestion.id, deck.id)
    );
  }, [currentQuestion, srsStates, deck.id]);

  const intervals = useMemo(() => {
    if (!currentSRS) {
      return { 1: '< 1m', 2: '6m', 3: '10m', 4: '4d' } as Record<ReviewRating, string>;
    }
    return previewIntervals(currentSRS);
  }, [currentSRS]);

  const handleSelectOption = useCallback(
    (idx: number) => {
      if (!currentQuestion || selectedIdx !== null || isTimedOut) return;

      const rawSpent = Date.now() - cardStartTimeRef.current;
      const spentMs = effectiveTimed
        ? Math.min(activeTimeLimitMs, rawSpent)
        : rawSpent;
      const remainingMs = effectiveTimed ? Math.max(0, activeTimeLimitMs - rawSpent) : undefined;

      const correctIdx = currentQuestion.correctIndices[0] ?? 0;
      const isCorrect = idx === correctIdx;
      setSelectedIdx(idx);

      if (isCorrect) {
        const nextCombo = currentCombo + 1;
        setCurrentCombo(nextCombo);
        setMaxSessionCombo((m) => Math.max(m, nextCombo));
        const breakdown = calculateQuestionXP({
          correct: true,
          elapsedMs: spentMs,
          newCombo: nextCombo,
          doubleXPActive: doubleBoostActive,
          remainingMs,
          timedMode: effectiveTimed,
          weekendBoostActive,
          realmMasteryActive,
        });
        const wagerBonus = wagerActive ? 50 : 0;
        const totalWithWager = breakdown.total + wagerBonus;
        setLastBreakdown({
          total: totalWithWager,
          tag: wagerActive ? 'Wager Won +50!' : breakdown.tag,
          microMedal: breakdown.microMedal,
          spentMs,
        });
        if (bossInfo?.isBoss) {
          onHaptic('bossHit', nextCombo);
        } else if (isFeverCombo(nextCombo)) {
          onHaptic('fever', nextCombo);
        } else {
          onHaptic(nextCombo >= 2 ? 'combo' : 'success', nextCombo);
        }
      } else {
        setCurrentCombo(0);
        setLastBreakdown({
          total: 0,
          tag: wagerActive ? 'Wager Lost!' : null,
          spentMs,
        });
        onHaptic('error');
      }
    },
    [
      activeTimeLimitMs,
      bossInfo?.isBoss,
      currentCombo,
      currentQuestion,
      doubleBoostActive,
      effectiveTimed,
      isTimedOut,
      onHaptic,
      realmMasteryActive,
      selectedIdx,
      wagerActive,
      weekendBoostActive,
    ]
  );

  const handleActivateDoubleBoost = useCallback(() => {
    if (!currentQuestion || isAnswered || doubleBoostsLeft <= 0 || doubleBoostActive) {
      return;
    }
    setDoubleBoostsLeft((n) => Math.max(0, n - 1));
    setDoubleBoostActive(true);
    onHaptic('select');
  }, [currentQuestion, doubleBoostActive, doubleBoostsLeft, isAnswered, onHaptic]);

  const handleActivateWager = useCallback(() => {
    if (isSuddenDeath || !currentQuestion || isAnswered || wagersLeft <= 0 || wagerActive) {
      return;
    }
    setWagersLeft((n) => Math.max(0, n - 1));
    setWagerActive(true);
    onHaptic('select');
  }, [currentQuestion, isAnswered, isSuddenDeath, onHaptic, wagerActive, wagersLeft]);

  const handleAdvance = useCallback(
    async (overrideRating?: ReviewRating) => {
      if (!currentQuestion || !isAnswered || isAdvancingRef.current) return;
      isAdvancingRef.current = true;

      const correctIdx = currentQuestion.correctIndices[0] ?? 0;
      const chosen = selectedIdx ?? -1;
      const isCorrect = !isTimedOut && chosen === correctIdx;
      const rating: ReviewRating = overrideRating ?? (isCorrect ? 3 : 1);
      const elapsedMs = lastBreakdown?.spentMs ?? (Date.now() - cardStartTimeRef.current);
      const xpEarned = isCorrect ? (lastBreakdown?.total ?? 10) : 0;

      await onRecordReview(currentQuestion, rating, isCorrect, elapsedMs, xpEarned);

      const nextResults = [
        ...results,
        {
          question: currentQuestion,
          correct: isCorrect,
          timedOut: isTimedOut,
          chosenIndex: chosen,
          elapsedMs,
          xpEarned,
          tag: lastBreakdown?.tag ?? null,
        },
      ];
      setResults(nextResults);

      const suddenDeathEnded = isSuddenDeath && !isCorrect;

      if (suddenDeathEnded || currentIdx + 1 >= questions.length) {
        onHaptic('complete');
        setSessionCompleted(true);
        const totalCorrect = nextResults.filter((r) => r.correct).length;
        const avgMs =
          nextResults.length > 0
            ? Math.round(nextResults.reduce((s, r) => s + r.elapsedMs, 0) / nextResults.length)
            : 0;
        const clearBonus = calculateRoundClearBonus(totalCorrect, nextResults.length, Boolean(bossInfo?.isBoss));
        const totalSessionXP =
          nextResults.reduce((s, r) => s + r.xpEarned, 0) + (isSuddenDeath ? totalCorrect * 15 : clearBonus.clearBonusXP);
        if (onSessionComplete) {
          onSessionComplete(
            totalCorrect,
            nextResults.length,
            isSuddenDeath ? totalCorrect * 15 : clearBonus.clearBonusXP,
            clearBonus.stars,
            avgMs,
            totalSessionXP
          );
        }
      } else {
        onHaptic('rating');
        setCurrentIdx((i) => i + 1);
      }
    },
    [
      bossInfo?.isBoss,
      currentIdx,
      currentQuestion,
      isAnswered,
      isSuddenDeath,
      isTimedOut,
      lastBreakdown,
      onHaptic,
      onRecordReview,
      onSessionComplete,
      questions.length,
      results,
      selectedIdx,
    ]
  );

  // Quick-Fire Auto-Advance timer when toggled on
  useEffect(() => {
    if (!autoAdvance || !isAnswered || sessionCompleted || showNoteEditor) return;
    const t = window.setTimeout(() => {
      void handleAdvance();
    }, 950);
    return () => window.clearTimeout(t);
  }, [autoAdvance, handleAdvance, isAnswered, sessionCompleted, showNoteEditor]);

  // Keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (sessionCompleted || !currentQuestion) return;
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') return;

      if (e.key === '?') {
        e.preventDefault();
        setShowShortcuts((s) => !s);
        return;
      }

      if (e.key === 'Escape') {
        if (showShortcuts) {
          setShowShortcuts(false);
        } else {
          onExit();
        }
        return;
      }

      if (showShortcuts) return;

      if (!isAnswered) {
        const keyNum = parseInt(e.key, 10);
        if (keyNum >= 1 && keyNum <= currentQuestion.options.length) {
          e.preventDefault();
          handleSelectOption(keyNum - 1);
          return;
        }
        const upper = e.key.toUpperCase();
        const letterIdx = OPTION_KEYS.indexOf(upper);
        if (letterIdx >= 0 && letterIdx < currentQuestion.options.length) {
          e.preventDefault();
          handleSelectOption(letterIdx);
          return;
        }
        if (upper === 'X') {
          e.preventDefault();
          handleActivateDoubleBoost();
          return;
        }
        if (upper === 'H' && currentQuestion.hint) {
          e.preventDefault();
          setShowHint(true);
          return;
        }
      } else {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          void handleAdvance();
          return;
        }
        if (e.key === '1') void handleAdvance(1);
        if (e.key === '2') void handleAdvance(2);
        if (e.key === '3') void handleAdvance(3);
        if (e.key === '4') void handleAdvance(4);
      }

      if (e.key.toUpperCase() === 'F') {
        e.preventDefault();
        onHaptic('tap');
        onToggleFlag(currentQuestion.id);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    currentQuestion,
    handleActivateDoubleBoost,
    handleAdvance,
    handleSelectOption,
    isAnswered,
    onExit,
    onHaptic,
    onToggleFlag,
    sessionCompleted,
    showShortcuts,
  ]);

  if (questions.length === 0) {
    return (
      <div className="max-w-xl mx-auto py-16 text-center space-y-5">
        <h2 className="font-display text-2xl font-bold text-[#1E1B4B] dark:text-white">
          No questions found for those topics!
        </h2>
        <p className="text-sm font-semibold text-indigo-900/70 dark:text-indigo-200/80">
          Return to the Adventure Map or broaden your topic picks.
        </p>
        <button
          onClick={onExit}
          className="px-5 py-2.5 text-sm font-bold rounded-2xl bg-amber-400 text-[#1E1B4B] border-2 border-amber-500 cartoon-btn-3d cursor-pointer"
        >
          Back to Map
        </button>
      </div>
    );
  }

  // Celebration Summary Screen
  if (sessionCompleted) {
    const total = results.length;
    const correctCount = results.filter((r) => r.correct).length;
    const clearBonus = calculateRoundClearBonus(correctCount, total, Boolean(bossInfo?.isBoss));
    const displayBonusXP = isSuddenDeath ? correctCount * 15 : clearBonus.clearBonusXP;
    const totalEarnedXP = sessionQuestionXP + displayBonusXP;
    const accuracy = total > 0 ? Math.round((correctCount / total) * 100) : 0;
    const avgTime =
      total > 0
        ? (results.reduce((a, b) => a + b.elapsedMs, 0) / total / 1000).toFixed(1)
        : '0.0';
    const fastestMs = results
      .filter((r) => r.correct)
      .reduce<number | null>((min, r) => (min === null || r.elapsedMs < min ? r.elapsedMs : min), null);
    const missedQuestions = results.filter((r) => !r.correct).map((r) => r.question);
    const leveledUp = currentLevel > startLevel;
    const canSecondWind = !isSuddenDeath && accuracy < 75 && missedQuestions.length > 0 && missedQuestions.length <= 4;

    const byDiff: Record<DifficultyLevel, { total: number; correct: number }> = {
      1: { total: 0, correct: 0 },
      2: { total: 0, correct: 0 },
      3: { total: 0, correct: 0 },
    };
    for (const r of results) {
      byDiff[r.question.difficulty].total += 1;
      if (r.correct) byDiff[r.question.difficulty].correct += 1;
    }

    return (
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        className="max-w-2xl mx-auto py-4 space-y-6"
      >
        {leveledUp && (
          <div className="p-4 rounded-3xl border-3 border-amber-400 bg-gradient-to-r from-amber-400 to-orange-400 text-[#1E1B4B] flex items-center justify-between gap-4 shadow-md">
            <div className="flex items-center gap-3">
              <Award className="w-6 h-6 shrink-0" />
              <div>
                <div className="text-xs font-extrabold uppercase tracking-wide opacity-80">Level Up + 1 Wheel Spin!</div>
                <div className="font-display text-base font-bold">
                  Reached Level {currentLevel.toLocaleString('en-US')} · {currentRankLabel}
                </div>
              </div>
            </div>
            <span className="font-mono text-sm font-bold tabular-nums">
              +{(currentLevel - startLevel).toLocaleString('en-US')} Lv
            </span>
          </div>
        )}

        <div className="flex flex-col items-center text-center space-y-2.5">
          <div className="w-24 h-24 rounded-3xl border-3 border-amber-300 dark:border-amber-400/60 overflow-hidden bg-amber-50 shadow-md">
            <img
              src={CARTOON_ASSETS.trophyCelebration}
              alt="QuizUp Celebration Trophy"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
          </div>

          {!isSuddenDeath && (
            <div className="flex items-center gap-2 pt-1">
              {[1, 2, 3].map((s) => (
                <motion.div
                  key={s}
                  initial={{ scale: 0, rotate: -20 }}
                  animate={{ scale: 1, rotate: 0 }}
                  transition={{ delay: 0.1 * s, type: 'spring', stiffness: 320, damping: 18 }}
                >
                  <Star
                    className={`w-8 h-8 ${
                      s <= clearBonus.stars
                        ? 'text-amber-400 fill-amber-400 drop-shadow-sm'
                        : 'text-indigo-200 dark:text-white/15'
                    }`}
                  />
                </motion.div>
              ))}
            </div>
          )}

          <p className="text-xs font-bold text-sky-600 dark:text-sky-300 tabular-nums">
            {deck.title} · {isSuddenDeath ? `Endless Floor ${correctCount} Reached!` : clearBonus.rankLabel}
          </p>
          <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#1E1B4B] dark:text-white">
            {isSuddenDeath
              ? correctCount > suddenDeathBestFloor
                ? 'New Endless Record!'
                : 'Endless Rush Complete!'
              : bossInfo?.isBoss && accuracy >= 50
              ? `${bossInfo.bossName} Defeated!`
              : 'Awesome Job!'}
          </h1>
          <div className="inline-flex items-center gap-1.5 px-3.5 py-1 rounded-2xl bg-purple-50 dark:bg-purple-950/40 border-2 border-purple-200 dark:border-purple-500/40 text-xs font-bold text-purple-700 dark:text-purple-200 tabular-nums">
            <Trophy className="w-3.5 h-3.5 text-amber-500" />
            Explorer Position: #{explorerPosition.toLocaleString('en-US')}
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5">
          <div className="p-5 border-2 border-amber-300 dark:border-amber-500/50 rounded-3xl bg-amber-50 dark:bg-amber-950/30 atelier-surface space-y-1">
            <div className="text-xs font-bold text-amber-800 dark:text-amber-300">Total XP Won</div>
            <div className="font-mono text-2xl sm:text-3xl font-bold gold-foil-text tabular-nums">
              +{totalEarnedXP}
            </div>
            <div className="text-xs font-semibold text-indigo-900/65 dark:text-indigo-200/75 tabular-nums">
              +{displayBonusXP} clear bonus
            </div>
          </div>

          <div className="p-5 border-2 border-emerald-300 dark:border-emerald-500/40 rounded-3xl bg-emerald-50 dark:bg-emerald-950/30 atelier-surface space-y-1">
            <div className="text-xs font-bold text-emerald-800 dark:text-emerald-300">
              {isSuddenDeath ? 'Floor Streak' : 'Accuracy'}
            </div>
            <div className="font-mono text-2xl sm:text-3xl font-bold text-[#1E1B4B] dark:text-white tabular-nums">
              {isSuddenDeath ? `${correctCount}` : `${accuracy}%`}
            </div>
            <div className="text-xs font-semibold text-indigo-900/65 dark:text-indigo-200/75 tabular-nums">
              {isSuddenDeath ? `Best: Floor ${Math.max(correctCount, suddenDeathBestFloor)}` : `${correctCount} of ${total} · ${maxSessionCombo}x combo`}
            </div>
          </div>

          <div className="p-5 border-2 border-sky-300 dark:border-sky-500/40 rounded-3xl bg-sky-50 dark:bg-sky-950/30 atelier-surface space-y-1">
            <div className="text-xs font-bold text-sky-800 dark:text-sky-300">Avg Speed</div>
            <div className="font-mono text-2xl sm:text-3xl font-bold text-[#1E1B4B] dark:text-white tabular-nums">
              {avgTime}s
            </div>
            <div className="text-xs font-semibold text-indigo-900/65 dark:text-indigo-200/75 tabular-nums">
              {fastestMs !== null ? `Best ${(fastestMs / 1000).toFixed(2)}s` : `${elapsedSec}s total`}
            </div>
          </div>

          <div className="p-5 border-2 border-purple-300 dark:border-purple-500/40 rounded-3xl bg-purple-50 dark:bg-purple-950/30 atelier-surface space-y-1.5">
            <div className="text-xs font-bold text-purple-800 dark:text-purple-300">By Tier</div>
            <div className="space-y-0.5 text-xs font-mono tabular-nums">
              {([1, 2, 3] as DifficultyLevel[]).map((d) => (
                <div key={d} className="flex justify-between">
                  <span className="text-indigo-900/65 dark:text-indigo-200/75">{DIFFICULTY_LABELS[d]}</span>
                  <span className="font-bold text-[#1E1B4B] dark:text-white">
                    {byDiff[d].total > 0 ? `${byDiff[d].correct}/${byDiff[d].total}` : '—'}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* #8 Dramatic Second Wind Comeback Banner */}
        {canSecondWind && (
          <div className="p-4 sm:p-5 rounded-3xl border-2 border-rose-400 bg-rose-50 dark:bg-rose-950/35 flex flex-wrap items-center justify-between gap-4">
            <div className="space-y-0.5">
              <div className="font-display text-base font-bold text-rose-700 dark:text-rose-200">
                Second Wind Comeback!
              </div>
              <p className="text-xs sm:text-sm font-semibold text-rose-900/75 dark:text-rose-200/80">
                So close! Redo the {missedQuestions.length} missed question{missedQuestions.length === 1 ? '' : 's'} right now to snag bonus XP & stars!
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                onHaptic('tap');
                onRetryMissed(missedQuestions, true);
              }}
              className="px-5 py-2.5 rounded-2xl bg-rose-500 text-white border-2 border-rose-600 text-sm font-display font-bold cartoon-btn-3d cursor-pointer"
            >
              Revive Round!
            </button>
          </div>
        )}

        {/* Actions */}
        <div className="flex flex-wrap items-center gap-3">
          {onPlayNextLevel && !isSuddenDeath && (
            <motion.button
              whileTap={{ scale: 0.97 }}
              onClick={() => {
                onHaptic('tap');
                onPlayNextLevel();
              }}
              className="flex-1 min-w-[150px] inline-flex items-center justify-center gap-1.5 px-4 py-3 text-sm font-bold rounded-2xl bg-gradient-to-r from-amber-400 to-orange-400 text-[#1E1B4B] border-2 border-amber-500 cartoon-btn-3d cursor-pointer"
            >
              Next Level <ArrowRight className="w-4 h-4" />
            </motion.button>
          )}

          <motion.button
            whileTap={{ scale: 0.97 }}
            onClick={() => {
              onHaptic('tap');
              onRestartQuiz();
            }}
            className="flex-1 min-w-[140px] px-4 py-3 text-sm font-bold rounded-2xl border-2 border-sky-300 dark:border-sky-500/45 bg-sky-50 dark:bg-[#1E2242] text-[#1E1B4B] dark:text-white cartoon-btn-3d cursor-pointer"
          >
            {isSuddenDeath ? 'Play Endless Again' : 'New Random Set'}
          </motion.button>

          {missedQuestions.length > 0 && !canSecondWind && (
            <motion.button
              whileTap={{ scale: 0.97 }}
              onClick={() => {
                onHaptic('tap');
                onRetryMissed(missedQuestions, false);
              }}
              className="flex-1 min-w-[140px] inline-flex items-center justify-center gap-1.5 px-4 py-3 text-sm font-bold rounded-2xl border-2 border-rose-300 dark:border-rose-500/45 bg-rose-50 dark:bg-rose-950/35 text-rose-700 dark:text-rose-200 cartoon-btn-3d cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              Retry Missed ({missedQuestions.length})
            </motion.button>
          )}

          <motion.button
            whileTap={{ scale: 0.97 }}
            onClick={() => {
              onHaptic('tap');
              onExit();
            }}
            className="flex-1 min-w-[110px] px-4 py-3 text-sm font-bold rounded-2xl border-2 border-indigo-950/15 dark:border-white/15 bg-white dark:bg-[#1E2242] text-[#1E1B4B] dark:text-white cartoon-btn-3d cursor-pointer"
          >
            {isSuddenDeath ? 'Dashboard' : 'Map'}
          </motion.button>
        </div>

        {/* Question Review Breakdown */}
        <div className="space-y-3">
          <h2 className="font-display text-lg font-bold text-[#1E1B4B] dark:text-white">
            Answer Recap
          </h2>
          <div className="divide-y-2 divide-amber-100 dark:divide-white/10 border-2 border-amber-200 dark:border-white/15 rounded-3xl overflow-hidden">
            {results.map((item, idx) => (
              <div key={`${item.question.id}-${idx}`} className="p-4 bg-white dark:bg-[#1B1F3B] space-y-1.5">
                <div className="flex items-start justify-between gap-4">
                  <div className="space-y-1">
                    <div className="text-[11px] font-bold text-indigo-900/60 dark:text-indigo-200/70 tabular-nums">
                      {DIFFICULTY_LABELS[item.question.difficulty]} · {item.question.domainLabel} · {(item.elapsedMs / 1000).toFixed(2)}s
                    </div>
                    <p className="text-sm font-bold text-[#1E1B4B] dark:text-white">
                      {item.question.prompt}
                    </p>
                  </div>
                  <span className="inline-flex items-center gap-1 text-xs font-bold shrink-0 tabular-nums">
                    {item.correct ? (
                      <span className="text-emerald-600 dark:text-emerald-300 inline-flex items-center gap-1">
                        <Check className="w-4 h-4 stroke-[3]" /> +{item.xpEarned} XP
                      </span>
                    ) : (
                      <span className="text-rose-500 dark:text-rose-300 inline-flex items-center gap-1">
                        <X className="w-4 h-4" /> {item.timedOut ? 'Time Up' : 'Missed'}
                      </span>
                    )}
                  </span>
                </div>
                <p className="text-xs font-semibold text-indigo-900/70 dark:text-indigo-200/80">
                  Correct: <span className="text-[#1E1B4B] dark:text-white font-bold">{item.question.answer}</span>
                  {!item.correct && item.chosenIndex >= 0 && (
                    <> · Selected: {item.question.options[item.chosenIndex]}</>
                  )}
                </p>
              </div>
            ))}
          </div>
        </div>
      </motion.div>
    );
  }

  const progressPct = isSuddenDeath
    ? Math.min(100, ((currentIdx + (isAnswered ? 1 : 0)) % 10) * 10 || 10)
    : Math.round(((currentIdx + (isAnswered ? 1 : 0)) / questions.length) * 100);
  const timerPct = effectiveTimed ? Math.max(0, Math.min(100, (timeLeftMs / activeTimeLimitMs) * 100)) : 100;
  const timerSecondsStr = effectiveTimed
    ? (timeLeftMs / 1000).toFixed(1)
    : (questionElapsedMs / 1000).toFixed(1);
  const isUrgent = effectiveTimed && !isAnswered && timeLeftMs <= 1400;
  const correctIdx = currentQuestion.correctIndices[0] ?? 0;
  const answeredCorrect = !isTimedOut && selectedIdx === correctIdx;
  const liveSessionXP = sessionQuestionXP + (isAnswered && answeredCorrect ? (lastBreakdown?.total ?? 10) : 0);

  const feverActive = isFeverCombo(currentCombo);
  const comboMultiplier = getComboMultiplier(currentCombo);
  const cardSkinClass = getCardSkinStyle(equippedCardSkin);

  // Boss HP progress
  const bossDamage = results.filter((r) => r.correct).length + (isAnswered && answeredCorrect ? 1 : 0);
  const bossMaxHP = Math.max(1, Math.ceil(questions.length * 0.65));
  const bossHPLeft = Math.max(0, bossMaxHP - bossDamage);

  return (
    <div className="max-w-3xl mx-auto h-[calc(100dvh-1rem)] sm:h-[calc(100dvh-1.5rem)] overflow-hidden flex flex-col justify-between gap-2.5 sm:gap-3">
      {/* Zero-Scroll Gamified Top Bar */}
      <div className="shrink-0 space-y-2">
        <div className="flex items-center justify-between gap-2">
          <button
            onClick={() => {
              onHaptic('tap');
              onExit();
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-2xl border-2 border-indigo-950/15 dark:border-white/15 bg-white dark:bg-[#1E2242] text-xs sm:text-sm font-bold text-[#1E1B4B] dark:text-white hover:border-amber-400 transition-all cursor-pointer whitespace-nowrap shrink-0"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>Exit</span>
          </button>

          <div className="flex items-center gap-2 text-xs sm:text-sm font-bold text-indigo-900/75 dark:text-indigo-200/85 tabular-nums truncate">
            <img
              src={CARTOON_ASSETS.owlMascot}
              alt="QuizUp Mascot"
              referrerPolicy="no-referrer"
              className="w-6 h-6 rounded-lg object-cover border border-amber-300 hidden sm:block shrink-0"
            />
            <span className="font-display font-bold text-[#1E1B4B] dark:text-white truncate">
              {isSuddenDeath ? `Endless Floor ${currentIdx + 1}` : deck.title}
            </span>
            {!isSuddenDeath && (
              <>
                <span aria-hidden="true">·</span>
                <span className="shrink-0">
                  {currentIdx + 1}/{questions.length}
                </span>
              </>
            )}
            <span aria-hidden="true">·</span>
            <span className="font-mono font-bold gold-foil-text shrink-0">
              +{liveSessionXP} XP
            </span>
            {currentCombo >= 2 && (
              <span
                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-lg font-mono font-bold shrink-0 ${
                  feverActive
                    ? 'bg-gradient-to-r from-orange-500 to-rose-500 text-white shadow-sm'
                    : 'bg-orange-100 dark:bg-orange-950/60 text-orange-600 dark:text-orange-300'
                }`}
              >
                <Flame className="w-3.5 h-3.5" />
                {feverActive ? `FEVER ${comboMultiplier}x` : `${currentCombo}x`}
              </span>
            )}
          </div>

          {/* Live Timer + Clean Tactical Controls */}
          <div className="flex items-center gap-1.5 shrink-0">
            <span
              className={`inline-flex items-center gap-1 px-2.5 py-1.5 text-xs sm:text-sm font-mono font-bold rounded-2xl border-2 tabular-nums transition-colors ${
                !effectiveTimed
                  ? 'border-sky-300 dark:border-sky-500/45 bg-sky-50 dark:bg-sky-950/40 text-sky-700 dark:text-sky-200'
                  : isUrgent
                  ? 'border-rose-500 bg-rose-500 text-white'
                  : 'border-amber-300 dark:border-amber-500/45 bg-amber-50 dark:bg-[#1E2242] text-[#1E1B4B] dark:text-white'
              }`}
              title={effectiveTimed ? 'Time remaining per question' : 'Untimed mode active (toggle in Settings)'}
            >
              {effectiveTimed ? (
                <>
                  <Clock className="w-3.5 h-3.5" />
                  <span>{isAnswered ? (isTimedOut ? '0.0s' : `${timerSecondsStr}s`) : `${timerSecondsStr}s`}</span>
                </>
              ) : (
                <>
                  <InfinityIcon className="w-3.5 h-3.5" />
                  <span>{timerSecondsStr}s</span>
                </>
              )}
            </span>

            <button
              type="button"
              disabled={isAnswered || doubleBoostsLeft <= 0 || doubleBoostActive}
              onClick={handleActivateDoubleBoost}
              title="2x XP Boost for this question (X)"
              className={`inline-flex items-center gap-1 px-2.5 py-1.5 text-xs sm:text-sm font-bold rounded-2xl border-2 transition-colors cursor-pointer disabled:opacity-40 ${
                doubleBoostActive
                  ? 'border-amber-500 bg-amber-400 text-[#1E1B4B]'
                  : 'border-amber-300 dark:border-amber-500/45 bg-white dark:bg-[#1E2242] text-amber-600 dark:text-amber-300 hover:border-amber-400'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span className="font-mono tabular-nums">2x</span>
            </button>

            {!isSuddenDeath && (
              <button
                type="button"
                disabled={isAnswered || wagersLeft <= 0 || wagerActive}
                onClick={handleActivateWager}
                title="Double Down: Risk +50 XP wager on this question"
                className={`hidden sm:inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-bold rounded-2xl border-2 transition-colors cursor-pointer disabled:opacity-40 ${
                  wagerActive
                    ? 'border-rose-500 bg-rose-500 text-white'
                    : 'border-rose-300 dark:border-rose-500/45 bg-white dark:bg-[#1E2242] text-rose-600 dark:text-rose-300 hover:border-rose-400'
                }`}
              >
                <Swords className="w-3.5 h-3.5" />
                <span>Wager</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                onHaptic('tap');
                setAutoAdvance((v) => !v);
              }}
              title="Quick-Fire Auto-Advance"
              className={`p-2 rounded-2xl border-2 transition-colors cursor-pointer ${
                autoAdvance
                  ? 'bg-amber-400 text-[#1E1B4B] border-amber-500'
                  : 'border-indigo-950/15 dark:border-white/15 bg-white dark:bg-[#1E2242] text-indigo-400 hover:text-[#1E1B4B] dark:hover:text-white'
              }`}
            >
              <Zap className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => {
                onHaptic('tap');
                onToggleFlag(currentQuestion.id);
              }}
              aria-label={isFlagged ? 'Remove favorite' : 'Save question'}
              title="Save favorite (F)"
              className={`p-2 rounded-2xl border-2 transition-colors cursor-pointer ${
                isFlagged
                  ? 'bg-rose-500 text-white border-rose-600'
                  : 'border-indigo-950/15 dark:border-white/15 bg-white dark:bg-[#1E2242] text-indigo-400 hover:border-rose-400'
              }`}
            >
              <Bookmark className={`w-4 h-4 ${isFlagged ? 'fill-current' : ''}`} />
            </button>

            <button
              type="button"
              onClick={() => {
                onHaptic('tap');
                setShowShortcuts(true);
              }}
              title="Keyboard Shortcuts (?)"
              className="hidden sm:inline-flex p-2 rounded-2xl border-2 border-indigo-950/15 dark:border-white/15 bg-white dark:bg-[#1E2242] text-indigo-400 hover:text-[#1E1B4B] dark:hover:text-white cursor-pointer"
            >
              <Keyboard className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* #3 Boss Battle Health Bar OR Standard Progress + Personal Best Ghost */}
        {bossInfo?.isBoss ? (
          <div className="px-3 py-1.5 rounded-2xl border-2 border-rose-300 dark:border-rose-500/45 bg-rose-50/90 dark:bg-rose-950/40 flex items-center gap-3">
            <span className="inline-flex items-center gap-1.5 text-xs font-display font-bold text-rose-700 dark:text-rose-200 shrink-0">
              <Skull className="w-4 h-4" /> {bossInfo.bossName}
            </span>
            <div className="flex-1 h-2.5 bg-white dark:bg-[#13152A] rounded-full overflow-hidden border border-rose-200">
              <motion.div
                className="h-full bg-gradient-to-r from-rose-500 to-orange-500 rounded-full"
                initial={false}
                animate={{ width: `${Math.round((bossHPLeft / bossMaxHP) * 100)}%` }}
                transition={{ duration: 0.28 }}
              />
            </div>
            <span className="font-mono text-xs font-bold text-rose-700 dark:text-rose-200 tabular-nums shrink-0">
              HP {bossHPLeft}/{bossMaxHP} · 3x Clear XP
            </span>
          </div>
        ) : (
          <div className="space-y-1">
            <div className="h-2.5 w-full bg-amber-100 dark:bg-[#23274D] rounded-full overflow-hidden border border-amber-200 dark:border-white/10">
              <motion.div
                className="h-full bg-gradient-to-r from-amber-400 via-sky-400 to-emerald-400 rounded-full"
                initial={false}
                animate={{ width: `${progressPct}%` }}
                transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
              />
            </div>
            {personalBestGhost && (
              <div className="flex items-center justify-between text-xs font-bold text-indigo-900/60 dark:text-indigo-200/70 px-1 tabular-nums">
                <span>Ghost Best: {personalBestGhost.bestPct}% · {(personalBestGhost.bestAvgMs / 1000).toFixed(1)}s pace</span>
                <span>Target: {personalBestGhost.bestXP} XP</span>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Zero-Scroll Cartoon Quiz Stage */}
      <AnimatePresence mode="wait">
        <motion.div
          key={`${currentQuestion.id}-${currentIdx}`}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -8 }}
          transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
          className="flex-1 min-h-0 flex flex-col justify-between gap-2 sm:gap-2.5 overflow-hidden"
        >
          {/* Main Cartoon Question Stage Card (Supports Fever Mode Glow + Equipped Card Skin!) */}
          <div
            className={`relative flex-1 min-h-0 flex flex-col border-3 rounded-[2rem] bg-atelier-dots atelier-surface overflow-hidden transition-all ${
              feverActive
                ? 'border-orange-500 ring-4 ring-orange-400/40 bg-gradient-to-br from-amber-50 via-white to-orange-50 dark:from-[#2A1822] dark:via-[#1B1F3B] dark:to-[#291C1B]'
                : cardSkinClass
            }`}
          >
            {/* Depleting Countdown Ribbon */}
            <div className="h-2.5 w-full bg-amber-100 dark:bg-[#13152A] overflow-hidden shrink-0">
              <div
                className={`h-full transition-[width] duration-75 ease-linear ${
                  isUrgent
                    ? 'bg-rose-500'
                    : feverActive
                    ? 'bg-gradient-to-r from-orange-500 via-amber-400 to-rose-500'
                    : 'bg-gradient-to-r from-emerald-400 via-amber-400 to-orange-400'
                }`}
                style={{ width: `${effectiveTimed && isAnswered && isTimedOut ? 0 : timerPct}%` }}
              />
            </div>

            <div className="flex-1 min-h-0 flex flex-col justify-between p-5 sm:p-7 gap-3 sm:gap-4">
              {/* Unboxed Topic + Difficulty + Weekend Boost + Live XP Pop */}
              <div className="shrink-0 flex items-center justify-between gap-3 text-xs sm:text-sm font-bold text-indigo-900/75 dark:text-indigo-200/85 tabular-nums">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="text-amber-500 shrink-0" aria-hidden="true">
                    {'★'.repeat(currentQuestion.difficulty)}
                  </span>
                  <span className="text-[#1E1B4B] dark:text-white shrink-0">
                    {DIFFICULTY_LABELS[currentQuestion.difficulty]}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="truncate text-sky-600 dark:text-sky-300">{currentQuestion.domainLabel}</span>
                  {weekendBoostActive && (
                    <span className="hidden sm:inline text-xs font-extrabold text-orange-600 dark:text-orange-300">
                      · 1.5x Weekend
                    </span>
                  )}
                </div>

                {isAnswered ? (
                  answeredCorrect ? (
                    <motion.span
                      initial={{ scale: 0.75, opacity: 0 }}
                      animate={{ scale: 1, opacity: 1 }}
                      className="inline-flex items-center gap-1.5 font-mono font-bold text-emerald-600 dark:text-emerald-300 shrink-0"
                    >
                      <span>+{lastBreakdown?.total ?? 10} XP!</span>
                      {lastBreakdown?.tag && (
                        <span className="px-2 py-0.5 rounded-lg bg-amber-100 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300 text-xs">
                          {lastBreakdown.tag}
                        </span>
                      )}
                    </motion.span>
                  ) : (
                    <span className="font-mono font-bold text-rose-500 dark:text-rose-300 shrink-0">
                      {isTimedOut ? "Time's Up! 0 XP" : 'Nice Try! 0 XP'}
                    </span>
                  )
                ) : (
                  <span className="font-mono shrink-0 opacity-75">
                    #{(currentQuestion.index ?? currentIdx + 1).toLocaleString('en-US')}
                  </span>
                )}
              </div>

              {/* Question Prompt */}
              <div className="shrink-0 flex flex-col justify-center space-y-2 py-0.5">
                <h2 className="font-display text-[19px] sm:text-[23px] md:text-[25px] font-bold tracking-tight text-[#1E1B4B] dark:text-white leading-snug text-balance">
                  {currentQuestion.prompt}
                </h2>

                {currentQuestion.hint && !isAnswered && (
                  <div>
                    {!showHint ? (
                      <button
                        type="button"
                        onClick={() => {
                          onHaptic('tap');
                          setShowHint(true);
                        }}
                        className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-bold text-sky-600 dark:text-sky-300 hover:underline transition-colors cursor-pointer"
                      >
                        <HelpCircle className="w-4 h-4" /> Need a Clue? (H)
                      </button>
                    ) : (
                      <p className="text-xs sm:text-sm font-bold text-amber-700 dark:text-amber-300 leading-snug">
                        Clue: {currentQuestion.hint}
                      </p>
                    )}
                  </div>
                )}
              </div>

              {/* 4-Option Chunky Cartoon MCQ Tiles */}
              <div className="flex-1 min-h-0 flex flex-col justify-center">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-3.5">
                  {currentQuestion.options.map((opt, idx) => {
                    const isSelected = selectedIdx === idx;
                    const isCorrectOpt = correctIdx === idx;

                    let rowStyle =
                      'border-indigo-200 dark:border-white/15 hover:border-amber-400 bg-white dark:bg-[#23274D] text-[#1E1B4B] dark:text-white cartoon-btn-3d';

                    if (isAnswered && isCorrectOpt) {
                      rowStyle =
                        'border-emerald-500 bg-emerald-500 text-white shadow-[0_5px_0_#047857]';
                    } else if (isAnswered && isSelected && !isCorrectOpt) {
                      rowStyle =
                        'border-rose-400 bg-rose-500 text-white shadow-[0_5px_0_#BE123C]';
                    }

                    return (
                      <motion.button
                        key={idx}
                        whileHover={isAnswered ? undefined : { y: -2 }}
                        whileTap={isAnswered ? undefined : { scale: 0.98 }}
                        disabled={isAnswered}
                        onClick={() => handleSelectOption(idx)}
                        className={`w-full text-left px-4 py-3 sm:px-4 sm:py-3.5 rounded-2xl border-2 transition-all flex items-center justify-between gap-3 cursor-pointer disabled:cursor-default min-h-[52px] sm:min-h-[62px] ${rowStyle}`}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <span
                            className={`w-8 h-8 sm:w-9 sm:h-9 rounded-xl border-2 flex items-center justify-center font-mono text-xs sm:text-sm font-bold shrink-0 tabular-nums ${
                              isAnswered && (isCorrectOpt || isSelected)
                                ? 'bg-white/20 border-white/60 text-white'
                                : OPTION_BADGE_COLORS[idx]
                            }`}
                          >
                            {OPTION_KEYS[idx]}
                          </span>
                          <span className="text-sm sm:text-[15px] font-bold leading-snug line-clamp-2">
                            {opt}
                          </span>
                        </div>

                        {isAnswered && isCorrectOpt && (
                          <Check className="w-5 h-5 stroke-[3] shrink-0" />
                        )}
                        {isAnswered && isSelected && !isCorrectOpt && (
                          <X className="w-5 h-5 stroke-[3] shrink-0" />
                        )}
                      </motion.button>
                    );
                  })}
                </div>
              </div>

              {/* Compact Post-Answer Fun Fact Line */}
              {isAnswered && (
                <motion.div
                  initial={{ opacity: 0, y: 4 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.16 }}
                  className="shrink-0 pt-2 border-t-2 border-amber-100 dark:border-white/10 flex items-center justify-between gap-3"
                >
                  <p className="text-[11px] sm:text-xs font-semibold text-indigo-900/80 dark:text-indigo-200/85 leading-snug line-clamp-2 min-w-0">
                    {currentQuestion.explanation}
                    {notes[currentQuestion.id]?.note && (
                      <span className="ml-2 text-amber-600 dark:text-amber-300 font-bold">
                        · Note: {notes[currentQuestion.id].note}
                      </span>
                    )}
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      onHaptic('tap');
                      setShowNoteEditor(true);
                    }}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl border-2 border-sky-300 dark:border-sky-500/45 bg-sky-50 dark:bg-sky-950/40 text-[11px] font-bold text-sky-700 dark:text-sky-200 shrink-0 cursor-pointer whitespace-nowrap"
                  >
                    <PencilLine className="w-3 h-3" />
                    {notes[currentQuestion.id]?.note ? 'Edit Note' : 'Note'}
                  </button>
                </motion.div>
              )}
            </div>
          </div>

          {/* Bottom Dock: Shortcut Hint OR Next + SM-2 Buttons */}
          <div className="shrink-0">
            {!isAnswered ? (
              <div className="hidden sm:flex items-center justify-between px-2 py-0.5 text-[11px] font-bold text-indigo-950/50 dark:text-indigo-200/60">
                <span>Press A–D or 1–4 to answer!</span>
                <span>
                  X: 2x XP · F: Save · ?: Keys
                </span>
              </div>
            ) : (
              <motion.div
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.16 }}
                className="flex flex-col sm:flex-row items-stretch gap-2"
              >
                <button
                  onClick={() => void handleAdvance()}
                  className="sm:flex-1 py-2.5 sm:py-3 px-5 rounded-2xl bg-gradient-to-r from-amber-400 to-orange-400 text-[#1E1B4B] border-2 border-amber-500 text-xs sm:text-sm font-display font-bold cartoon-btn-3d cursor-pointer whitespace-nowrap"
                >
                  {currentIdx + 1 >= questions.length ? 'Finish Quiz! (Enter)' : 'Next Question! (Enter)'}
                </button>

                <div className="grid grid-cols-4 gap-1.5 sm:w-[316px] shrink-0">
                  {([
                    { rating: 1 as ReviewRating, label: 'Again' },
                    { rating: 2 as ReviewRating, label: 'Hard' },
                    { rating: 3 as ReviewRating, label: 'Good' },
                    { rating: 4 as ReviewRating, label: 'Easy' },
                  ]).map((btn) => (
                    <button
                      key={btn.rating}
                      onClick={() => void handleAdvance(btn.rating)}
                      className="py-1.5 sm:py-2 px-1.5 rounded-2xl border-2 border-indigo-200 dark:border-white/15 hover:border-amber-400 text-center transition-colors cursor-pointer bg-white dark:bg-[#1B1F3B]"
                    >
                      <div className="text-[11px] font-bold text-[#1E1B4B] dark:text-white leading-tight">
                        {btn.label}
                      </div>
                      <div className="text-[10px] text-indigo-900/60 dark:text-indigo-200/70 font-mono tabular-nums leading-tight">
                        {intervals[btn.rating]}
                      </div>
                    </button>
                  ))}
                </div>
              </motion.div>
            )}
          </div>
        </motion.div>
      </AnimatePresence>

      {/* Personal Note Editor Modal */}
      {showNoteEditor && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#1E1B4B]/55 p-4 backdrop-blur-xs"
          onClick={() => setShowNoteEditor(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-3xl border-3 border-sky-300 dark:border-sky-500/45 bg-white dark:bg-[#1B1F3B] atelier-surface p-6 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-bold text-[#1E1B4B] dark:text-white">
                My Study Note
              </h3>
              <button
                type="button"
                onClick={() => setShowNoteEditor(false)}
                className="p-1 text-indigo-400 hover:text-[#1E1B4B] dark:hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <textarea
              rows={3}
              autoFocus
              value={noteDraft}
              onChange={(e) => setNoteDraft(e.target.value)}
              placeholder="Write a helpful memory trick or note..."
              className="w-full p-3 text-xs font-semibold rounded-2xl border-2 border-sky-200 dark:border-white/15 bg-sky-50/40 dark:bg-[#13152A] text-[#1E1B4B] dark:text-white focus:outline-none focus:border-amber-400"
            />
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowNoteEditor(false)}
                className="px-3.5 py-2 text-xs font-bold text-indigo-900/65 dark:text-indigo-200 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => {
                  onHaptic('success');
                  onSaveNote(currentQuestion.id, noteDraft);
                  setShowNoteEditor(false);
                }}
                className="px-4 py-2 text-xs font-bold rounded-2xl bg-amber-400 text-[#1E1B4B] border-2 border-amber-500 cartoon-btn-3d cursor-pointer"
              >
                Save Note
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Keyboard Shortcuts Reference Modal */}
      {showShortcuts && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#1E1B4B]/55 p-4 backdrop-blur-xs"
          onClick={() => setShowShortcuts(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-3xl border-3 border-amber-300 dark:border-amber-500/45 bg-white dark:bg-[#1B1F3B] atelier-surface p-6 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-bold text-[#1E1B4B] dark:text-white">
                Keyboard Controls
              </h3>
              <button
                type="button"
                onClick={() => setShowShortcuts(false)}
                className="p-1 text-indigo-400 hover:text-[#1E1B4B] dark:hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-2.5 text-xs font-semibold">
              {[
                { key: 'A–D / 1–4', desc: 'Pick an answer choice' },
                { key: 'X', desc: 'Activate 2x XP Boost' },
                { key: 'H', desc: 'Reveal clue (if available)' },
                { key: 'Enter / Space', desc: 'Go to next question' },
                { key: '1–4 (after)', desc: 'Pick memory review timing' },
                { key: 'F', desc: 'Save question to Favorites' },
              ].map((row) => (
                <div key={row.key} className="flex items-center justify-between gap-4">
                  <span className="text-indigo-900/70 dark:text-indigo-200/80">{row.desc}</span>
                  <kbd className="px-2.5 py-1 rounded-xl border-2 border-amber-200 dark:border-white/15 bg-amber-50 dark:bg-[#13152A] font-mono text-[11px] font-bold text-[#1E1B4B] dark:text-white">
                    {row.key}
                  </kbd>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
