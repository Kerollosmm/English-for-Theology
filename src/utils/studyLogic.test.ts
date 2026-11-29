import test from 'node:test';
import assert from 'node:assert/strict';
import { TERMINOLOGY_DATA, SHEET_LIST, SHEET_NUMBERS } from '../data/terminology';
import {
  normalizeSearchText,
  filterTermsBySheet,
  filterTerms,
  computeMasteryStats,
  buildQuizQuestions,
  formatCardIndex,
  getQuizResultTier,
  classifyHorizontalSwipe,
} from './studyLogic';
import { getDictionary } from './i18n';
import {
  pickBestMaleVoiceFromList,
  isConfirmedMaleVoice,
  type VoiceLike,
} from './speechEngine';

test('dataset contains all 10 uploaded ST250 sheets with exact counts (282 total)', () => {
  const expectedCounts: Record<number, number> = {
    1: 18,
    2: 29,
    3: 32,
    4: 31,
    7: 30,
    8: 23,
    9: 31,
    10: 35,
    11: 20,
    12: 33,
  };

  assert.deepEqual([...SHEET_NUMBERS], [1, 2, 3, 4, 7, 8, 9, 10, 11, 12]);
  assert.equal(SHEET_LIST.length, 11); // All + 10 sheets
  assert.equal(TERMINOLOGY_DATA.length, 282);

  for (const [sheetNumStr, expected] of Object.entries(expectedCounts)) {
    const num = Number(sheetNumStr);
    const actual = TERMINOLOGY_DATA.filter((t) => t.sheet === num).length;
    assert.equal(actual, expected, `Sheet ${num} count mismatch`);
  }
});

test('every term has unique id and non-empty English, Arabic, IPA, phonetic, and spokenText', () => {
  const ids = new Set<string>();
  for (const term of TERMINOLOGY_DATA) {
    assert.ok(!ids.has(term.id), `Duplicate id: ${term.id}`);
    ids.add(term.id);
    assert.ok(term.english.trim().length > 0, `Empty english on ${term.id}`);
    assert.ok(term.arabic.trim().length > 0, `Empty arabic on ${term.id}`);
    assert.ok(term.ipa.trim().length > 0, `Empty ipa on ${term.id}`);
    assert.ok(term.phonetic.trim().length > 0, `Empty phonetic on ${term.id}`);
    assert.ok(term.arabicPhonetic.trim().length > 0, `Empty arabicPhonetic on ${term.id}`);
    assert.ok(term.spokenText.trim().length > 0, `Empty spokenText on ${term.id}`);
  }
});

test('exact PDF terms spot check across all 10 sheets', () => {
  assert.equal(TERMINOLOGY_DATA.find((t) => t.id === 's1-10')?.arabic, 'صلب/صُلب');
  assert.equal(TERMINOLOGY_DATA.find((t) => t.id === 's2-29')?.arabic, 'قيامة/قام/قم/قائم');
  assert.equal(TERMINOLOGY_DATA.find((t) => t.id === 's3-11')?.english, 'Theotokos');
  assert.equal(TERMINOLOGY_DATA.find((t) => t.id === 's3-32')?.english, 'Eucharist');
  assert.equal(TERMINOLOGY_DATA.find((t) => t.id === 's4-11')?.english, 'Co-essential/Consubstantial');
  assert.equal(TERMINOLOGY_DATA.find((t) => t.id === 's7-19')?.english, 'Anamnesis');
  assert.equal(TERMINOLOGY_DATA.find((t) => t.id === 's8-17')?.english, 'Miaphysitism');
  assert.equal(TERMINOLOGY_DATA.find((t) => t.id === 's9-21')?.arabic, 'الاحتواء المتبادل بين الاقانيم');
  assert.equal(TERMINOLOGY_DATA.find((t) => t.id === 's10-26')?.english, 'Patrologia Graeca');
  assert.equal(TERMINOLOGY_DATA.find((t) => t.id === 's11-08')?.english, 'Recapitulation or Anakephalaiosis');
  assert.equal(TERMINOLOGY_DATA.find((t) => t.id === 's12-19')?.english, 'Hypostatic Union');
  assert.equal(TERMINOLOGY_DATA.find((t) => t.id === 's12-33')?.english, 'Pseudepigrapha');
});

test('Arabic and English search normalization works across new sheets', () => {
  assert.equal(normalizeSearchText('الآب'), normalizeSearchText('الاب'));
  assert.equal(normalizeSearchText('إثم'), normalizeSearchText('اثم'));

  const theotokos = filterTerms(TERMINOLOGY_DATA, {
    sheetFilter: 'sheet3',
    searchQuery: 'والدة الاله',
  });
  assert.equal(theotokos.length, 1);
  assert.equal(theotokos[0].id, 's3-11');

  const cyrilMatches = filterTerms(TERMINOLOGY_DATA, {
    sheetFilter: 'sheet12',
    searchQuery: 'كيرلس',
  });
  assert.ok(cyrilMatches.length >= 3);
});

test('sheet and mastery filtering compute accurate subsets and stats', () => {
  const mastered = new Set<string>(['s1-01', 's1-02', 's12-01']);

  const sheet12All = filterTermsBySheet(TERMINOLOGY_DATA, 'sheet12');
  assert.equal(sheet12All.length, 33);

  const stats12 = computeMasteryStats(sheet12All, mastered);
  assert.equal(stats12.mastered, 1);
  assert.equal(stats12.total, 33);
  assert.equal(stats12.percentage, 3);
});

test('quiz builder creates requested question count with 4 unique options including correct term', () => {
  let seed = 42;
  const deterministicRng = () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };

  const sheet11 = filterTermsBySheet(TERMINOLOGY_DATA, 'sheet11');
  const questions = buildQuizQuestions(sheet11, TERMINOLOGY_DATA, 10, deterministicRng);

  assert.equal(questions.length, 10);
  for (const q of questions) {
    assert.equal(q.options.length, 4);
    const optionIds = new Set(q.options.map((o) => o.id));
    assert.equal(optionIds.size, 4);
    assert.ok(optionIds.has(q.correctId));
  }
});

test('male voice selector strictly prefers male voices over female voices even across US/UK fallback', () => {
  const chromeVoices: VoiceLike[] = [
    { name: 'Google US English', lang: 'en-US', voiceURI: 'google-us' },
    { name: 'Google UK English Female', lang: 'en-GB', voiceURI: 'google-uk-f' },
    { name: 'Google UK English Male', lang: 'en-GB', voiceURI: 'google-uk-m' },
  ];

  // Even when en-US is selected, Chrome's Google US English is female, so it picks Google UK English Male!
  const chosenChrome = pickBestMaleVoiceFromList(chromeVoices, 'en-US');
  assert.equal(chosenChrome?.name, 'Google UK English Male');
  assert.equal(isConfirmedMaleVoice(chosenChrome), true);

  const windowsVoices: VoiceLike[] = [
    { name: 'Microsoft Zira - English (United States)', lang: 'en-US', voiceURI: 'zira' },
    { name: 'Microsoft David - English (United States)', lang: 'en-US', voiceURI: 'david' },
    { name: 'Microsoft Guy Online (Natural) - English (United States)', lang: 'en-US', voiceURI: 'guy' },
    { name: 'Microsoft Ryan Online (Natural) - English (United Kingdom)', lang: 'en-GB', voiceURI: 'ryan' },
  ];

  const chosenWinUS = pickBestMaleVoiceFromList(windowsVoices, 'en-US');
  assert.equal(chosenWinUS?.voiceURI, 'guy');

  const chosenWinUK = pickBestMaleVoiceFromList(windowsVoices, 'en-GB');
  assert.equal(chosenWinUK?.voiceURI, 'ryan');
});

test('formatCardIndex clamps and formats cleanly', () => {
  assert.equal(formatCardIndex(0, 282), '1 / 282');
  assert.equal(formatCardIndex(281, 282), '282 / 282');
  assert.equal(formatCardIndex(0, 0), '0 / 0');
});

test('getQuizResultTier accurately classifies perfect (100%), passed (>50%), and retry (<=50%)', () => {
  assert.equal(getQuizResultTier(10, 10), 'perfect');
  assert.equal(getQuizResultTier(1, 1), 'perfect');
  assert.equal(getQuizResultTier(9, 10), 'passed');
  assert.equal(getQuizResultTier(6, 10), 'passed');
  assert.equal(getQuizResultTier(2, 3), 'passed');
  assert.equal(getQuizResultTier(5, 10), 'retry');
  assert.equal(getQuizResultTier(1, 2), 'retry');
  assert.equal(getQuizResultTier(4, 10), 'retry');
  assert.equal(getQuizResultTier(0, 10), 'retry');
  assert.equal(getQuizResultTier(0, 0), 'retry');
});

test('EN and AR dictionaries include exact tiered quiz celebration strings', () => {
  const en = getDictionary('en');
  const ar = getDictionary('ar');
  assert.equal(en.quiz.perfectBadge, '100% Perfect Score! 🏆');
  assert.equal(en.quiz.perfectMessage, 'Legendary! Perfect 100% Score!');
  assert.equal(en.quiz.passedMessage, 'Great Job! You Passed!');
  assert.equal(en.quiz.retryMessage, 'Keep Going! Review & Try Again');
  assert.equal(ar.quiz.perfectMessage, 'أسطورة! قفّلت الاختبار بالكامل!');
  assert.equal(ar.quiz.passedMessage, 'عاش جداً! نتيجة ممتازة!');
  assert.equal(ar.quiz.retryMessage, 'قربت جداً! راجع الكلمات وجرب تاني');
});

test('classifyHorizontalSwipe distinguishes LTR/RTL swipes and ignores vertical scroll or short taps', () => {
  // LTR: swipe left (negative dx) -> next, swipe right (positive dx) -> prev
  assert.equal(classifyHorizontalSwipe(-80, 10, false), 'next');
  assert.equal(classifyHorizontalSwipe(80, -12, false), 'prev');

  // RTL: swipe right (positive dx) -> next, swipe left (negative dx) -> prev
  assert.equal(classifyHorizontalSwipe(80, 10, true), 'next');
  assert.equal(classifyHorizontalSwipe(-80, -10, true), 'prev');

  // Below threshold or vertical scroll -> null
  assert.equal(classifyHorizontalSwipe(30, 5, false), null);
  assert.equal(classifyHorizontalSwipe(-47, 0, false), null);
  assert.equal(classifyHorizontalSwipe(-70, 95, false), null);
  assert.equal(classifyHorizontalSwipe(60, 60, false), null);
});

test('EN and AR dictionaries include mobile swipe hint and PWA install/offline labels', () => {
  const en = getDictionary('en');
  const ar = getDictionary('ar');
  assert.ok(en.flashcards.mobileSwipeHint.trim().length > 0);
  assert.ok(ar.flashcards.mobileSwipeHint.trim().length > 0);
  assert.ok(en.pwa.installApp.trim().length > 0);
  assert.ok(ar.pwa.installApp.trim().length > 0);
  assert.ok(en.pwa.offlineBadge.trim().length > 0);
  assert.ok(ar.pwa.offlineBadge.trim().length > 0);
});

