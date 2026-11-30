import {
  SHEET_LIST,
  type SheetFilter,
  type SheetInfo,
  type SheetNumber,
  type TermEntry,
} from '../data/terminology';

export type { SheetFilter } from '../data/terminology';
export type MasteryFilter = 'all' | 'unmastered' | 'mastered';
export type QuizDirection = 'en-to-ar' | 'ar-to-en';

export interface QuizQuestion {
  term: TermEntry;
  options: TermEntry[];
  correctId: string;
}

export type QuizResultTier = 'perfect' | 'passed' | 'retry';

/**
 * Classifies a completed quiz score into one of three celebration tiers:
 * - 'perfect': 100% score (every question answered correctly)
 * - 'passed': strictly above 50% (score / total > 0.5)
 * - 'retry': 50% or below (score / total <= 0.5)
 */
export function getQuizResultTier(score: number, total: number): QuizResultTier {
  if (total <= 0 || score <= 0) return 'retry';
  if (score >= total) return 'perfect';
  if (score * 2 > total) return 'passed';
  return 'retry';
}

/**
 * Normalizes Arabic and Latin text so instant search tolerates hamza variants,
 * taa marbuta, alif maqsura, and diacritics (tashkeel).
 */
export function normalizeSearchText(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[\u064B-\u065F\u0670\u0640]/g, '')
    .replace(/[أإآ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/\s+/g, ' ');
}

export function parseSheetNumber(sheetFilter: SheetFilter): SheetNumber | null {
  if (sheetFilter === 'all') return null;
  const parsed = Number(sheetFilter.replace('sheet', ''));
  return Number.isFinite(parsed) ? (parsed as SheetNumber) : null;
}

export function filterTermsBySheet(
  terms: readonly TermEntry[],
  sheetFilter: SheetFilter
): TermEntry[] {
  const sheetNum = parseSheetNumber(sheetFilter);
  if (sheetNum === null) {
    return [...terms];
  }
  return terms.filter((term) => term.sheet === sheetNum);
}

export function filterTerms(
  terms: readonly TermEntry[],
  options: {
    sheetFilter: SheetFilter;
    searchQuery?: string;
    masteryFilter?: MasteryFilter;
    masteredIds?: ReadonlySet<string>;
  }
): TermEntry[] {
  const { sheetFilter, searchQuery = '', masteryFilter = 'all', masteredIds } = options;
  const bySheet = filterTermsBySheet(terms, sheetFilter);

  const normalizedQuery = normalizeSearchText(searchQuery);

  return bySheet.filter((term) => {
    if (masteryFilter === 'mastered' && masteredIds && !masteredIds.has(term.id)) {
      return false;
    }
    if (masteryFilter === 'unmastered' && masteredIds && masteredIds.has(term.id)) {
      return false;
    }

    if (!normalizedQuery) {
      return true;
    }

    const searchableHaystack = normalizeSearchText(
      `${term.english} ${term.arabic} ${term.phonetic} ${term.arabicPhonetic}`
    );
    return searchableHaystack.includes(normalizedQuery);
  });
}

export function computeMasteryStats(
  terms: readonly TermEntry[],
  masteredIds: ReadonlySet<string>
): { mastered: number; total: number; percentage: number } {
  const total = terms.length;
  if (total === 0) {
    return { mastered: 0, total: 0, percentage: 0 };
  }
  let mastered = 0;
  for (const term of terms) {
    if (masteredIds.has(term.id)) {
      mastered += 1;
    }
  }
  return {
    mastered,
    total,
    percentage: Math.round((mastered / total) * 100),
  };
}

/**
 * Deterministic Fisher-Yates shuffle supporting an optional RNG function for tests.
 */
export function shuffleArray<T>(
  items: readonly T[],
  rng: () => number = Math.random
): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/**
 * Generates multiple-choice quiz questions using the active term pool,
 * ensuring 4 distinct options per question and pulling distractors from
 * the full pool if the filtered subset has fewer than 4 items.
 */
export function buildQuizQuestions(
  pool: readonly TermEntry[],
  fallbackPool: readonly TermEntry[],
  count: number,
  rng: () => number = Math.random
): QuizQuestion[] {
  if (pool.length === 0) {
    return [];
  }

  const effectiveCount = Math.min(Math.max(1, count), pool.length);
  const selectedTerms = shuffleArray(pool, rng).slice(0, effectiveCount);
  const distractorSource = pool.length >= 4 ? pool : fallbackPool;

  return selectedTerms.map((term) => {
    const candidates = distractorSource.filter(
      (candidate) => candidate.id !== term.id && candidate.arabic !== term.arabic
    );
    const distractors = shuffleArray(candidates, rng).slice(0, 3);
    const options = shuffleArray([term, ...distractors], rng);
    return {
      term,
      options,
      correctId: term.id,
    };
  });
}

export function formatCardIndex(index: number, total: number): string {
  if (total === 0) {
    return '0 / 0';
  }
  const safeIndex = Math.min(Math.max(0, index), total - 1) + 1;
  return `${safeIndex} / ${total}`;
}

/**
 * Classifies a horizontal touch swipe on a flashcard as 'next', 'prev', or null.
 * Only triggers when |dx| strictly exceeds 50px AND |dx| > |dy| * 2 so vertical
 * mobile scrolling is never intercepted. Respects LTR/RTL reading order.
 */
export function classifyHorizontalSwipe(
  dx: number,
  dy: number,
  isRtl = false,
  thresholdPx = 50,
  verticalRatio = 2
): 'next' | 'prev' | null {
  const absX = Math.abs(dx);
  const absY = Math.abs(dy);
  if (absX <= thresholdPx) return null;
  if (absX <= absY * verticalRatio) return null;
  const swipedLeft = dx < 0;
  if (isRtl) {
    return swipedLeft ? 'prev' : 'next';
  }
  return swipedLeft ? 'next' : 'prev';
}

export type SlideAxis = 'left' | 'right';

/**
 * Resolves outgoing exit direction and incoming entry side for card slide
 * navigation, respecting LTR and RTL reading directions.
 */
export function resolveCardSlideAxes(
  direction: 'next' | 'prev',
  isRtl = false
): { exitTo: SlideAxis; enterFrom: SlideAxis } {
  const moveLeft = isRtl ? direction === 'prev' : direction === 'next';
  return moveLeft
    ? { exitTo: 'left', enterFrom: 'right' }
    : { exitTo: 'right', enterFrom: 'left' };
}

/**
 * Maps live horizontal touch drag distance into a subtle, clamped card tilt
 * angle (in degrees) for tactile swipe feedback.
 */
export function computeSwipeDragTilt(dragOffsetX: number, maxDeg = 2.8): number {
  if (!Number.isFinite(dragOffsetX) || dragOffsetX === 0) return 0;
  const raw = dragOffsetX * 0.085;
  return Math.max(-maxDeg, Math.min(maxDeg, Number(raw.toFixed(2))));
}

export interface SheetMasteryBreakdown {
  id: SheetFilter;
  sheetNumber: SheetNumber;
  topic: string;
  customLabel?: string;
  isCustom?: boolean;
  mastered: number;
  total: number;
  percentage: number;
}

/**
 * Computes individual mastery counts and percentages for every sheet
 * (built-in ST250 sheets + any custom imported sheets) for the mastery ring popover.
 */
export function computePerSheetMastery(
  allTerms: readonly TermEntry[],
  masteredIds: ReadonlySet<string>,
  sheetList: readonly SheetInfo[] = SHEET_LIST
): SheetMasteryBreakdown[] {
  return sheetList
    .filter(
      (sheet): sheet is SheetInfo & { sheetNumber: SheetNumber } =>
        sheet.sheetNumber !== null
    )
    .map((sheet) => {
      const sheetTerms = allTerms.filter(
        (term) => term.sheet === sheet.sheetNumber
      );
      const stats = computeMasteryStats(sheetTerms, masteredIds);
      return {
        id: sheet.id,
        sheetNumber: sheet.sheetNumber,
        topic: sheet.topic,
        customLabel: sheet.customLabel,
        isCustom: sheet.isCustom,
        mastered: stats.mastered,
        total: stats.total,
        percentage: stats.percentage,
      };
    });
}

/**
 * Computes SVG stroke-dasharray / stroke-dashoffset geometry for a circular progress ring.
 */
export function computeRingStrokeMetrics(
  percentage: number,
  radius: number
): { circumference: number; strokeDashoffset: number; clampedPct: number } {
  const safeRadius = Math.max(1, radius);
  const clampedPct = Number.isFinite(percentage)
    ? Math.max(0, Math.min(100, Math.round(percentage)))
    : 0;
  const circumference = Number((2 * Math.PI * safeRadius).toFixed(2));
  const strokeDashoffset = Number(
    (circumference * (1 - clampedPct / 100)).toFixed(2)
  );
  return { circumference, strokeDashoffset, clampedPct };
}

export const TERM_INDEX_BATCH_SIZE = 40;

/**
 * Slices a term array into a lightweight progressive batch so mobile browsers
 * render only a bounded number of DOM nodes at once.
 */
export function sliceTermBatch<T>(
  items: readonly T[],
  visibleCount: number,
  batchSize = TERM_INDEX_BATCH_SIZE
): {
  batch: T[];
  shownCount: number;
  remainingCount: number;
  nextBatchSize: number;
  hasMore: boolean;
} {
  const safeLimit = Math.max(1, Math.floor(visibleCount));
  const batch = items.slice(0, safeLimit);
  const remainingCount = Math.max(0, items.length - batch.length);
  return {
    batch,
    shownCount: batch.length,
    remainingCount,
    nextBatchSize: Math.min(batchSize, remainingCount),
    hasMore: remainingCount > 0,
  };
}
