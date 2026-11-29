import test from 'node:test';
import assert from 'node:assert/strict';
import { TERMINOLOGY_DATA } from '../data/terminology';
import { filterTermsBySheet } from './studyLogic';
import {
  getComboMultiplier,
  getLevelFromXp,
  calculateAnswerXp,
  calculateSniperSpeedBonus,
  buildSniperRound,
  extractPlayableWordTarget,
  selectWordBuilderPool,
  createWordBuilderPuzzle,
  findMatchingUnusedTileId,
  applyWordBuilderHint,
  isWordBuilderSolved,
  buildBlitzRound,
  formatStopwatchMs,
} from './smartMemorizeLogic';
import { getDictionary, getGameRecordKey, getLocalizedSheetTopic } from './i18n';

function createRng(seedInit = 1234) {
  let seed = seedInit;
  return () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };
}

test('combo multiplier scales cleanly to 2x, 3x, and 4x', () => {
  assert.equal(getComboMultiplier(0), 1);
  assert.equal(getComboMultiplier(1), 1);
  assert.equal(getComboMultiplier(2), 2);
  assert.equal(getComboMultiplier(3), 2);
  assert.equal(getComboMultiplier(4), 3);
  assert.equal(getComboMultiplier(6), 3);
  assert.equal(getComboMultiplier(7), 4);
  assert.equal(getComboMultiplier(15), 4);
});

test('XP and level curve progresses smoothly and calculates speed bonus', () => {
  const lv1 = getLevelFromXp(0);
  assert.equal(lv1.level, 1);
  assert.equal(lv1.xpForNextLevel, 120);
  assert.equal(lv1.progressPct, 0);

  const lv2 = getLevelFromXp(120);
  assert.equal(lv2.level, 2);
  assert.equal(lv2.currentLevelXp, 0);
  assert.equal(lv2.xpForNextLevel, 160);

  const lv3 = getLevelFromXp(320); // 120 + 160 = 280 -> 40 into lv3
  assert.equal(lv3.level, 3);
  assert.equal(lv3.currentLevelXp, 40);

  const hit = calculateAnswerXp(20, 4, calculateSniperSpeedBonus(8));
  assert.equal(hit.multiplier, 3);
  assert.equal(hit.speedBonus, 12);
  assert.equal(hit.total, 72);
});

test('Audio Sniper builds 4 unique Arabic options including the correct target', () => {
  const rng = createRng(99);
  const sheet1 = filterTermsBySheet(TERMINOLOGY_DATA, 'sheet1');
  const round = buildSniperRound(sheet1, TERMINOLOGY_DATA, new Set(), rng);
  assert.ok(round);
  assert.equal(round.options.length, 4);
  const arabicSet = new Set(round.options.map((o) => o.arabic));
  assert.equal(arabicSet.size, 4);
  assert.ok(round.options.some((o) => o.id === round.correctId));
});

test('Word Builder extracts clean playable targets, scrambles tiles, supports typing and hints', () => {
  assert.equal(extractPlayableWordTarget('(the) Father'), 'Father');
  assert.equal(extractPlayableWordTarget('Save/Savior'), 'Save');
  assert.equal(extractPlayableWordTarget('Hypostatic Union'), 'Hypostatic Union');

  const sheet3 = filterTermsBySheet(TERMINOLOGY_DATA, 'sheet3');
  const builderPool = selectWordBuilderPool(sheet3);
  assert.ok(builderPool.length > 0);

  const theotokos = TERMINOLOGY_DATA.find((t) => t.id === 's3-11')!;
  const puzzle = createWordBuilderPuzzle(theotokos, createRng(7));
  assert.equal(puzzle.targetText, 'Theotokos');
  assert.equal(puzzle.tiles.length, 9);

  // Typing 't' finds an available 'T' tile
  const firstTileId = findMatchingUnusedTileId(puzzle.tiles, [], 't');
  assert.ok(firstTileId);

  // Applying Hint repeatedly solves the entire word deterministically
  let picked: string[] = [];
  for (let i = 0; i < puzzle.letterTargets.length; i++) {
    picked = applyWordBuilderHint(puzzle, picked);
  }
  assert.equal(isWordBuilderSolved(puzzle, picked), true);

  // Applying Hint after a wrong letter trims the wrong pick and inserts the right letter
  const wrongFirst = puzzle.tiles.find((t) => t.char !== 'T')!;
  const fixed = applyWordBuilderHint(puzzle, [wrongFirst.id]);
  assert.equal(fixed.length, 1);
  assert.equal(puzzle.tiles.find((t) => t.id === fixed[0])?.char, 'T');
});

test('Speed Match Blitz builds 6 unique pairs prioritizing unmastered terms and formats stopwatch', () => {
  const rng = createRng(55);
  const sheet2 = filterTermsBySheet(TERMINOLOGY_DATA, 'sheet2');
  const mastered = new Set<string>(sheet2.slice(0, 10).map((t) => t.id));
  const round = buildBlitzRound(sheet2, mastered, 6, rng);

  assert.equal(round.pairs.length, 6);
  assert.equal(round.englishColumn.length, 6);
  assert.equal(round.arabicColumn.length, 6);
  assert.ok(round.pairs.every((p) => !mastered.has(p.id)));

  assert.equal(formatStopwatchMs(0), '00:00.0');
  assert.equal(formatStopwatchMs(18450), '00:18.4');
  assert.equal(formatStopwatchMs(75920), '01:15.9');
});

test('bilingual UI dictionary provides complete EN and AR translations including Ready Screen', () => {
  const en = getDictionary('en');
  const ar = getDictionary('ar');
  assert.equal(en.nav.smartMemorize, 'Smart Memorize');
  assert.equal(ar.nav.smartMemorize, 'الحفظ الذكي');
  assert.equal(ar.nav.flashcards, 'بطاقات المذاكرة');
  assert.equal(en.smartMemorize.startGame, 'Start Game');
  assert.equal(ar.smartMemorize.startGame, 'ابدأ اللعبة');
  assert.ok(en.smartMemorize.sniperRule.length > 20);
  assert.ok(ar.smartMemorize.blitzRule.length > 20);
  assert.equal(getGameRecordKey('blitz', 'sheet1'), 'st250-blitz-best-sheet1');
  assert.equal(getGameRecordKey('sniper', 'all'), 'st250-sniper-best-all');
  assert.ok(getLocalizedSheetTopic(12, 'Cyrillian Christology & Sacraments', 'ar').includes('كيرلس'));
});
