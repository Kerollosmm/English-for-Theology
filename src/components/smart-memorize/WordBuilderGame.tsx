import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Delete,
  Lightbulb,
  RotateCcw,
  SkipForward,
  Turtle,
  Volume2,
  XCircle,
} from 'lucide-react';
import type { TermEntry } from '../../data/terminologyTypes';
import {
  applyWordBuilderHint,
  createWordBuilderPuzzle,
  findMatchingUnusedTileId,
  isWordBuilderSolved,
  selectWordBuilderPool,
  type WordBuilderPuzzle,
} from '../../utils/smartMemorizeLogic';
import { speechEngine, type VoiceAccent } from '../../utils/speechEngine';
import { soundEffects } from '../../utils/soundEffects';
import type { UiDictionary, UiLanguage } from '../../utils/i18n';

interface WordBuilderGameProps {
  pool: readonly TermEntry[];
  accent: VoiceAccent;
  voiceURI: string | null;
  repeatTwice: boolean;
  lang: UiLanguage;
  dict: UiDictionary;
  disabled: boolean;
  onCorrectHit: (term: TermEntry, baseXp: number, speedBonusXp: number) => number;
  onWrongHit: () => void;
}

export function WordBuilderGame({
  pool,
  accent,
  voiceURI,
  repeatTwice,
  lang,
  dict,
  disabled,
  onCorrectHit,
  onWrongHit,
}: WordBuilderGameProps) {
  const t = dict.smartMemorize;
  const playablePool = useMemo(() => selectWordBuilderPool(pool), [pool]);
  const seenIdsRef = useRef<Set<string>>(new Set());

  const pickNextPuzzle = useCallback(
    (resetSeen = false): WordBuilderPuzzle | null => {
      if (playablePool.length === 0) return null;
      if (resetSeen) seenIdsRef.current = new Set();
      const fresh = playablePool.filter((item) => !seenIdsRef.current.has(item.id));
      const candidates = fresh.length > 0 ? fresh : playablePool;
      const chosen = candidates[Math.floor(Math.random() * candidates.length)];
      seenIdsRef.current.add(chosen.id);
      if (seenIdsRef.current.size >= playablePool.length) {
        seenIdsRef.current = new Set([chosen.id]);
      }
      return createWordBuilderPuzzle(chosen);
    },
    [playablePool]
  );

  const [puzzle, setPuzzle] = useState<WordBuilderPuzzle | null>(() =>
    pickNextPuzzle(true)
  );
  const [pickedIds, setPickedIds] = useState<string[]>([]);
  const [status, setStatus] = useState<'playing' | 'solved' | 'wrong'>('playing');
  const [earnedXp, setEarnedXp] = useState<number>(0);
  const [hintsUsed, setHintsUsed] = useState<number>(0);
  const [shaking, setShaking] = useState(false);
  const [speakingRate, setSpeakingRate] = useState<1.0 | 0.7 | null>(null);

  const speakWord = useCallback(
    (term: TermEntry, rate: 1.0 | 0.7 = 1.0) => {
      speechEngine.speak({
        text: term.spokenText,
        accent,
        voiceURI,
        rate,
        repeatTwice: rate === 1.0 ? repeatTwice : false,
        onStart: () => setSpeakingRate(rate),
        onEnd: () => setSpeakingRate(null),
      });
    },
    [accent, voiceURI, repeatTwice]
  );

  const advancePuzzle = useCallback(
    (resetSeen = false) => {
      speechEngine.cancel();
      setSpeakingRate(null);
      const next = pickNextPuzzle(resetSeen);
      setPuzzle(next);
      setPickedIds([]);
      setStatus('playing');
      setEarnedXp(0);
      setHintsUsed(0);
      setShaking(false);
    },
    [pickNextPuzzle]
  );

  // Reset puzzle when active sheet changes
  useEffect(() => {
    advancePuzzle(true);
  }, [playablePool]);

  // Auto-play pronunciation immediately on each new word (post Start Game click)
  useEffect(() => {
    if (!puzzle || disabled) return;
    speakWord(puzzle.term, 1.0);
  }, [puzzle?.term.id, disabled, speakWord]);

  const evaluateFullSelection = useCallback(
    (nextPicked: string[], activePuzzle: WordBuilderPuzzle, currentHints: number) => {
      if (nextPicked.length < activePuzzle.letterTargets.length) return;

      if (isWordBuilderSolved(activePuzzle, nextPicked)) {
        setStatus('solved');
        const noHintBonus = currentHints === 0 ? 10 : 0;
        const xp = onCorrectHit(activePuzzle.term, 25, noHintBonus);
        setEarnedXp(xp);
      } else {
        setStatus('wrong');
        setShaking(true);
        onWrongHit();
        window.setTimeout(() => setShaking(false), 450);
      }
    },
    [onCorrectHit, onWrongHit]
  );

  const handlePickTile = useCallback(
    (tileId: string) => {
      if (!puzzle || status === 'solved' || disabled) return;
      if (pickedIds.includes(tileId)) return;
      if (pickedIds.length >= puzzle.letterTargets.length) return;

      soundEffects.playTileTap();
      const nextPicked = [...pickedIds, tileId];
      setPickedIds(nextPicked);
      if (status === 'wrong') setStatus('playing');
      evaluateFullSelection(nextPicked, puzzle, hintsUsed);
    },
    [puzzle, status, disabled, pickedIds, hintsUsed, evaluateFullSelection]
  );

  const handleRemoveSlot = (letterIndex: number) => {
    if (status === 'solved' || disabled) return;
    if (letterIndex < 0 || letterIndex >= pickedIds.length) return;
    soundEffects.playTileTap();
    setPickedIds((prev) => prev.filter((_, i) => i !== letterIndex));
    if (status === 'wrong') setStatus('playing');
  };

  const handleBackspace = useCallback(() => {
    if (status === 'solved' || disabled) return;
    if (pickedIds.length === 0) return;
    soundEffects.playTileTap();
    setPickedIds((prev) => prev.slice(0, -1));
    if (status === 'wrong') setStatus('playing');
  }, [status, disabled, pickedIds.length]);

  const handleHint = () => {
    if (!puzzle || status === 'solved' || disabled) return;
    soundEffects.playTileTap();
    const nextHints = hintsUsed + 1;
    setHintsUsed(nextHints);
    const nextPicked = applyWordBuilderHint(puzzle, pickedIds);
    setPickedIds(nextPicked);
    setStatus('playing');
    evaluateFullSelection(nextPicked, puzzle, nextHints);
  };

  // Physical keyboard support (A-Z to pick tile, Backspace to undo, Enter to advance when solved)
  useEffect(() => {
    if (!puzzle || disabled) return;

    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName?.toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select') return;

      if (e.key === 'Enter' && status === 'solved') {
        e.preventDefault();
        advancePuzzle(false);
        return;
      }

      if (status === 'solved') return;

      if (e.key === 'Backspace') {
        e.preventDefault();
        handleBackspace();
        return;
      }

      if (e.key.length === 1 && /^[a-zA-Z]$/.test(e.key) && !e.ctrlKey && !e.metaKey && !e.altKey) {
        const tileId = findMatchingUnusedTileId(puzzle.tiles, pickedIds, e.key);
        if (tileId) {
          e.preventDefault();
          handlePickTile(tileId);
        }
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [puzzle, disabled, status, pickedIds, handlePickTile, handleBackspace, advancePuzzle]);

  if (!puzzle) {
    return (
      <div className="rounded-2xl border border-[#E2E6EC] bg-white p-10 text-center text-sm text-[#4B5563] dark:border-[#232D3F] dark:bg-[#131A26] dark:text-[#9CA3AF]">
        {t.emptyPool}
      </div>
    );
  }

  const tileMap = new Map(puzzle.tiles.map((item) => [item.id, item]));
  const usedSet = new Set(pickedIds);
  const NextArrow = lang === 'ar' ? ArrowLeft : ArrowRight;

  return (
    <article
      className={`overflow-hidden rounded-2xl border border-[#E2E6EC] bg-white p-5 shadow-xs transition-colors dark:border-[#232D3F] dark:bg-[#131A26] sm:p-8 ${
        shaking ? 'animate-sm-shake' : ''
      }`}
    >
      {/* Top Info */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-medium text-[#4B5563] dark:text-[#9CA3AF] sm:text-sm">
        <span>
          {t.gameBuilder} · {lang === 'ar' ? `شيت ${puzzle.term.sheet}` : `Sheet ${puzzle.term.sheet}`}
        </span>
        <button
          type="button"
          onClick={() => advancePuzzle(false)}
          className="inline-flex items-center gap-1 text-xs font-medium text-[#4B5563] underline-offset-4 hover:text-[#111827] hover:underline dark:text-[#9CA3AF] dark:hover:text-[#F3F4F6]"
        >
          <SkipForward className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{t.builderSkip}</span>
        </button>
      </div>

      {/* Arabic Meaning + Audio Trigger */}
      <div className="mt-5 text-center">
        <p className="text-xs font-medium text-[#6B7280] dark:text-[#9CA3AF]">
          {t.builderPrompt}
        </p>

        <h2
          dir="rtl"
          lang="ar"
          className={`font-arabic mx-auto mt-3 max-w-2xl leading-relaxed text-[#111827] dark:text-[#F9FAFB] ${
            puzzle.term.arabic.length > 110
              ? 'text-right text-base font-medium sm:text-lg'
              : 'text-center text-2xl font-semibold sm:text-3xl'
          }`}
        >
          {puzzle.term.arabic}
        </h2>

        <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5">
          <button
            type="button"
            onClick={() => speakWord(puzzle.term, 1.0)}
            className={`inline-flex min-h-[48px] items-center gap-2 rounded-xl bg-[#1E3A8A] px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#1E40AF] dark:bg-[#2563EB] dark:hover:bg-[#1D4ED8] sm:min-h-10 sm:rounded-lg sm:px-4 sm:py-2 ${
              speakingRate === 1.0 ? 'ring-2 ring-[#1E3A8A]/40 dark:ring-[#60A5FA]/50' : ''
            }`}
          >
            <Volume2
              className={`h-4 w-4 ${speakingRate === 1.0 ? 'animate-speaker-pulse' : ''}`}
              aria-hidden="true"
            />
            <span>{t.builderPlayAudio}</span>
          </button>

          <button
            type="button"
            onClick={() => speakWord(puzzle.term, 0.7)}
            className={`inline-flex min-h-[48px] items-center gap-1.5 rounded-xl border border-[#E2E6EC] bg-[#F8F9FA] px-4 py-2.5 text-sm font-medium text-[#374151] transition-colors hover:bg-[#EFF6FF] dark:border-[#232D3F] dark:bg-[#0F172A] dark:text-[#D1D5DB] dark:hover:bg-[#1E293B] sm:min-h-10 sm:rounded-lg sm:px-3.5 sm:py-2 ${
              speakingRate === 0.7
                ? 'border-[#1E3A8A] ring-2 ring-[#1E3A8A]/25 dark:border-[#60A5FA] dark:ring-[#60A5FA]/30'
                : ''
            }`}
          >
            <Turtle
              className={`h-4 w-4 ${speakingRate === 0.7 ? 'animate-speaker-pulse' : ''}`}
              aria-hidden="true"
            />
            <span>{t.builderSlowAudio}</span>
          </button>
        </div>
      </div>

      {/* Answer Slots (Strictly LTR for English spelling) */}
      <div
        dir="ltr"
        aria-label="Answer letter slots"
        className="mt-7 flex flex-wrap items-center justify-center gap-2 rounded-xl border border-[#E2E6EC] bg-[#F8FAFC] px-4 py-5 dark:border-[#232D3F] dark:bg-[#0B0F17]"
      >
        {puzzle.slots.map((slot, idx) => {
          if (slot.kind === 'sep') {
            return slot.char === ' ' ? (
              <span key={`sep-${idx}`} className="w-4" aria-hidden="true" />
            ) : (
              <span
                key={`sep-${idx}`}
                className="px-0.5 text-lg font-bold text-[#6B7280] dark:text-[#9CA3AF]"
              >
                {slot.char}
              </span>
            );
          }

          const pickedId = pickedIds[slot.letterIndex];
          const pickedTile = pickedId ? tileMap.get(pickedId) : null;
          const isWrongSlot =
            status === 'wrong' &&
            pickedTile &&
            pickedTile.char !== slot.expected;

          return (
            <button
              key={`slot-${slot.letterIndex}`}
              type="button"
              disabled={!pickedTile || status === 'solved' || disabled}
              onClick={() => handleRemoveSlot(slot.letterIndex)}
              aria-label={
                pickedTile
                  ? `Remove letter ${pickedTile.char}`
                  : `Empty letter slot ${slot.letterIndex + 1}`
              }
              className={`flex min-h-[48px] min-w-[40px] items-center justify-center rounded-lg border-2 font-mono text-lg font-bold transition-all sm:h-12 sm:w-10 ${
                status === 'solved'
                  ? 'border-[#059669] bg-[#ECFDF5] text-[#065F46] dark:border-[#34D399] dark:bg-[#064E3B]/40 dark:text-[#A7F3D0]'
                  : isWrongSlot
                    ? 'border-[#DC2626] bg-[#FEF2F2] text-[#991B1B] dark:border-[#F87171] dark:bg-[#7F1D1D]/40 dark:text-[#FECACA]'
                    : pickedTile
                      ? 'border-[#1E3A8A] bg-white text-[#111827] shadow-xs hover:border-[#DC2626]/60 dark:border-[#60A5FA] dark:bg-[#131A26] dark:text-[#F9FAFB]'
                      : 'border-dashed border-[#CBD5E1] bg-white/60 text-transparent dark:border-[#334155] dark:bg-[#131A26]/40'
              }`}
            >
              {pickedTile ? pickedTile.char : '_'}
            </button>
          );
        })}
      </div>

      {/* Action Controls: Hint, Undo, Clear */}
      {status !== 'solved' && (
        <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5">
          <button
            type="button"
            disabled={disabled}
            onClick={handleHint}
            className="inline-flex min-h-[48px] items-center gap-1.5 rounded-xl border border-[#D97706]/35 bg-[#FFFBEB] px-4 py-2 text-sm font-semibold text-[#92400E] transition-colors hover:bg-[#FEF3C7] dark:border-[#FBBF24]/30 dark:bg-[#78350F]/25 dark:text-[#FCD34D] dark:hover:bg-[#78350F]/40 sm:min-h-9 sm:rounded-lg sm:px-3.5 sm:py-1.5 sm:text-xs"
          >
            <Lightbulb className="h-4 w-4 sm:h-3.5 sm:w-3.5" aria-hidden="true" />
            <span>{t.builderHint}</span>
          </button>

          <button
            type="button"
            disabled={pickedIds.length === 0 || disabled}
            onClick={handleBackspace}
            className="inline-flex min-h-[48px] items-center gap-1.5 rounded-xl border border-[#E2E6EC] bg-white px-4 py-2 text-sm font-medium text-[#374151] transition-colors hover:bg-[#F1F5F9] disabled:opacity-45 dark:border-[#232D3F] dark:bg-[#0F172A] dark:text-[#D1D5DB] dark:hover:bg-[#1E293B] sm:min-h-9 sm:rounded-lg sm:px-3 sm:py-1.5 sm:text-xs"
          >
            <Delete className="h-4 w-4 sm:h-3.5 sm:w-3.5" aria-hidden="true" />
            <span>{t.builderBackspace}</span>
          </button>

          <button
            type="button"
            disabled={pickedIds.length === 0 || disabled}
            onClick={() => {
              setPickedIds([]);
              setStatus('playing');
            }}
            className="inline-flex min-h-[48px] items-center gap-1.5 rounded-xl border border-[#E2E6EC] bg-white px-4 py-2 text-sm font-medium text-[#374151] transition-colors hover:bg-[#F1F5F9] disabled:opacity-45 dark:border-[#232D3F] dark:bg-[#0F172A] dark:text-[#D1D5DB] dark:hover:bg-[#1E293B] sm:min-h-9 sm:rounded-lg sm:px-3 sm:py-1.5 sm:text-xs"
          >
            <RotateCcw className="h-4 w-4 sm:h-3.5 sm:w-3.5" aria-hidden="true" />
            <span>{t.builderClear}</span>
          </button>
        </div>
      )}

      {/* Tactile Scrambled Letter Tiles (Strictly LTR) */}
      <div
        dir="ltr"
        aria-label="Scrambled letter tiles"
        className="mt-5 flex flex-wrap items-center justify-center gap-2.5"
      >
        {puzzle.tiles.map((tile) => {
          const isUsed = usedSet.has(tile.id);
          return (
            <button
              key={tile.id}
              type="button"
              disabled={isUsed || status === 'solved' || disabled}
              onClick={() => handlePickTile(tile.id)}
              aria-label={`Letter tile ${tile.char}`}
              className={`flex min-h-[48px] min-w-[46px] items-center justify-center rounded-xl border font-mono text-lg font-bold transition-all sm:h-12 sm:w-11 ${
                isUsed
                  ? 'scale-95 border-[#E2E6EC]/50 bg-[#F1F5F9]/60 text-transparent dark:border-[#232D3F]/40 dark:bg-[#0B0F17]/50'
                  : 'border-[#CBD5E1] bg-white text-[#111827] shadow-xs hover:-translate-y-0.5 hover:border-[#1E3A8A] hover:bg-[#EFF6FF] active:scale-95 dark:border-[#334155] dark:bg-[#182234] dark:text-[#F9FAFB] dark:hover:border-[#60A5FA] dark:hover:bg-[#1E293B]'
              }`}
            >
              {tile.char}
            </button>
          );
        })}
      </div>

      {/* Feedback Banner */}
      {status === 'wrong' && !disabled && (
        <div
          aria-live="polite"
          className="mt-5 flex items-center justify-center gap-2 rounded-xl border border-[#DC2626]/30 bg-[#FEF2F2] px-4 py-3 text-xs font-medium text-[#991B1B] dark:border-[#F87171]/30 dark:bg-[#7F1D1D]/25 dark:text-[#FECACA] sm:text-sm"
        >
          <XCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{t.builderWrongCheck}</span>
        </div>
      )}

      {status === 'solved' && !disabled && (
        <div
          aria-live="polite"
          className="mt-6 flex flex-col items-center justify-between gap-4 border-t border-[#E2E6EC] pt-5 dark:border-[#232D3F] sm:flex-row"
        >
          <div className="flex flex-wrap items-center gap-2 text-sm font-medium text-[#065F46] dark:text-[#A7F3D0]">
            <CheckCircle2 className="h-5 w-5 shrink-0 text-[#059669] dark:text-[#34D399]" aria-hidden="true" />
            <span>{t.builderSolved(earnedXp)}</span>
            <span aria-hidden="true" className="text-[#9CA3AF]">
              ·
            </span>
            <span dir="ltr" className="font-display font-semibold text-[#111827] dark:text-[#F9FAFB]">
              {puzzle.term.english}
            </span>
          </div>

          <button
            type="button"
            onClick={() => advancePuzzle(false)}
            className="inline-flex min-h-[48px] w-full shrink-0 items-center justify-center gap-2 rounded-xl bg-[#1E3A8A] px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#1E40AF] dark:bg-[#2563EB] dark:hover:bg-[#1D4ED8] sm:min-h-11 sm:w-auto sm:rounded-lg"
          >
            <span>{t.builderNextWord}</span>
            <NextArrow className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      )}

      {status === 'playing' && (
        <p className="mt-5 text-center text-xs text-[#6B7280] dark:text-[#9CA3AF]">
          {t.builderKeyboardTip}
        </p>
      )}
    </article>
  );
}
