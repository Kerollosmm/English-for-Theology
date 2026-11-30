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
import { AudioWaveform } from '../AudioWaveform';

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
      <div className="manuscript-folio rounded-2xl border border-[#D8C59B]/75 bg-[#FFFDF9]/80 p-10 text-center text-sm text-[#57534E] backdrop-blur-xl dark:border-amber-400/20 dark:bg-[#15181E]/75 dark:text-[#9CA3AF]">
        {t.emptyPool}
      </div>
    );
  }

  const tileMap = new Map(puzzle.tiles.map((item) => [item.id, item]));
  const usedSet = new Set(pickedIds);
  const NextArrow = lang === 'ar' ? ArrowLeft : ArrowRight;

  return (
    <article
      className={`manuscript-folio overflow-hidden rounded-2xl border border-[#D8C59B]/75 bg-[#FFFDF9]/80 p-5 backdrop-blur-xl transition-all duration-200 dark:border-amber-400/20 dark:bg-[#15181E]/75 sm:p-8 ${
        shaking ? 'animate-sm-shake' : ''
      }`}
    >
      {/* Top Info */}
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-medium text-[#57534E] dark:text-[#9CA3AF] sm:text-sm">
        <span>
          {t.gameBuilder} · {lang === 'ar' ? `شيت ${puzzle.term.sheet}` : `Sheet ${puzzle.term.sheet}`}
        </span>
        <button
          type="button"
          onClick={() => advancePuzzle(false)}
          className="inline-flex items-center gap-1 text-xs font-medium text-[#57534E] underline-offset-4 hover:text-[#1C1917] hover:underline dark:text-[#9CA3AF] dark:hover:text-[#F5F3EF]"
        >
          <SkipForward className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{t.builderSkip}</span>
        </button>
      </div>

      {/* Arabic Meaning + Audio Trigger */}
      <div className="mt-5 text-center">
        <p className="text-xs font-medium text-[#78716C] dark:text-[#9CA3AF]">
          {t.builderPrompt}
        </p>

        <h2
          dir="rtl"
          lang="ar"
          className={`font-arabic mx-auto mt-3 max-w-2xl leading-relaxed text-[#1C1917] dark:text-[#F5F3EF] ${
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
            className={`inline-flex min-h-[48px] items-center gap-2 rounded-xl bg-[#9A6B1E] px-5 py-2.5 text-sm font-semibold text-[#FFFDF9] transition-all duration-150 hover:bg-[#825816] active:scale-[0.96] dark:bg-[#D4AF37] dark:text-[#0D0F12] dark:hover:bg-[#E2C15A] sm:min-h-10 sm:rounded-lg sm:px-4 sm:py-2 ${
              speakingRate === 1.0 ? 'ring-2 ring-[#9A6B1E]/40 dark:ring-[#D4AF37]/50' : ''
            }`}
          >
            {speakingRate === 1.0 ? (
              <AudioWaveform tone="contrast" size="md" />
            ) : (
              <Volume2 className="h-4 w-4" aria-hidden="true" />
            )}
            <span>{t.builderPlayAudio}</span>
          </button>

          <button
            type="button"
            onClick={() => speakWord(puzzle.term, 0.7)}
            className={`inline-flex min-h-[48px] items-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-medium transition-all duration-150 active:scale-[0.96] sm:min-h-10 sm:rounded-lg sm:px-3.5 sm:py-2 ${
              speakingRate === 0.7
                ? 'border-[#9A6B1E] bg-[#FBF4E2] text-[#7F1D1D] ring-2 ring-[#9A6B1E]/25 dark:border-[#D4AF37] dark:bg-[#D4AF37]/18 dark:text-[#FDE68A] dark:ring-[#D4AF37]/30'
                : 'border-[#D8C59B]/75 bg-[#F4EEE1]/75 text-[#44403C] hover:border-[#9A6B1E]/40 hover:bg-[#EFE8D8] dark:border-amber-400/20 dark:bg-[#101318]/80 dark:text-[#D6D3CD] dark:hover:border-[#D4AF37]/35 dark:hover:bg-[#1C2029]'
            }`}
          >
            {speakingRate === 0.7 ? (
              <AudioWaveform tone="gold" size="md" />
            ) : (
              <Turtle className="h-4 w-4" aria-hidden="true" />
            )}
            <span>{t.builderSlowAudio}</span>
          </button>
        </div>
      </div>

      {/* Answer Slots (Strictly LTR for English spelling) */}
      <div
        dir="ltr"
        aria-label="Answer letter slots"
        className="mt-7 flex flex-wrap items-center justify-center gap-2 rounded-xl border border-[#E6DEC8] bg-[#F4EEE1]/75 px-4 py-5 dark:border-[#D4AF37]/15 dark:bg-[#101318]"
      >
        {puzzle.slots.map((slot, idx) => {
          if (slot.kind === 'sep') {
            return slot.char === ' ' ? (
              <span key={`sep-${idx}`} className="w-4" aria-hidden="true" />
            ) : (
              <span
                key={`sep-${idx}`}
                className="px-0.5 text-lg font-bold text-[#78716C] dark:text-[#9CA3AF]"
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
              className={`flex min-h-[48px] min-w-[40px] items-center justify-center rounded-lg border-2 font-mono text-lg font-bold transition-all duration-150 active:scale-[0.94] sm:h-12 sm:w-10 ${
                status === 'solved'
                  ? 'border-[#059669] bg-[#ECFDF5] text-[#065F46] dark:border-[#34D399] dark:bg-[#064E3B]/40 dark:text-[#A7F3D0]'
                  : isWrongSlot
                    ? 'border-[#991B1B] bg-[#FDF2F2] text-[#7F1D1D] dark:border-[#F87171] dark:bg-[#7F1D1D]/40 dark:text-[#FECACA]'
                    : pickedTile
                      ? 'border-[#9A6B1E] bg-[#FFFDF9] text-[#1C1917] shadow-xs hover:border-[#991B1B]/60 dark:border-[#D4AF37] dark:bg-[#15181E] dark:text-[#F5F3EF]'
                      : 'border-dashed border-[#D6C7A3] bg-[#FFFDF9]/70 text-transparent dark:border-[#D4AF37]/25 dark:bg-[#15181E]/50'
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
            className="inline-flex min-h-[48px] items-center gap-1.5 rounded-xl border border-[#9A6B1E]/35 bg-[#FBF4E2] px-4 py-2 text-sm font-semibold text-[#7F1D1D] transition-all duration-150 hover:bg-[#F5E6C4] active:scale-[0.96] dark:border-[#D4AF37]/30 dark:bg-[#D4AF37]/15 dark:text-[#FBBF24] dark:hover:bg-[#D4AF37]/25 sm:min-h-9 sm:rounded-lg sm:px-3.5 sm:py-1.5 sm:text-xs"
          >
            <Lightbulb className="h-4 w-4 sm:h-3.5 sm:w-3.5" aria-hidden="true" />
            <span>{t.builderHint}</span>
          </button>

          <button
            type="button"
            disabled={pickedIds.length === 0 || disabled}
            onClick={handleBackspace}
            className="inline-flex min-h-[48px] items-center gap-1.5 rounded-xl border border-[#D8C59B]/75 bg-[#FFFDF9]/85 px-4 py-2 text-sm font-medium text-[#44403C] transition-all duration-150 hover:border-[#9A6B1E]/40 hover:bg-[#F4EEE1] active:scale-[0.96] disabled:opacity-45 dark:border-amber-400/20 dark:bg-[#101318]/80 dark:text-[#D6D3CD] dark:hover:border-[#D4AF37]/35 dark:hover:bg-[#1C2029] sm:min-h-9 sm:rounded-lg sm:px-3 sm:py-1.5 sm:text-xs"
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
            className="inline-flex min-h-[48px] items-center gap-1.5 rounded-xl border border-[#D8C59B]/75 bg-[#FFFDF9]/85 px-4 py-2 text-sm font-medium text-[#44403C] transition-all duration-150 hover:border-[#9A6B1E]/40 hover:bg-[#F4EEE1] active:scale-[0.96] disabled:opacity-45 dark:border-amber-400/20 dark:bg-[#101318]/80 dark:text-[#D6D3CD] dark:hover:border-[#D4AF37]/35 dark:hover:bg-[#1C2029] sm:min-h-9 sm:rounded-lg sm:px-3 sm:py-1.5 sm:text-xs"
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
              className={`flex min-h-[48px] min-w-[46px] items-center justify-center rounded-xl border font-mono text-lg font-bold transition-all duration-150 sm:h-12 sm:w-11 ${
                isUsed
                  ? 'scale-95 border-[#E6DEC8]/50 bg-[#EFE8D8]/60 text-transparent dark:border-[#D4AF37]/10 dark:bg-[#101318]/50'
                  : 'border-[#D6C7A3] bg-[#FFFDF9]/90 text-[#1C1917] shadow-xs hover:-translate-y-0.5 hover:border-[#9A6B1E] hover:bg-[#FBF4E2] active:scale-[0.92] dark:border-amber-400/25 dark:bg-[#1C2029]/90 dark:text-[#F5F3EF] dark:hover:border-[#D4AF37] dark:hover:bg-[#252A36]'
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
          className="mt-5 flex items-center justify-center gap-2 rounded-xl border border-[#991B1B]/30 bg-[#FDF2F2] px-4 py-3 text-xs font-medium text-[#7F1D1D] dark:border-[#F87171]/30 dark:bg-[#7F1D1D]/25 dark:text-[#FECACA] sm:text-sm"
        >
          <XCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{t.builderWrongCheck}</span>
        </div>
      )}

      {status === 'solved' && !disabled && (
        <div
          aria-live="polite"
          className="mt-6 flex flex-col items-center justify-between gap-4 border-t border-[#E6DEC8] pt-5 dark:border-[#D4AF37]/15 sm:flex-row"
        >
          <div className="flex flex-wrap items-center gap-2 text-sm font-medium text-[#065F46] dark:text-[#A7F3D0]">
            <CheckCircle2 className="h-5 w-5 shrink-0 text-[#059669] dark:text-[#34D399]" aria-hidden="true" />
            <span>{t.builderSolved(earnedXp)}</span>
            <span aria-hidden="true" className="text-[#D6C7A3] dark:text-[#D4AF37]/40">
              ·
            </span>
            <span dir="ltr" className="font-display font-semibold text-[#1C1917] dark:text-[#F5F3EF]">
              {puzzle.term.english}
            </span>
          </div>

          <button
            type="button"
            onClick={() => advancePuzzle(false)}
            className="cta-gold-shimmer inline-flex min-h-[48px] w-full shrink-0 items-center justify-center gap-2 rounded-xl bg-[#9A6B1E] px-5 py-2.5 text-sm font-semibold text-[#FFFDF9] transition-all duration-150 hover:bg-[#825816] active:scale-[0.96] dark:bg-[#D4AF37] dark:text-[#0D0F12] dark:hover:bg-[#E2C15A] sm:min-h-11 sm:w-auto sm:rounded-lg"
          >
            <span>{t.builderNextWord}</span>
            <NextArrow className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      )}

      {status === 'playing' && (
        <p className="mt-5 text-center text-xs text-[#78716C] dark:text-[#9CA3AF]">
          {t.builderKeyboardTip}
        </p>
      )}
    </article>
  );
}
