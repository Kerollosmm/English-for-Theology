import type { TermEntry } from '../data/terminologyTypes';
import { shuffleArray } from './studyLogic';

export const MAX_HEARTS = 3;
export const SNIPER_DURATION_SEC = 10;

export interface LevelProgress {
  level: number;
  totalXp: number;
  currentLevelXp: number;
  xpForNextLevel: number;
  progressPct: number;
}

export interface SniperRound {
  term: TermEntry;
  options: TermEntry[];
  correctId: string;
}

export interface LetterTile {
  id: string;
  char: string;
}

export interface WordBuilderPuzzle {
  term: TermEntry;
  /** Playable canonical string (e.g. "Jesus Christ" or "Hypostatic Union") */
  targetText: string;
  /** Non-space alphanumeric characters to build in sequence */
  letterTargets: string[];
  /** Slots mapped to original targetText; null = fixed separator (space, hyphen, apostrophe) */
  slots: Array<{ kind: 'letter'; letterIndex: number; expected: string } | { kind: 'sep'; char: string }>;
  tiles: LetterTile[];
}

export interface BlitzRound {
  pairs: TermEntry[];
  englishColumn: TermEntry[];
  arabicColumn: TermEntry[];
}

/**
 * Consecutive correct answers unlock 2x, 3x, and 4x combo multipliers.
 */
export function getComboMultiplier(streak: number): 1 | 2 | 3 | 4 {
  if (streak >= 7) return 4;
  if (streak >= 4) return 3;
  if (streak >= 2) return 2;
  return 1;
}

/**
 * Computes player Level & progress bar from total accumulated XP.
 * Level 1 requires 120 XP, Level 2 requires 160 XP, Level 3 requires 200 XP (+40 XP per level).
 */
export function getLevelFromXp(totalXp: number): LevelProgress {
  const safeXp = Math.max(0, Math.floor(totalXp));
  let level = 1;
  let remaining = safeXp;
  let threshold = 120;

  while (remaining >= threshold) {
    remaining -= threshold;
    level += 1;
    threshold = 120 + (level - 1) * 40;
  }

  return {
    level,
    totalXp: safeXp,
    currentLevelXp: remaining,
    xpForNextLevel: threshold,
    progressPct: Math.min(100, Math.round((remaining / threshold) * 100)),
  };
}

/**
 * Calculates total XP earned for a correct hit given base XP, streak after hit, and optional speed bonus.
 */
export function calculateAnswerXp(
  baseXp: number,
  nextStreak: number,
  speedBonusXp = 0
): { total: number; multiplier: 1 | 2 | 3 | 4; speedBonus: number } {
  const multiplier = getComboMultiplier(nextStreak);
  const clampedBonus = Math.max(0, Math.round(speedBonusXp));
  return {
    total: baseXp * multiplier + clampedBonus,
    multiplier,
    speedBonus: clampedBonus,
  };
}

/**
 * Computes Audio Sniper speed bonus XP from remaining countdown time (0..10s).
 */
export function calculateSniperSpeedBonus(remainingSec: number): number {
  if (remainingSec <= 0) return 0;
  return Math.min(15, Math.max(0, Math.round((remainingSec / SNIPER_DURATION_SEC) * 15)));
}

/**
 * Builds a single Audio Sniper target with 4 unique Arabic options.
 */
export function buildSniperRound(
  pool: readonly TermEntry[],
  allTerms: readonly TermEntry[],
  excludeIds: ReadonlySet<string> = new Set(),
  rng: () => number = Math.random
): SniperRound | null {
  if (pool.length === 0) return null;

  const fresh = pool.filter((t) => !excludeIds.has(t.id));
  const candidates = fresh.length > 0 ? fresh : pool;
  const target = candidates[Math.floor(rng() * candidates.length)];

  const distractorSource = (pool.length >= 4 ? pool : allTerms).filter(
    (t) => t.id !== target.id && t.arabic !== target.arabic
  );

  const distractors: TermEntry[] = [];
  for (const item of shuffleArray(distractorSource, rng)) {
    if (distractors.length >= 3) break;
    if (!distractors.some((d) => d.arabic === item.arabic)) {
      distractors.push(item);
    }
  }

  const options = shuffleArray([target, ...distractors], rng);
  return {
    term: target,
    options,
    correctId: target.id,
  };
}

/**
 * Extracts a clean, playable English target string for Word Builder tiles.
 * - Strips optional parenthetical prefixes/notes like "(the) " or "(Our) "
 * - For slash-separated variants like "Save/Savior", picks the primary first term
 * - Collapses extra whitespace
 */
export function extractPlayableWordTarget(english: string): string {
  let cleaned = english
    .replace(/\([^)]*\)/g, ' ')
    .split('/')[0]
    .split('–')[0]
    .replace(/\s+/g, ' ')
    .trim();

  // Strip trailing punctuation like colons/commas
  cleaned = cleaned.replace(/[,:;.!?]+$/g, '').trim();

  if (cleaned.length < 2) {
    cleaned = english.replace(/[()]/g, '').trim();
  }
  return cleaned;
}

/**
 * Filters a pool to terms that work well as clickable letter tiles (<= 22 letters),
 * gracefully falling back to the shortest terms in the pool if needed.
 */
export function selectWordBuilderPool(pool: readonly TermEntry[]): TermEntry[] {
  const concise = pool.filter((term) => {
    const playable = extractPlayableWordTarget(term.english);
    const letterCount = playable.replace(/[^a-zA-Z]/g, '').length;
    return letterCount >= 3 && letterCount <= 22;
  });

  if (concise.length > 0) return concise;

  return [...pool].sort(
    (a, b) =>
      extractPlayableWordTarget(a.english).length -
      extractPlayableWordTarget(b.english).length
  );
}

/**
 * Builds a Word Builder puzzle with fixed separator slots and scrambled letter tiles.
 */
export function createWordBuilderPuzzle(
  term: TermEntry,
  rng: () => number = Math.random
): WordBuilderPuzzle {
  const targetText = extractPlayableWordTarget(term.english);
  const letterTargets: string[] = [];
  const slots: WordBuilderPuzzle['slots'] = [];

  for (const ch of targetText) {
    if (/[a-zA-Z]/.test(ch)) {
      const upper = ch.toUpperCase();
      slots.push({ kind: 'letter', letterIndex: letterTargets.length, expected: upper });
      letterTargets.push(upper);
    } else {
      slots.push({ kind: 'sep', char: ch });
    }
  }

  const rawTiles: LetterTile[] = letterTargets.map((char, idx) => ({
    id: `tile-${idx}`,
    char,
  }));

  let tiles = shuffleArray(rawTiles, rng);
  // Ensure at least one shuffle differs from the exact unscrambled order when >2 distinct letters
  const uniqueChars = new Set(letterTargets);
  if (
    uniqueChars.size > 1 &&
    tiles.every((t, idx) => t.char === letterTargets[idx])
  ) {
    tiles = [...tiles.slice(1), tiles[0]];
  }

  return {
    term,
    targetText,
    letterTargets,
    slots,
    tiles,
  };
}

/**
 * Finds the first unused tile matching a typed character (case-insensitive).
 */
export function findMatchingUnusedTileId(
  tiles: readonly LetterTile[],
  usedTileIds: readonly string[],
  typedChar: string
): string | null {
  const upper = typedChar.toUpperCase();
  if (!/^[A-Z]$/.test(upper)) return null;
  const usedSet = new Set(usedTileIds);
  const match = tiles.find((t) => t.char === upper && !usedSet.has(t.id));
  return match ? match.id : null;
}

/**
 * Finds the unused tile ID that correctly fills the next letter slot (for Hint power-up).
 * If previous user picks already contain a wrong letter at an earlier slot, trims back to
 * the first mismatch first so Hint always guarantees forward progress.
 */
export function applyWordBuilderHint(
  puzzle: WordBuilderPuzzle,
  pickedTileIds: readonly string[]
): string[] {
  const tileMap = new Map(puzzle.tiles.map((t) => [t.id, t]));

  // Keep only the correct leading prefix
  const validPrefix: string[] = [];
  for (let i = 0; i < pickedTileIds.length; i++) {
    const tile = tileMap.get(pickedTileIds[i]);
    if (tile && tile.char === puzzle.letterTargets[i]) {
      validPrefix.push(pickedTileIds[i]);
    } else {
      break;
    }
  }

  if (validPrefix.length >= puzzle.letterTargets.length) {
    return validPrefix;
  }

  const nextExpected = puzzle.letterTargets[validPrefix.length];
  const usedSet = new Set(validPrefix);
  const hintTile = puzzle.tiles.find(
    (t) => t.char === nextExpected && !usedSet.has(t.id)
  );

  return hintTile ? [...validPrefix, hintTile.id] : validPrefix;
}

/**
 * Checks if the player's picked tiles spell the target word exactly.
 */
export function isWordBuilderSolved(
  puzzle: WordBuilderPuzzle,
  pickedTileIds: readonly string[]
): boolean {
  if (pickedTileIds.length !== puzzle.letterTargets.length) return false;
  const tileMap = new Map(puzzle.tiles.map((t) => [t.id, t]));
  return pickedTileIds.every((id, idx) => tileMap.get(id)?.char === puzzle.letterTargets[idx]);
}

/**
 * Builds a Speed Match Blitz round with up to 6 pairs from the active sheet.
 * Prioritizes unmastered terms first, then fills any remainder from mastered terms.
 */
export function buildBlitzRound(
  pool: readonly TermEntry[],
  masteredIds: ReadonlySet<string>,
  pairCount = 6,
  rng: () => number = Math.random
): BlitzRound {
  const unmastered = shuffleArray(
    pool.filter((t) => !masteredIds.has(t.id)),
    rng
  );
  const mastered = shuffleArray(
    pool.filter((t) => masteredIds.has(t.id)),
    rng
  );

  const chosen: TermEntry[] = [];
  const seenArabic = new Set<string>();

  for (const term of [...unmastered, ...mastered]) {
    if (chosen.length >= pairCount) break;
    if (seenArabic.has(term.arabic)) continue;
    seenArabic.add(term.arabic);
    chosen.push(term);
  }

  return {
    pairs: chosen,
    englishColumn: shuffleArray(chosen, rng),
    arabicColumn: shuffleArray(chosen, rng),
  };
}

/**
 * Formats milliseconds into crisp stopwatch readout "MM:SS.d" (e.g. "00:18.4").
 */
export function formatStopwatchMs(ms: number): string {
  const safe = Math.max(0, Math.floor(ms));
  const tenths = Math.floor((safe % 1000) / 100);
  const totalSec = Math.floor(safe / 1000);
  const seconds = totalSec % 60;
  const minutes = Math.floor(totalSec / 60);
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}.${tenths}`;
}
