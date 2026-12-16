import {
  Deck,
  DifficultyLevel,
  DomainStat,
  QuestionNote,
  ReviewLog,
  SRSState,
  ScholarProfile,
  SpeedDistribution,
  StudyPreferences,
} from '../types/study';
import { SYSTEM_DECKS, TOTAL_BANK_QUESTIONS } from '../data/questionBank';

// Keep IndexedDB name stable so existing offline user progress is preserved seamlessly
const DB_NAME = 'axiom_offline_db';
const DB_VERSION = 2;

const STORE_DECKS = 'decks';
const STORE_SRS = 'srsStates';
const STORE_LOGS = 'reviewLogs';
const STORE_META = 'meta';
const STORE_NOTES = 'questionNotes';

export const DEFAULT_PROFILE: ScholarProfile = {
  name: 'Explorer',
  motto: 'Curious minds discover the world!',
  avatarId: 'owl',
};

export const DEFAULT_PREFERENCES: StudyPreferences = {
  dailyGoal: 25,
  theme: 'light',
  hapticsEnabled: true,
  soundEnabled: false,
  autoAdvanceQuiz: false,
  timedMode: true,
  difficultyMode: 'progressive',
  newCardsPerSession: 15,
  quizLength: 10,
  selectedTopics: [],
};

function openDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_DECKS)) {
        db.createObjectStore(STORE_DECKS, { keyPath: 'id' });
      }
      if (!db.objectStoreNames.contains(STORE_SRS)) {
        const srs = db.createObjectStore(STORE_SRS, { keyPath: 'cardId' });
        srs.createIndex('dueAt', 'dueAt', { unique: false });
        srs.createIndex('deckId', 'deckId', { unique: false });
      }
      if (!db.objectStoreNames.contains(STORE_LOGS)) {
        const logs = db.createObjectStore(STORE_LOGS, { keyPath: 'id' });
        logs.createIndex('reviewedAt', 'reviewedAt', { unique: false });
      }
      if (!db.objectStoreNames.contains(STORE_META)) {
        db.createObjectStore(STORE_META, { keyPath: 'key' });
      }
      if (!db.objectStoreNames.contains(STORE_NOTES)) {
        db.createObjectStore(STORE_NOTES, { keyPath: 'cardId' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function getAllFromStore<T>(storeName: string): Promise<T[]> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readonly');
    const store = tx.objectStore(storeName);
    const req = store.getAll();
    req.onsuccess = () => resolve(req.result as T[]);
    req.onerror = () => reject(req.error);
  });
}

async function putInStore<T>(storeName: string, value: T): Promise<void> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite');
    tx.objectStore(storeName).put(value);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

async function deleteFromStore(storeName: string, key: string): Promise<void> {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, 'readwrite');
    tx.objectStore(storeName).delete(key);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

async function getMeta<T>(key: string, fallback: T): Promise<T> {
  const db = await openDB();
  return new Promise((resolve) => {
    const tx = db.transaction(STORE_META, 'readonly');
    const req = tx.objectStore(STORE_META).get(key);
    req.onsuccess = () => resolve(req.result?.value !== undefined ? (req.result.value as T) : fallback);
    req.onerror = () => resolve(fallback);
  });
}

export async function initializeStorage(): Promise<{
  decks: Deck[];
  srsStates: Record<string, SRSState>;
  reviewLogs: ReviewLog[];
  preferences: StudyPreferences;
  profile: ScholarProfile;
  flaggedIds: string[];
  notes: Record<string, QuestionNote>;
  dailyChallengeDate: string | null;
  bonusXP: number;
  levelStars: Record<number, 1 | 2 | 3>;
  claimedMissions: Record<string, string[]>;
  rewardedAwardIds: string[];
}> {
  let storedDecks = await getAllFromStore<Deck>(STORE_DECKS);
  const storedIds = new Set(storedDecks.map((d) => d.id));
  for (const sysDeck of SYSTEM_DECKS) {
    if (!storedIds.has(sysDeck.id)) {
      await putInStore(STORE_DECKS, sysDeck);
    }
  }
  storedDecks = await getAllFromStore<Deck>(STORE_DECKS);

  const [
    srsList,
    reviewLogs,
    rawPrefs,
    rawProfile,
    flaggedIds,
    notesList,
    dailyChallengeDate,
    bonusXP,
    levelStars,
    claimedMissions,
    rewardedAwardIds,
  ] = await Promise.all([
    getAllFromStore<SRSState>(STORE_SRS),
    getAllFromStore<ReviewLog>(STORE_LOGS),
    getMeta<Partial<StudyPreferences>>('preferences', {}),
    getMeta<Partial<ScholarProfile>>('profile', {}),
    getMeta<string[]>('flaggedIds', []),
    getAllFromStore<QuestionNote>(STORE_NOTES),
    getMeta<string | null>('dailyChallengeDate', null),
    getMeta<number>('bonusXP', 0),
    getMeta<Record<number, 1 | 2 | 3>>('levelStars', {}),
    getMeta<Record<string, string[]>>('claimedMissions', {}),
    getMeta<string[]>('rewardedAwardIds', []),
  ]);

  const srsMap: Record<string, SRSState> = {};
  for (const s of srsList) {
    srsMap[s.cardId] = s;
  }

  const notesMap: Record<string, QuestionNote> = {};
  for (const n of notesList) {
    notesMap[n.cardId] = n;
  }

  reviewLogs.sort((a, b) => b.reviewedAt - a.reviewedAt);

  return {
    decks: storedDecks,
    srsStates: srsMap,
    reviewLogs,
    preferences: { ...DEFAULT_PREFERENCES, ...rawPrefs },
    profile: { ...DEFAULT_PROFILE, ...rawProfile },
    flaggedIds,
    notes: notesMap,
    dailyChallengeDate,
    bonusXP: typeof bonusXP === 'number' && !Number.isNaN(bonusXP) ? bonusXP : 0,
    levelStars: levelStars || {},
    claimedMissions: claimedMissions || {},
    rewardedAwardIds: Array.isArray(rewardedAwardIds) ? rewardedAwardIds : [],
  };
}

export async function saveSRSState(state: SRSState): Promise<void> {
  await putInStore(STORE_SRS, state);
}

export async function saveReviewLog(log: ReviewLog): Promise<void> {
  await putInStore(STORE_LOGS, log);
}

export async function savePreferences(prefs: StudyPreferences): Promise<void> {
  await putInStore(STORE_META, { key: 'preferences', value: prefs });
}

export async function saveScholarProfile(profile: ScholarProfile): Promise<void> {
  await putInStore(STORE_META, { key: 'profile', value: profile });
}

export async function saveFlaggedIds(ids: string[]): Promise<void> {
  await putInStore(STORE_META, { key: 'flaggedIds', value: ids });
}

export async function saveDailyChallengeDate(dateStr: string): Promise<void> {
  await putInStore(STORE_META, { key: 'dailyChallengeDate', value: dateStr });
}

export async function saveBonusXP(bonusXP: number): Promise<void> {
  await putInStore(STORE_META, { key: 'bonusXP', value: bonusXP });
}

export async function saveLevelStars(stars: Record<number, 1 | 2 | 3>): Promise<void> {
  await putInStore(STORE_META, { key: 'levelStars', value: stars });
}

export async function saveClaimedMissions(claimed: Record<string, string[]>): Promise<void> {
  await putInStore(STORE_META, { key: 'claimedMissions', value: claimed });
}

export async function saveRewardedAwardIds(ids: string[]): Promise<void> {
  await putInStore(STORE_META, { key: 'rewardedAwardIds', value: ids });
}

export async function saveQuestionNote(note: QuestionNote): Promise<void> {
  if (!note.note.trim()) {
    await deleteFromStore(STORE_NOTES, note.cardId);
    return;
  }
  await putInStore(STORE_NOTES, note);
}

export async function exportAllOfflineData(): Promise<string> {
  const [
    srsStates,
    reviewLogs,
    preferences,
    profile,
    flaggedIds,
    notes,
    dailyChallengeDate,
    bonusXP,
    levelStars,
    claimedMissions,
    rewardedAwardIds,
  ] = await Promise.all([
    getAllFromStore<SRSState>(STORE_SRS),
    getAllFromStore<ReviewLog>(STORE_LOGS),
    getMeta<StudyPreferences>('preferences', DEFAULT_PREFERENCES),
    getMeta<ScholarProfile>('profile', DEFAULT_PROFILE),
    getMeta<string[]>('flaggedIds', []),
    getAllFromStore<QuestionNote>(STORE_NOTES),
    getMeta<string | null>('dailyChallengeDate', null),
    getMeta<number>('bonusXP', 0),
    getMeta<Record<number, 1 | 2 | 3>>('levelStars', {}),
    getMeta<Record<string, string[]>>('claimedMissions', {}),
    getMeta<string[]>('rewardedAwardIds', []),
  ]);
  return JSON.stringify(
    {
      app: 'QuizUp',
      exportedAt: new Date().toISOString(),
      version: 3,
      srsStates,
      reviewLogs,
      preferences,
      profile,
      flaggedIds,
      notes,
      dailyChallengeDate,
      bonusXP,
      levelStars,
      claimedMissions,
      rewardedAwardIds,
    },
    null,
    2
  );
}

export async function importOfflineData(jsonString: string): Promise<void> {
  const parsed = JSON.parse(jsonString);
  if (!parsed || typeof parsed !== 'object') {
    throw new Error('Invalid QuizUp backup file.');
  }
  if (Array.isArray(parsed.srsStates)) {
    for (const s of parsed.srsStates as SRSState[]) {
      await putInStore(STORE_SRS, s);
    }
  }
  if (Array.isArray(parsed.reviewLogs)) {
    for (const l of parsed.reviewLogs as ReviewLog[]) {
      await putInStore(STORE_LOGS, l);
    }
  }
  if (parsed.preferences) {
    await savePreferences({ ...DEFAULT_PREFERENCES, ...parsed.preferences });
  }
  if (parsed.profile) {
    await saveScholarProfile({ ...DEFAULT_PROFILE, ...parsed.profile });
  }
  if (Array.isArray(parsed.flaggedIds)) {
    await saveFlaggedIds(parsed.flaggedIds as string[]);
  }
  if (typeof parsed.dailyChallengeDate === 'string') {
    await saveDailyChallengeDate(parsed.dailyChallengeDate);
  }
  if (typeof parsed.bonusXP === 'number') {
    await saveBonusXP(parsed.bonusXP);
  }
  if (parsed.levelStars && typeof parsed.levelStars === 'object') {
    await saveLevelStars(parsed.levelStars as Record<number, 1 | 2 | 3>);
  }
  if (parsed.claimedMissions && typeof parsed.claimedMissions === 'object') {
    await saveClaimedMissions(parsed.claimedMissions as Record<string, string[]>);
  }
  if (Array.isArray(parsed.rewardedAwardIds)) {
    await saveRewardedAwardIds(parsed.rewardedAwardIds as string[]);
  }
  if (Array.isArray(parsed.notes)) {
    for (const n of parsed.notes as QuestionNote[]) {
      await putInStore(STORE_NOTES, n);
    }
  }
}

export async function resetAllProgress(): Promise<void> {
  const db = await openDB();
  await new Promise<void>((resolve, reject) => {
    const tx = db.transaction([STORE_SRS, STORE_LOGS, STORE_NOTES], 'readwrite');
    tx.objectStore(STORE_SRS).clear();
    tx.objectStore(STORE_LOGS).clear();
    tx.objectStore(STORE_NOTES).clear();
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
  await Promise.all([
    saveFlaggedIds([]),
    putInStore(STORE_META, { key: 'dailyChallengeDate', value: null }),
    saveBonusXP(0),
    saveLevelStars({}),
    saveClaimedMissions({}),
    saveRewardedAwardIds([]),
  ]);
}

export function getMissedCardIds(reviewLogs: ReviewLog[]): string[] {
  const latestByCard = new Map<string, boolean>();
  for (const log of reviewLogs) {
    if (!latestByCard.has(log.cardId)) {
      latestByCard.set(log.cardId, log.correct);
    }
  }
  const missed: string[] = [];
  for (const [cardId, wasCorrect] of latestByCard.entries()) {
    if (!wasCorrect) missed.push(cardId);
  }
  return missed;
}

export function computeDashboardMetrics(
  srsStates: Record<string, SRSState>,
  reviewLogs: ReviewLog[],
  preferences: StudyPreferences,
  flaggedIds: string[] = []
) {
  const now = Date.now();
  const startOfToday = new Date();
  startOfToday.setHours(0, 0, 0, 0);
  const todayMs = startOfToday.getTime();

  const states = Object.values(srsStates);
  const totalCardsStudied = states.length;
  const masteredCount = states.filter((s) => s.state === 'review' && s.interval >= 7).length;
  const learningCount = states.filter(
    (s) => s.state === 'learning' || s.state === 'relearning' || (s.state === 'review' && s.interval < 7)
  ).length;
  const dueTodayCount = states.filter((s) => s.dueAt <= now).length;

  const todayLogs = reviewLogs.filter((l) => l.reviewedAt >= todayMs);
  const todayReviewedCount = todayLogs.length;
  const todayCorrectCount = todayLogs.filter((l) => l.correct).length;
  const todayBlitzCount = todayLogs.filter((l) => l.correct && l.elapsedMs <= 1500).length;
  const todayDomainsCount = new Set(
    todayLogs.map((l) => l.domainLabel).filter((d): d is string => Boolean(d))
  ).size;

  const totalLogs = reviewLogs.length;
  const correctLogs = reviewLogs.filter((l) => l.correct).length;
  const retentionRate = totalLogs > 0 ? Math.round((correctLogs / totalLogs) * 100) : 0;

  const avgMs = totalLogs > 0 ? reviewLogs.reduce((acc, l) => acc + l.elapsedMs, 0) / totalLogs : 0;
  const averageResponseSec = Number((avgMs / 1000).toFixed(1));

  let fastestCorrectMs: number | null = null;
  let bestComboEver = 0;
  let currentRun = 0;
  for (let i = reviewLogs.length - 1; i >= 0; i--) {
    const log = reviewLogs[i];
    if (log.correct) {
      currentRun++;
      if (currentRun > bestComboEver) bestComboEver = currentRun;
      if (log.elapsedMs > 0 && (fastestCorrectMs === null || log.elapsedMs < fastestCorrectMs)) {
        fastestCorrectMs = log.elapsedMs;
      }
    } else {
      currentRun = 0;
    }
  }

  const streakShields = Math.min(3, 1 + Math.floor(correctLogs / 50));

  const activeDayKeys = new Set<string>();
  for (const log of reviewLogs) {
    const d = new Date(log.reviewedAt);
    activeDayKeys.add(`${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`);
  }
  let streakDays = 0;
  const cursor = new Date();
  const todayKey = `${cursor.getFullYear()}-${cursor.getMonth()}-${cursor.getDate()}`;
  if (!activeDayKeys.has(todayKey)) {
    cursor.setDate(cursor.getDate() - 1);
  }
  while (true) {
    const key = `${cursor.getFullYear()}-${cursor.getMonth()}-${cursor.getDate()}`;
    if (activeDayKeys.has(key)) {
      streakDays++;
      cursor.setDate(cursor.getDate() - 1);
    } else {
      break;
    }
  }

  const accuracyByDifficulty: Record<DifficultyLevel, { total: number; correct: number }> = {
    1: { total: 0, correct: 0 },
    2: { total: 0, correct: 0 },
    3: { total: 0, correct: 0 },
  };
  const domainAccuracy: Record<string, DomainStat> = {};
  const speedDistribution: SpeedDistribution = { blitz: 0, steady: 0, clutch: 0 };

  for (const log of reviewLogs) {
    const diff: DifficultyLevel = log.difficulty === 1 || log.difficulty === 2 || log.difficulty === 3 ? log.difficulty : 2;
    accuracyByDifficulty[diff].total += 1;
    if (log.correct) accuracyByDifficulty[diff].correct += 1;

    if (log.domainLabel && log.domainLabel !== 'Computing') {
      if (!domainAccuracy[log.domainLabel]) {
        domainAccuracy[log.domainLabel] = { total: 0, correct: 0 };
      }
      domainAccuracy[log.domainLabel].total += 1;
      if (log.correct) domainAccuracy[log.domainLabel].correct += 1;
    }

    if (log.elapsedMs <= 1500) speedDistribution.blitz += 1;
    else if (log.elapsedMs <= 3000) speedDistribution.steady += 1;
    else speedDistribution.clutch += 1;
  }

  const missedCount = getMissedCardIds(reviewLogs).length;

  return {
    totalBankQuestions: TOTAL_BANK_QUESTIONS,
    totalCardsStudied,
    masteredCount,
    learningCount,
    dueTodayCount,
    todayReviewedCount,
    todayCorrectCount,
    todayBlitzCount,
    todayDomainsCount,
    dailyGoal: preferences.dailyGoal,
    retentionRate,
    streakDays,
    streakShields,
    averageResponseSec,
    fastestCorrectMs,
    bestComboEver,
    accuracyByDifficulty,
    domainAccuracy,
    speedDistribution,
    flaggedCount: flaggedIds.length,
    missedCount,
  };
}
