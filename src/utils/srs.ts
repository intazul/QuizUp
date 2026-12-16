import { ReviewRating, SRSState } from '../types/study';

const DAY_MS = 24 * 60 * 60 * 1000;
const MINUTE_MS = 60 * 1000;

export function createInitialSRSState(cardId: string, deckId: string): SRSState {
  return {
    cardId,
    deckId,
    state: 'new',
    easeFactor: 2.5,
    interval: 0,
    repetitions: 0,
    lapses: 0,
    dueAt: Date.now(),
    lastReviewedAt: 0,
  };
}

/**
 * SM-2 Spaced Repetition Algorithm with learning steps and ease-factor adaptation.
 */
export function calculateNextSRS(
  current: SRSState,
  rating: ReviewRating,
  now: number = Date.now()
): SRSState {
  let { easeFactor, interval, repetitions, lapses, state } = current;

  // Map 1..4 to SM-2 quality 1..5
  const qualityMap: Record<ReviewRating, number> = {
    1: 1, // Again
    2: 3, // Hard
    3: 4, // Good
    4: 5, // Easy
  };
  const q = qualityMap[rating];

  // Update ease factor using SM-2 formula
  const nextEase = Math.max(
    1.3,
    Number((easeFactor + (0.1 - (5 - q) * (0.08 + (5 - q) * 0.02))).toFixed(2))
  );

  let nextDueAt = now;

  if (rating === 1) {
    // Failed recall -> relearning step (1 minute)
    repetitions = 0;
    lapses = current.state === 'new' ? lapses : lapses + 1;
    interval = 0;
    state = current.state === 'new' ? 'learning' : 'relearning';
    nextDueAt = now + 1 * MINUTE_MS;
  } else if (state === 'new' || state === 'learning' || state === 'relearning') {
    if (rating === 2) {
      // Hard while learning -> 6 minutes
      state = 'learning';
      interval = 0;
      nextDueAt = now + 6 * MINUTE_MS;
    } else if (rating === 3) {
      // Good -> graduate to 1 day if already seen, else 10 minutes
      if (repetitions === 0 && current.state === 'new') {
        state = 'learning';
        repetitions = 1;
        interval = 0.007; // ~10m
        nextDueAt = now + 10 * MINUTE_MS;
      } else {
        state = 'review';
        repetitions = Math.max(1, repetitions + 1);
        interval = 1;
        nextDueAt = now + 1 * DAY_MS;
      }
    } else {
      // Easy -> immediate graduation to 4 days
      state = 'review';
      repetitions = Math.max(1, repetitions + 1);
      interval = 4;
      nextDueAt = now + 4 * DAY_MS;
    }
  } else {
    // Mature review card
    state = 'review';
    repetitions += 1;
    if (repetitions === 1) {
      interval = 1;
    } else if (repetitions === 2) {
      interval = rating === 2 ? 3 : rating === 4 ? 8 : 6;
    } else {
      const base = interval * nextEase;
      if (rating === 2) {
        interval = Math.max(interval + 1, Math.round(interval * 1.2));
      } else if (rating === 4) {
        interval = Math.max(interval + 2, Math.round(base * 1.3));
      } else {
        interval = Math.max(interval + 1, Math.round(base));
      }
    }
    interval = Math.min(interval, 3650); // Cap at 10 years
    nextDueAt = now + interval * DAY_MS;
  }

  return {
    cardId: current.cardId,
    deckId: current.deckId,
    state,
    easeFactor: nextEase,
    interval,
    repetitions,
    lapses,
    dueAt: nextDueAt,
    lastReviewedAt: now,
    lastRating: rating,
  };
}

export function formatIntervalMs(ms: number): string {
  const minutes = Math.round(ms / MINUTE_MS);
  if (minutes < 1) return '< 1m';
  if (minutes < 60) return `${minutes}m`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours}h`;
  const days = Math.round(hours / 24);
  if (days < 30) return `${days}d`;
  const months = Math.round(days / 30);
  if (months < 12) return `${months}mo`;
  const years = (days / 365).toFixed(1);
  return `${years}y`;
}

export function previewIntervals(
  current: SRSState,
  now: number = Date.now()
): Record<ReviewRating, string> {
  return {
    1: formatIntervalMs(calculateNextSRS(current, 1, now).dueAt - now),
    2: formatIntervalMs(calculateNextSRS(current, 2, now).dueAt - now),
    3: formatIntervalMs(calculateNextSRS(current, 3, now).dueAt - now),
    4: formatIntervalMs(calculateNextSRS(current, 4, now).dueAt - now),
  };
}
