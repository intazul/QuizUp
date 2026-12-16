export type QuestionType = 'mcq';

export type DifficultyLevel = 1 | 2 | 3;

export const DIFFICULTY_LABELS: Record<DifficultyLevel, string> = {
  1: 'Easy',
  2: 'Medium',
  3: 'Hard',
};

export type DifficultyMode = 'progressive' | 'easy' | 'medium' | 'hard';

export interface Question {
  id: string;
  index?: number;
  deckId: string;
  type: 'mcq';
  prompt: string;
  answer: string;
  explanation: string;
  options: string[];
  correctIndices: number[];
  hint?: string;
  difficulty: DifficultyLevel;
  domainLabel: string;
}

export interface Deck {
  id: string;
  title: string;
  description: string;
  createdAt: number;
  lastStudiedAt: number;
  isSystem?: boolean;
  questionCount: number;
  bankOffset?: number;
  bankSpan?: number;
}

export type CardLearningState = 'new' | 'learning' | 'review' | 'relearning';

export type ReviewRating = 1 | 2 | 3 | 4; // 1: Again, 2: Hard, 3: Good, 4: Easy

export interface SRSState {
  cardId: string;
  deckId: string;
  state: CardLearningState;
  easeFactor: number;
  interval: number;
  repetitions: number;
  lapses: number;
  dueAt: number;
  lastReviewedAt: number;
  lastRating?: ReviewRating;
}

export interface ReviewLog {
  id: string;
  cardId: string;
  deckId: string;
  questionType: QuestionType;
  difficulty?: DifficultyLevel;
  domainLabel?: string;
  rating: ReviewRating;
  correct: boolean;
  elapsedMs: number;
  reviewedAt: number;
  intervalAfter: number;
  xpEarned?: number;
}

export interface StudyPreferences {
  dailyGoal: number;
  theme: 'light' | 'dark';
  hapticsEnabled: boolean;
  soundEnabled: boolean;
  autoAdvanceQuiz: boolean;
  timedMode: boolean;
  difficultyMode: DifficultyMode;
  newCardsPerSession: number;
  quizLength: number;
  selectedTopics: string[];
}

export interface QuestionNote {
  cardId: string;
  note: string;
  updatedAt: number;
}

export type AvatarId = 'owl' | 'chemistry' | 'history' | 'nature' | 'castle' | 'trophy';

export interface ScholarProfile {
  name: string;
  motto: string;
  avatarId?: AvatarId;
}

export interface DomainStat {
  total: number;
  correct: number;
}

export interface SpeedDistribution {
  blitz: number;   // <= 1500ms
  steady: number;  // 1501ms .. 3000ms
  clutch: number;  // 3001ms .. 5000ms
}

export type AwardRarity = 'common' | 'rare' | 'epic' | 'legendary';

export interface AwardStatus {
  id: string;
  title: string;
  description: string;
  category: 'milestone' | 'speed' | 'streak' | 'mastery' | 'explorer';
  rarity: AwardRarity;
  xpReward: number;
  earned: boolean;
  current: number;
  target: number;
}

export interface DailyMissionStatus {
  id: string;
  title: string;
  description: string;
  current: number;
  target: number;
  xpReward: number;
  completed: boolean;
  claimed: boolean;
}

export interface DashboardMetrics {
  totalBankQuestions: number;
  totalCardsStudied: number;
  masteredCount: number;
  learningCount: number;
  dueTodayCount: number;
  todayReviewedCount: number;
  todayCorrectCount: number;
  todayBlitzCount: number;
  todayDomainsCount: number;
  dailyGoal: number;
  retentionRate: number;
  streakDays: number;
  streakShields: number;
  averageResponseSec: number;
  fastestCorrectMs: number | null;
  bestComboEver: number;
  accuracyByDifficulty: Record<DifficultyLevel, { total: number; correct: number }>;
  domainAccuracy: Record<string, DomainStat>;
  speedDistribution: SpeedDistribution;
  flaggedCount: number;
  missedCount: number;
}
