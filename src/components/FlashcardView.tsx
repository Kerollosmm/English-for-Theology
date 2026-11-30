import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Pause,
  Play,
  Repeat,
  RotateCcw,
  RotateCw,
  Shuffle,
  Square,
  Turtle,
  Volume2,
} from 'lucide-react';
import type { TermEntry } from '../data/terminology';
import {
  classifyHorizontalSwipe,
  formatCardIndex,
  resolveCardSlideAxes,
  shuffleArray,
  type SlideAxis,
} from '../utils/studyLogic';
import {
  speechEngine,
  type SpeechSpeed,
  type VoiceAccent,
} from '../utils/speechEngine';
import {
  getLocalizedSheetLabel,
  type UiDictionary,
  type UiLanguage,
} from '../utils/i18n';
import { AudioWaveform } from './AudioWaveform';

interface FlashcardViewProps {
  terms: TermEntry[];
  masteredIds: ReadonlySet<string>;
  onToggleMastered: (id: string) => void;
  accent: VoiceAccent;
  voiceURI: string | null;
  repeatTwice: boolean;
  onToggleRepeat: () => void;
  initialTermId?: string | null;
  onClearInitialTerm?: () => void;
  lang: UiLanguage;
  dict: UiDictionary;
}

type AutoPlayPhase = 'idle' | 'speaking' | 'recall' | 'revealed' | 'finished';

export function FlashcardView({
  terms,
  masteredIds,
  onToggleMastered,
  accent,
  voiceURI,
  repeatTwice,
  onToggleRepeat,
  initialTermId,
  onClearInitialTerm,
  lang,
  dict,
}: FlashcardViewProps) {
  const t = dict.flashcards;
  const isRtl = lang === 'ar';

  const [isShuffled, setIsShuffled] = useState(false);
  const [deckOrder, setDeckOrder] = useState<string[]>(() => terms.map((item) => item.id));
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isRevealed, setIsRevealed] = useState(false);
  const [speakingRate, setSpeakingRate] = useState<SpeechSpeed | null>(null);
  const [showArabicPronunciation, setShowArabicPronunciation] = useState(true);

  // Auto-play presentation state
  const [isAutoPlaying, setIsAutoPlaying] = useState(false);
  const [autoPlaySpeed, setAutoPlaySpeed] = useState<SpeechSpeed>(1.0);
  const [autoPlayPhase, setAutoPlayPhase] = useState<AutoPlayPhase>('idle');

  const [slideEnterFrom, setSlideEnterFrom] = useState<SlideAxis | null>(null);

  const autoPlayTimerRef = useRef<number | null>(null);
  const autoPlayRunIdRef = useRef(0);
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);
  const suppressNextClickRef = useRef(false);
  const slideRafRef = useRef<number | null>(null);

  // Keep deck order synchronized whenever sheet filter or shuffle changes
  useEffect(() => {
    const baseIds = terms.map((item) => item.id);
    const nextOrder = isShuffled ? shuffleArray(baseIds) : baseIds;
    setDeckOrder(nextOrder);
    if (initialTermId && nextOrder.includes(initialTermId)) {
      setCurrentIndex(nextOrder.indexOf(initialTermId));
      onClearInitialTerm?.();
    } else {
      setCurrentIndex(0);
    }
    setIsRevealed(false);
  }, [terms, isShuffled]);

  // Jump to a specific term when clicked from Term Index or Quick Search
  useEffect(() => {
    if (!initialTermId) return;
    const idx = deckOrder.indexOf(initialTermId);
    if (idx !== -1) {
      setCurrentIndex(idx);
      setIsRevealed(false);
      onClearInitialTerm?.();
    }
  }, [initialTermId, deckOrder, onClearInitialTerm]);

  const orderedTerms = useMemo(() => {
    const map = new Map(terms.map((item) => [item.id, item]));
    const resolved = deckOrder
      .map((id) => map.get(id))
      .filter((item): item is TermEntry => Boolean(item));
    return resolved.length > 0 ? resolved : terms;
  }, [terms, deckOrder]);

  const safeIndex = Math.min(currentIndex, Math.max(0, orderedTerms.length - 1));
  const currentTerm = orderedTerms[safeIndex];

  const clearAutoPlayTimers = useCallback(() => {
    autoPlayRunIdRef.current += 1;
    if (autoPlayTimerRef.current !== null) {
      window.clearTimeout(autoPlayTimerRef.current);
      autoPlayTimerRef.current = null;
    }
  }, []);

  const stopAutoPlay = useCallback(
    (resetPhase: AutoPlayPhase = 'idle') => {
      clearAutoPlayTimers();
      speechEngine.cancel();
      setSpeakingRate(null);
      setIsAutoPlaying(false);
      setAutoPlayPhase(resetPhase);
    },
    [clearAutoPlayTimers]
  );

  useEffect(() => {
    return () => {
      clearAutoPlayTimers();
      speechEngine.cancel();
      if (slideRafRef.current !== null) {
        window.cancelAnimationFrame(slideRafRef.current);
        slideRafRef.current = null;
      }
    };
  }, [clearAutoPlayTimers]);

  // Stop auto-play if term pool changes
  useEffect(() => {
    stopAutoPlay('idle');
  }, [terms, stopAutoPlay]);

  const speakCurrentTerm = useCallback(
    (rate: SpeechSpeed) => {
      if (!currentTerm) return;
      if (isAutoPlaying) {
        stopAutoPlay('idle');
      }
      speechEngine.speak({
        text: currentTerm.spokenText,
        accent,
        voiceURI,
        rate,
        repeatTwice,
        onStart: () => setSpeakingRate(rate),
        onEnd: () => setSpeakingRate(null),
      });
    },
    [currentTerm, accent, voiceURI, repeatTwice, isAutoPlaying, stopAutoPlay]
  );

  const navigateCard = useCallback(
    (direction: 'next' | 'prev', fromAutoPlay = false) => {
      if (orderedTerms.length === 0 || !currentTerm) return;
      if (!fromAutoPlay && isAutoPlaying) {
        stopAutoPlay('idle');
      }
      if (!fromAutoPlay) {
        speechEngine.cancel();
        setSpeakingRate(null);
      }

      const nextIndex =
        direction === 'next'
          ? (safeIndex + 1) % orderedTerms.length
          : (safeIndex - 1 + orderedTerms.length) % orderedTerms.length;

      const { enterFrom } = resolveCardSlideAxes(direction, isRtl);

      if (slideRafRef.current !== null) {
        window.cancelAnimationFrame(slideRafRef.current);
        slideRafRef.current = null;
      }

      // Immediately reset incoming card to Front face before sliding in
      setIsRevealed(false);
      setCurrentIndex(nextIndex);
      setSlideEnterFrom(enterFrom);

      slideRafRef.current = window.requestAnimationFrame(() => {
        slideRafRef.current = window.requestAnimationFrame(() => {
          setSlideEnterFrom(null);
          slideRafRef.current = null;
        });
      });
    },
    [orderedTerms.length, currentTerm, isAutoPlaying, stopAutoPlay, safeIndex, isRtl]
  );

  const goToNext = useCallback(() => {
    navigateCard('next', false);
  }, [navigateCard]);

  const goToPrev = useCallback(() => {
    navigateCard('prev', false);
  }, [navigateCard]);

  const toggleReveal = useCallback(() => {
    setIsRevealed((prev) => !prev);
  }, []);

  const handleCardTouchStart = (e: React.TouchEvent<HTMLElement>) => {
    if (e.touches.length !== 1) {
      touchStartRef.current = null;
      return;
    }
    const target = e.target as HTMLElement | null;
    if (target?.closest('button, a, input, select, label')) {
      touchStartRef.current = null;
      return;
    }
    const touch = e.touches[0];
    touchStartRef.current = { x: touch.clientX, y: touch.clientY };
  };

  const handleCardTouchEnd = (e: React.TouchEvent<HTMLElement>) => {
    const start = touchStartRef.current;
    touchStartRef.current = null;
    if (!start || e.changedTouches.length === 0) return;

    const touch = e.changedTouches[0];
    const deltaX = touch.clientX - start.x;
    const deltaY = touch.clientY - start.y;
    const swipeDir = classifyHorizontalSwipe(deltaX, deltaY, isRtl, 50, 2);

    if (swipeDir) {
      suppressNextClickRef.current = true;
      window.setTimeout(() => {
        suppressNextClickRef.current = false;
      }, 350);
      navigateCard(swipeDir, false);
    }
  };

  const handleCardTouchCancel = () => {
    touchStartRef.current = null;
  };

  const handleCardSurfaceClick = (e: React.MouseEvent<HTMLElement>) => {
    if (suppressNextClickRef.current) {
      suppressNextClickRef.current = false;
      return;
    }
    const target = e.target as HTMLElement | null;
    if (target?.closest('button, a, input, select, label')) {
      return;
    }
    toggleReveal();
  };

  const handleToggleShuffle = () => {
    if (isAutoPlaying) stopAutoPlay('idle');
    setIsShuffled((prev) => !prev);
  };

  // Auto-play presentation cycle
  useEffect(() => {
    if (!isAutoPlaying || !currentTerm) return;

    const runId = autoPlayRunIdRef.current + 1;
    autoPlayRunIdRef.current = runId;

    setIsRevealed(false);
    setAutoPlayPhase('speaking');

    speechEngine.speak({
      text: currentTerm.spokenText,
      accent,
      voiceURI,
      rate: autoPlaySpeed,
      repeatTwice,
      onStart: () => {
        if (autoPlayRunIdRef.current === runId) {
          setSpeakingRate(autoPlaySpeed);
        }
      },
      onEnd: () => {
        if (autoPlayRunIdRef.current !== runId) return;
        setSpeakingRate(null);
        setAutoPlayPhase('recall');

        autoPlayTimerRef.current = window.setTimeout(() => {
          if (autoPlayRunIdRef.current !== runId) return;
          setIsRevealed(true);
          setAutoPlayPhase('revealed');

          const readTimeMs = Math.min(
            7200,
            Math.max(2500, currentTerm.arabic.length * 38 + 450)
          );

          autoPlayTimerRef.current = window.setTimeout(() => {
            if (autoPlayRunIdRef.current !== runId) return;
            if (safeIndex + 1 < orderedTerms.length) {
              navigateCard('next', true);
            } else {
              setIsAutoPlaying(false);
              setAutoPlayPhase('finished');
            }
          }, readTimeMs);
        }, 1150);
      },
    });

    return () => {
      if (autoPlayTimerRef.current !== null) {
        window.clearTimeout(autoPlayTimerRef.current);
        autoPlayTimerRef.current = null;
      }
    };
  }, [
    isAutoPlaying,
    safeIndex,
    currentTerm,
    accent,
    voiceURI,
    autoPlaySpeed,
    repeatTwice,
    orderedTerms.length,
    navigateCard,
  ]);

  const handleToggleAutoPlay = () => {
    if (isAutoPlaying) {
      stopAutoPlay('idle');
      return;
    }
    if (autoPlayPhase === 'finished') {
      setCurrentIndex(0);
      setIsRevealed(false);
    }
    setIsAutoPlaying(true);
  };

  const handleReplayFromStart = () => {
    clearAutoPlayTimers();
    speechEngine.cancel();
    setCurrentIndex(0);
    setIsRevealed(false);
    setIsAutoPlaying(true);
  };

  // Keyboard shortcuts: Space (Speak), Enter (Flip), Left/Right arrows (Navigate), R (Speak)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName?.toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select') {
        return;
      }

      if (e.code === 'Space' && tag !== 'button') {
        e.preventDefault();
        speakCurrentTerm(1.0);
      } else if (e.key === 'Enter' && tag !== 'button') {
        e.preventDefault();
        toggleReveal();
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        if (isRtl) {
          goToPrev();
        } else {
          goToNext();
        }
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        if (isRtl) {
          goToNext();
        } else {
          goToPrev();
        }
      } else if (e.key === 'r' || e.key === 'R') {
        e.preventDefault();
        speakCurrentTerm(1.0);
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [speakCurrentTerm, goToNext, goToPrev, toggleReveal, isRtl]);

  if (!currentTerm) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16 text-center">
        <p className="text-base text-[#57534E] dark:text-[#9CA3AF]">
          {t.emptySheet}
        </p>
      </div>
    );
  }

  const isMastered = masteredIds.has(currentTerm.id);
  const progressPct = ((safeIndex + 1) / Math.max(1, orderedTerms.length)) * 100;

  const phaseLabel =
    autoPlayPhase === 'speaking'
      ? t.phaseSpeaking
      : autoPlayPhase === 'recall'
        ? t.phaseRecall
        : autoPlayPhase === 'revealed'
          ? t.phaseRevealed
          : autoPlayPhase === 'finished'
            ? t.phaseFinished
            : '';

  return (
    <div className="mx-auto max-w-4xl px-3 py-3 sm:px-6 sm:py-6">
      {/* Top Presentation & Deck Action Row */}
      <div className="mb-3 flex items-center justify-between gap-2 sm:mb-4 sm:gap-3">
        <div className="min-w-0">
          <h1 className="font-display truncate text-lg font-semibold tracking-tight text-[#1C1917] dark:text-[#F5F3EF] sm:text-3xl">
            {t.title}
          </h1>
          <p className="mt-1 hidden text-sm text-[#57534E] dark:text-[#9CA3AF] sm:block">
            {t.subtitle}
          </p>
        </div>

        {/* Auto-Play Presentation & Shuffle Controls */}
        <div className="flex shrink-0 flex-wrap items-center gap-1.5 sm:gap-2">
          <button
            type="button"
            onClick={handleToggleAutoPlay}
            className={`inline-flex min-h-[42px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg px-3.5 py-2 text-xs font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#9A6B1E] dark:focus-visible:outline-[#D4AF37] sm:min-h-10 sm:gap-2 sm:px-4 sm:text-sm ${
              isAutoPlaying
                ? 'bg-[#7F1D1D] text-[#FFFFFF] hover:bg-[#6B1717] dark:bg-[#991B1B] dark:text-[#FEF2F2]'
                : 'bg-[#9A6B1E] text-[#FFFFFF] hover:bg-[#825816] dark:bg-[#D4AF37] dark:text-[#0D0F12] dark:hover:bg-[#E2BF4C]'
            }`}
          >
            {isAutoPlaying ? (
              <>
                <Pause className="h-4 w-4" aria-hidden="true" />
                <span>{t.pausePresentation}</span>
              </>
            ) : (
              <>
                <Play className="h-4 w-4" aria-hidden="true" />
                <span>{t.playAll}</span>
              </>
            )}
          </button>

          {isAutoPlaying && (
            <button
              type="button"
              onClick={() => stopAutoPlay('idle')}
              aria-label={t.stop}
              className="inline-flex min-h-[42px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#E5DEC9] bg-[#FFFFFF] px-3 py-2 text-xs font-medium text-[#57534E] hover:border-[#9A6B1E]/50 hover:text-[#1C1917] dark:border-[#262B36] dark:bg-[#161920] dark:text-[#D6D3CD] dark:hover:border-[#D4AF37]/50 sm:min-h-10 sm:text-sm"
            >
              <Square className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{t.stop}</span>
            </button>
          )}

          {isAutoPlaying && (
            <button
              type="button"
              onClick={() =>
                setAutoPlaySpeed((prev) => (prev === 1.0 ? 0.65 : 1.0))
              }
              aria-label="Toggle auto-play speech speed"
              className="inline-flex min-h-[42px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#E5DEC9] bg-[#FFFFFF] px-3 py-2 text-xs font-medium text-[#57534E] hover:border-[#9A6B1E]/50 dark:border-[#262B36] dark:bg-[#161920] dark:text-[#D6D3CD] dark:hover:border-[#D4AF37]/50 sm:min-h-10"
            >
              <span className="tabular-nums">
                {autoPlaySpeed === 1.0 ? t.speedNormal : t.speedSlow}
              </span>
            </button>
          )}

          <button
            type="button"
            aria-pressed={isShuffled}
            onClick={handleToggleShuffle}
            className={`inline-flex min-h-[42px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border px-3 py-2 text-xs font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#9A6B1E] dark:focus-visible:outline-[#D4AF37] sm:min-h-10 sm:text-sm ${
              isShuffled
                ? 'border-[#9A6B1E] bg-[#F7F4ED] text-[#9A6B1E] dark:border-[#D4AF37] dark:bg-[#232016] dark:text-[#D4AF37]'
                : 'border-[#E5DEC9] bg-[#FFFFFF] text-[#57534E] hover:border-[#9A6B1E]/50 hover:text-[#1C1917] dark:border-[#262B36] dark:bg-[#161920] dark:text-[#D6D3CD] dark:hover:border-[#D4AF37]/50'
            }`}
          >
            <Shuffle className="h-4 w-4" aria-hidden="true" />
            <span>{t.shuffle}</span>
          </button>
        </div>
      </div>

      {/* Lightweight GPU-Accelerated 3D Flip + 180ms Slide Flashcard (touch-action: pan-y keeps vertical scrolling 100% unlocked) */}
      <div className="overflow-x-clip">
        <div
          data-card-slide-stage="true"
          data-slide-state={slideEnterFrom ? `entering-${slideEnterFrom}` : 'idle'}
          className={`will-change-[transform,opacity] ${
            slideEnterFrom === 'right'
              ? 'translate-x-7 opacity-0'
              : slideEnterFrom === 'left'
                ? '-translate-x-7 opacity-0'
                : 'translate-x-0 opacity-100 transition-all duration-180 ease-out'
          }`}
        >
          <article
            aria-label="Theology flashcard"
            data-flipped={isRevealed ? 'true' : 'false'}
            onClick={handleCardSurfaceClick}
            onTouchStart={handleCardTouchStart}
            onTouchEnd={handleCardTouchEnd}
            onTouchCancel={handleCardTouchCancel}
            className="card-flip-scene touch-pan-y cursor-pointer select-none"
          >
            <div
              key={currentTerm.id}
              data-flipped={isRevealed ? 'true' : 'false'}
              data-card-flip-inner="true"
              className="card-flip-inner grid grid-cols-1 transition-transform duration-250 ease-out"
            >
          {/* Front Face */}
          <div
            data-card-face="front"
            aria-hidden={isRevealed}
            className={`card-flip-face card-flip-front col-start-1 row-start-1 flex min-h-[290px] flex-col overflow-hidden rounded-xl border border-[#E5DEC9] bg-[#FFFFFF] dark:border-[#262B36] dark:bg-[#161920] sm:min-h-[370px] ${
              isRevealed ? 'pointer-events-none' : ''
            }`}
          >
            {/* Deck Progress Strip */}
            <div
              role="progressbar"
              aria-label="Deck progress"
              aria-valuenow={Math.round(progressPct)}
              aria-valuemin={0}
              aria-valuemax={100}
              className="h-1 w-full bg-[#EFE8D8] dark:bg-[#262B36]"
            >
              <div
                className="h-full bg-[#9A6B1E] dark:bg-[#D4AF37]"
                style={{ width: `${progressPct}%` }}
              />
            </div>

            {/* Auto-Play Status Strip */}
            {(isAutoPlaying || autoPlayPhase === 'finished') && (
              <div
                aria-live="polite"
                className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E5DEC9] bg-[#F7F4ED] px-4 py-2 text-xs font-medium text-[#7F1D1D] dark:border-[#262B36] dark:bg-[#0D0F12] dark:text-[#D4AF37] sm:px-6"
              >
                <div className="flex items-center gap-2">
                  <span>{t.presentationMode}</span>
                  <span aria-hidden="true">·</span>
                  <span>{phaseLabel}</span>
                </div>
                {autoPlayPhase === 'finished' ? (
                  <button
                    type="button"
                    tabIndex={isRevealed ? -1 : 0}
                    onClick={handleReplayFromStart}
                    className="inline-flex items-center gap-1 font-semibold underline underline-offset-4 hover:text-[#1C1917] dark:hover:text-[#F5F3EF]"
                  >
                    <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{t.replayDeck}</span>
                  </button>
                ) : (
                  <span className="tabular-nums text-[#57534E] dark:text-[#9CA3AF]">
                    {t.cardOf(safeIndex + 1, orderedTerms.length)}
                  </span>
                )}
              </div>
            )}

            <div className="flex flex-1 flex-col justify-between px-4 py-4 sm:px-9 sm:py-7">
              {/* Front Header Metadata */}
              <div className="flex flex-wrap items-center justify-between gap-2 sm:gap-3">
                <div className="flex items-center gap-2 text-xs font-medium text-[#57534E] dark:text-[#9CA3AF] sm:text-sm">
                  <span className="font-semibold text-[#7F1D1D] dark:text-[#D4AF37]">
                    {getLocalizedSheetLabel(currentTerm.sheet, lang)}
                  </span>
                  <span aria-hidden="true" className="text-[#C7B899] dark:text-[#353B48]">
                    ·
                  </span>
                  <span className="tabular-nums">
                    {t.entryLabel(String(currentTerm.sheetIndex).padStart(2, '0'))}
                  </span>
                  <span aria-hidden="true" className="text-[#C7B899] dark:text-[#353B48]">
                    ·
                  </span>
                  <span className="tabular-nums">
                    {t.cardLabel(formatCardIndex(safeIndex, orderedTerms.length))}
                  </span>
                </div>

                {isMastered && (
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#7F1D1D] dark:text-[#FBBF24] sm:text-sm">
                    <Check className="h-4 w-4" aria-hidden="true" />
                    <span>{t.mastered}</span>
                  </span>
                )}
              </div>

              {/* Center Stage: Classic Serif English Term + Phonetic + Desktop Audio */}
              <div className="my-auto py-5 text-center sm:py-6">
                <h2
                  dir="ltr"
                  lang="en"
                  className={`font-display mx-auto max-w-3xl font-semibold leading-tight tracking-tight text-[#1C1917] dark:text-[#F5F3EF] ${
                    currentTerm.english.length > 52
                      ? 'text-xl sm:text-3xl'
                      : currentTerm.english.length > 28
                        ? 'text-2xl sm:text-4xl'
                        : 'text-3xl sm:text-5xl'
                  }`}
                  style={{ textWrap: 'balance' }}
                >
                  {currentTerm.english}
                </h2>

                {showArabicPronunciation && (
                  <div className="mt-3">
                    <p
                      dir="rtl"
                      lang="ar"
                      className="font-arabic text-sm leading-relaxed text-[#78716C] dark:text-[#9CA3AF]"
                    >
                      {t.arabicAidPrefix} {currentTerm.arabicPhonetic}
                    </p>
                  </div>
                )}

                {/* Desktop Audio Playback Controls */}
                <div className="mt-6 hidden flex-wrap items-center justify-center gap-2.5 md:flex sm:gap-3">
                  <button
                    type="button"
                    tabIndex={isRevealed ? -1 : 0}
                    onClick={() => speakCurrentTerm(1.0)}
                    aria-label={`Pronounce ${currentTerm.english} at normal speed`}
                    className={`inline-flex min-h-10 shrink-0 items-center gap-2 whitespace-nowrap rounded-lg border px-4 py-2 text-sm font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#9A6B1E] dark:focus-visible:outline-[#D4AF37] ${
                      speakingRate === 1.0
                        ? 'border-[#9A6B1E] bg-[#FBF4E2] text-[#7F1D1D] dark:border-[#D4AF37] dark:bg-[#232016] dark:text-[#FDE68A]'
                        : 'border-[#E5DEC9] bg-[#F7F4ED] text-[#1C1917] hover:border-[#9A6B1E]/55 dark:border-[#262B36] dark:bg-[#0D0F12] dark:text-[#F5F3EF] dark:hover:border-[#D4AF37]/50'
                    }`}
                  >
                    {speakingRate === 1.0 ? (
                      <AudioWaveform tone="gold" size="md" />
                    ) : (
                      <Volume2
                        className="h-4 w-4 text-[#9A6B1E] dark:text-[#D4AF37]"
                        aria-hidden="true"
                      />
                    )}
                    <span>{speakingRate === 1.0 ? t.speakingNormal : t.listenNormal}</span>
                  </button>

                  <button
                    type="button"
                    tabIndex={isRevealed ? -1 : 0}
                    onClick={() => speakCurrentTerm(0.65)}
                    aria-label={`Pronounce ${currentTerm.english} slowly at 0.65x`}
                    className={`inline-flex min-h-10 shrink-0 items-center gap-2 whitespace-nowrap rounded-lg border px-4 py-2 text-sm font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#9A6B1E] dark:focus-visible:outline-[#D4AF37] ${
                      speakingRate === 0.65
                        ? 'border-[#9A6B1E] bg-[#FBF4E2] text-[#7F1D1D] dark:border-[#D4AF37] dark:bg-[#232016] dark:text-[#FDE68A]'
                        : 'border-[#E5DEC9] bg-[#F7F4ED] text-[#57534E] hover:border-[#9A6B1E]/55 hover:text-[#1C1917] dark:border-[#262B36] dark:bg-[#0D0F12] dark:text-[#D6D3CD] dark:hover:border-[#D4AF37]/50'
                    }`}
                  >
                    {speakingRate === 0.65 ? (
                      <AudioWaveform tone="gold" size="md" />
                    ) : (
                      <Turtle
                        className="h-4 w-4 text-[#7F1D1D] dark:text-[#D4AF37]/85"
                        aria-hidden="true"
                      />
                    )}
                    <span>{speakingRate === 0.65 ? t.speakingSlow : t.listenSlow}</span>
                  </button>

                  <button
                    type="button"
                    tabIndex={isRevealed ? -1 : 0}
                    aria-pressed={repeatTwice}
                    onClick={onToggleRepeat}
                    className={`inline-flex min-h-10 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border px-3.5 py-2 text-sm font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#9A6B1E] dark:focus-visible:outline-[#D4AF37] ${
                      repeatTwice
                        ? 'border-[#9A6B1E] bg-[#FBF4E2] text-[#7F1D1D] dark:border-[#D4AF37] dark:bg-[#232016] dark:text-[#FBBF24]'
                        : 'border-[#E5DEC9] bg-[#F7F4ED] text-[#57534E] hover:border-[#9A6B1E]/55 hover:text-[#1C1917] dark:border-[#262B36] dark:bg-[#0D0F12] dark:text-[#D6D3CD] dark:hover:border-[#D4AF37]/50'
                    }`}
                  >
                    <Repeat className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{t.repeatTwice}</span>
                  </button>
                </div>
              </div>

              {/* Front Bottom Flip Cue */}
              <div className="border-t border-[#E5DEC9] pt-3.5 text-center dark:border-[#262B36]">
                <button
                  type="button"
                  tabIndex={isRevealed ? -1 : 0}
                  onClick={toggleReveal}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold text-[#7F1D1D] hover:bg-[#F7F4ED] hover:text-[#9A6B1E] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#9A6B1E] dark:text-[#FBBF24] dark:hover:bg-[#212631] dark:hover:text-[#FDE68A] sm:min-h-9"
                >
                  <RotateCw className="h-4 w-4" aria-hidden="true" />
                  <span>{t.revealTranslation}</span>
                </button>
                <p className="mt-0.5 text-xs text-[#78716C] dark:text-[#9CA3AF]">
                  {t.flipToBackHint}
                </p>
              </div>
            </div>
          </div>

          {/* Back Face */}
          <div
            data-card-face="back"
            aria-hidden={!isRevealed}
            className={`card-flip-face card-flip-back col-start-1 row-start-1 flex min-h-[290px] flex-col overflow-hidden rounded-xl border border-[#E5DEC9] bg-[#FFFFFF] dark:border-[#262B36] dark:bg-[#161920] sm:min-h-[370px] ${
              !isRevealed ? 'pointer-events-none' : ''
            }`}
          >
            {/* Deck Progress Strip */}
            <div
              aria-hidden="true"
              className="h-1 w-full bg-[#EFE8D8] dark:bg-[#262B36]"
            >
              <div
                className="h-full bg-[#9A6B1E] dark:bg-[#D4AF37]"
                style={{ width: `${progressPct}%` }}
              />
            </div>

            {/* Auto-Play Status Strip */}
            {(isAutoPlaying || autoPlayPhase === 'finished') && (
              <div
                aria-live="polite"
                className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E5DEC9] bg-[#F7F4ED] px-4 py-2 text-xs font-medium text-[#7F1D1D] dark:border-[#262B36] dark:bg-[#0D0F12] dark:text-[#D4AF37] sm:px-6"
              >
                <div className="flex items-center gap-2">
                  <span>{t.presentationMode}</span>
                  <span aria-hidden="true">·</span>
                  <span>{phaseLabel}</span>
                </div>
                {autoPlayPhase === 'finished' ? (
                  <button
                    type="button"
                    tabIndex={isRevealed ? 0 : -1}
                    onClick={handleReplayFromStart}
                    className="inline-flex items-center gap-1 font-semibold underline underline-offset-4 hover:text-[#1C1917] dark:hover:text-[#F5F3EF]"
                  >
                    <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{t.replayDeck}</span>
                  </button>
                ) : (
                  <span className="tabular-nums text-[#57534E] dark:text-[#9CA3AF]">
                    {t.cardOf(safeIndex + 1, orderedTerms.length)}
                  </span>
                )}
              </div>
            )}

            <div className="flex flex-1 flex-col justify-between px-4 py-4 sm:px-9 sm:py-7">
              {/* Back Header Row: Sheet Reference + Mark as Mastered Toggle */}
              <div className="flex flex-wrap items-center justify-between gap-2 sm:gap-3">
                <div className="flex items-center gap-2 text-xs font-medium text-[#57534E] dark:text-[#9CA3AF] sm:text-sm">
                  <span className="font-semibold text-[#7F1D1D] dark:text-[#D4AF37]">
                    {getLocalizedSheetLabel(currentTerm.sheet, lang)}
                  </span>
                  <span aria-hidden="true" className="text-[#C7B899] dark:text-[#353B48]">
                    ·
                  </span>
                  <span className="tabular-nums">
                    {t.entryLabel(String(currentTerm.sheetIndex).padStart(2, '0'))}
                  </span>
                  <span
                    aria-hidden="true"
                    className="hidden text-[#C7B899] dark:text-[#353B48] sm:inline"
                  >
                    ·
                  </span>
                  <span className="hidden sm:inline">{t.arabicMeaningLabel}</span>
                </div>

                <button
                  type="button"
                  tabIndex={isRevealed ? 0 : -1}
                  aria-pressed={isMastered}
                  onClick={() => onToggleMastered(currentTerm.id)}
                  className={`inline-flex min-h-10 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border px-3.5 py-1.5 text-xs font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#9A6B1E] dark:focus-visible:outline-[#D4AF37] sm:text-sm ${
                    isMastered
                      ? 'border-[#9A6B1E] bg-[#FBF4E2] text-[#7F1D1D] dark:border-[#D4AF37] dark:bg-[#232016] dark:text-[#FBBF24]'
                      : 'border-[#E5DEC9] bg-[#F7F4ED] text-[#57534E] hover:border-[#9A6B1E]/55 hover:text-[#1C1917] dark:border-[#262B36] dark:bg-[#0D0F12] dark:text-[#D6D3CD] dark:hover:border-[#D4AF37]/50 dark:hover:text-[#F5F3EF]'
                  }`}
                >
                  <Check className="h-4 w-4" aria-hidden="true" />
                  <span>{isMastered ? t.mastered : t.markAsMastered}</span>
                </button>
              </div>

              {/* Center Stage: English Reference + Crisp Cairo Arabic Translation */}
              <div className="my-auto py-5 text-center sm:py-6">
                <p
                  dir="ltr"
                  lang="en"
                  className="font-display mx-auto max-w-2xl text-sm font-medium text-[#78716C] dark:text-[#9CA3AF] sm:text-base"
                >
                  {currentTerm.english}
                </p>

                <div
                  aria-hidden="true"
                  className="mx-auto my-3.5 h-px w-16 bg-[#E5DEC9] dark:bg-[#262B36]"
                />

                <p
                  dir="rtl"
                  lang="ar"
                  className={`font-arabic mx-auto max-w-2xl leading-relaxed text-[#1C1917] dark:text-[#F5F3EF] ${
                    currentTerm.arabic.length > 130
                      ? 'text-right text-base font-medium sm:text-lg'
                      : currentTerm.arabic.length > 55
                        ? 'text-center text-xl font-semibold sm:text-2xl'
                        : 'text-center text-2xl font-semibold sm:text-4xl'
                  }`}
                >
                  {currentTerm.arabic}
                </p>
              </div>

              {/* Back Bottom Controls: Replay Audio + Flip to Front */}
              <div className="flex flex-wrap items-center justify-center gap-3 border-t border-[#E5DEC9] pt-3.5 dark:border-[#262B36]">
                <button
                  type="button"
                  tabIndex={isRevealed ? 0 : -1}
                  onClick={() => speakCurrentTerm(1.0)}
                  aria-label={`Replay pronunciation of ${currentTerm.english}`}
                  className={`inline-flex min-h-[44px] shrink-0 items-center gap-2 whitespace-nowrap rounded-lg border px-4 py-2 text-sm font-medium focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#9A6B1E] dark:focus-visible:outline-[#D4AF37] sm:min-h-10 ${
                    speakingRate === 1.0
                      ? 'border-[#9A6B1E] bg-[#FBF4E2] text-[#7F1D1D] dark:border-[#D4AF37] dark:bg-[#232016] dark:text-[#FDE68A]'
                      : 'border-[#E5DEC9] bg-[#F7F4ED] text-[#1C1917] hover:border-[#9A6B1E]/55 dark:border-[#262B36] dark:bg-[#0D0F12] dark:text-[#F5F3EF] dark:hover:border-[#D4AF37]/50'
                  }`}
                >
                  {speakingRate === 1.0 ? (
                    <AudioWaveform tone="gold" size="md" />
                  ) : (
                    <Volume2
                      className="h-4 w-4 text-[#9A6B1E] dark:text-[#D4AF37]"
                      aria-hidden="true"
                    />
                  )}
                  <span>{t.replayAudio}</span>
                </button>

                <button
                  type="button"
                  tabIndex={isRevealed ? 0 : -1}
                  onClick={toggleReveal}
                  className="inline-flex min-h-[44px] shrink-0 items-center gap-2 whitespace-nowrap rounded-lg border border-transparent px-4 py-2 text-sm font-medium text-[#57534E] hover:bg-[#F7F4ED] hover:text-[#1C1917] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#9A6B1E] dark:text-[#9CA3AF] dark:hover:bg-[#212631] dark:hover:text-[#F5F3EF] sm:min-h-10"
                >
                  <RotateCcw className="h-4 w-4" aria-hidden="true" />
                  <span>{t.flipToFront}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </article>
        </div>
      </div>

      {/* Mobile One-Handed Thumb-Zone Primary Action Bar (< 768px): Prev | 1.0× | 0.65× | Flip | Next */}
      <div
        data-mobile-thumb-bar="true"
        className="mt-3 space-y-2.5 md:hidden"
      >
        <div className="grid grid-cols-5 gap-1.5 rounded-xl border border-[#E5DEC9] bg-[#FFFFFF] p-1.5 dark:border-[#262B36] dark:bg-[#161920]">
          <button
            type="button"
            onClick={goToPrev}
            aria-label={t.previous}
            className="flex min-h-[50px] flex-col items-center justify-center gap-0.5 rounded-lg border border-[#E5DEC9] bg-[#F7F4ED] px-1 py-1.5 text-[#1C1917] focus-visible:outline-2 focus-visible:outline-[#9A6B1E] dark:border-[#262B36] dark:bg-[#0D0F12] dark:text-[#F5F3EF] dark:focus-visible:outline-[#D4AF37]"
          >
            {isRtl ? (
              <ChevronRight className="h-4 w-4 text-[#9A6B1E] dark:text-[#D4AF37]" aria-hidden="true" />
            ) : (
              <ChevronLeft className="h-4 w-4 text-[#9A6B1E] dark:text-[#D4AF37]" aria-hidden="true" />
            )}
            <span className="truncate text-[10px] font-semibold leading-none">{t.previous}</span>
          </button>

          <button
            type="button"
            onClick={() => speakCurrentTerm(1.0)}
            aria-label={`Pronounce ${currentTerm.english} at normal speed`}
            className={`flex min-h-[50px] flex-col items-center justify-center gap-0.5 rounded-lg border px-1 py-1.5 focus-visible:outline-2 focus-visible:outline-[#9A6B1E] dark:focus-visible:outline-[#D4AF37] ${
              speakingRate === 1.0
                ? 'border-[#9A6B1E] bg-[#FBF4E2] text-[#7F1D1D] dark:border-[#D4AF37] dark:bg-[#232016] dark:text-[#FDE68A]'
                : 'border-[#E5DEC9] bg-[#F7F4ED] text-[#1C1917] dark:border-[#262B36] dark:bg-[#0D0F12] dark:text-[#F5F3EF]'
            }`}
          >
            {speakingRate === 1.0 ? (
              <AudioWaveform tone="gold" size="sm" />
            ) : (
              <Volume2 className="h-4 w-4 text-[#9A6B1E] dark:text-[#D4AF37]" aria-hidden="true" />
            )}
            <span className="tabular-nums text-[10px] font-semibold leading-none">1.0×</span>
          </button>

          <button
            type="button"
            onClick={() => speakCurrentTerm(0.65)}
            aria-label={`Pronounce ${currentTerm.english} slowly at 0.65x`}
            className={`flex min-h-[50px] flex-col items-center justify-center gap-0.5 rounded-lg border px-1 py-1.5 focus-visible:outline-2 focus-visible:outline-[#9A6B1E] dark:focus-visible:outline-[#D4AF37] ${
              speakingRate === 0.65
                ? 'border-[#9A6B1E] bg-[#FBF4E2] text-[#7F1D1D] dark:border-[#D4AF37] dark:bg-[#232016] dark:text-[#FDE68A]'
                : 'border-[#E5DEC9] bg-[#F7F4ED] text-[#57534E] dark:border-[#262B36] dark:bg-[#0D0F12] dark:text-[#D6D3CD]'
            }`}
          >
            {speakingRate === 0.65 ? (
              <AudioWaveform tone="gold" size="sm" />
            ) : (
              <Turtle className="h-4 w-4 text-[#7F1D1D] dark:text-[#D4AF37]/85" aria-hidden="true" />
            )}
            <span className="tabular-nums text-[10px] font-semibold leading-none">0.65×</span>
          </button>

          <button
            type="button"
            onClick={toggleReveal}
            aria-label={isRevealed ? t.flipToFront : t.revealTranslation}
            className="flex min-h-[50px] flex-col items-center justify-center gap-0.5 rounded-lg border border-[#9A6B1E]/50 bg-[#FBF4E2] px-1 py-1.5 text-[#7F1D1D] focus-visible:outline-2 focus-visible:outline-[#9A6B1E] dark:border-[#D4AF37]/50 dark:bg-[#232016] dark:text-[#FDE68A] dark:focus-visible:outline-[#D4AF37]"
          >
            <RotateCw className="h-4 w-4 text-[#9A6B1E] dark:text-[#D4AF37]" aria-hidden="true" />
            <span className="truncate text-[10px] font-semibold leading-none">
              {t.shortcutEnterAction}
            </span>
          </button>

          <button
            type="button"
            onClick={goToNext}
            aria-label={t.next}
            className="flex min-h-[50px] flex-col items-center justify-center gap-0.5 rounded-lg border border-[#E5DEC9] bg-[#F7F4ED] px-1 py-1.5 text-[#1C1917] focus-visible:outline-2 focus-visible:outline-[#9A6B1E] dark:border-[#262B36] dark:bg-[#0D0F12] dark:text-[#F5F3EF] dark:focus-visible:outline-[#D4AF37]"
          >
            {isRtl ? (
              <ChevronLeft className="h-4 w-4 text-[#9A6B1E] dark:text-[#D4AF37]" aria-hidden="true" />
            ) : (
              <ChevronRight className="h-4 w-4 text-[#9A6B1E] dark:text-[#D4AF37]" aria-hidden="true" />
            )}
            <span className="truncate text-[10px] font-semibold leading-none">{t.next}</span>
          </button>
        </div>

        {/* Compact Mobile Counter + Arabic Aid Toggle */}
        <div className="flex items-center justify-between px-1 text-xs text-[#78716C] dark:text-[#9CA3AF]">
          <span className="tabular-nums font-semibold text-[#1C1917] dark:text-[#F5F3EF]">
            {formatCardIndex(safeIndex, orderedTerms.length)}
          </span>

          <button
            type="button"
            onClick={() => setShowArabicPronunciation((prev) => !prev)}
            className="min-h-[36px] font-medium underline decoration-[#D8CCB0] underline-offset-4 hover:text-[#9A6B1E] dark:decoration-[#353B48] dark:hover:text-[#D4AF37]"
          >
            {showArabicPronunciation ? t.hideArabicAid : t.showArabicAid}
          </button>
        </div>
      </div>

      {/* Desktop Card Navigation Row (>= 768px) */}
      <div className="mt-4 hidden items-center justify-between gap-4 md:flex">
        <button
          type="button"
          onClick={goToPrev}
          className="inline-flex min-h-10 shrink-0 items-center gap-2 whitespace-nowrap rounded-lg border border-[#E5DEC9] bg-[#FFFFFF] px-4 py-2 text-sm font-medium text-[#1C1917] hover:border-[#9A6B1E]/55 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#9A6B1E] dark:border-[#262B36] dark:bg-[#161920] dark:text-[#F5F3EF] dark:hover:border-[#D4AF37]/50"
        >
          {isRtl ? (
            <ChevronRight className="h-4 w-4" aria-hidden="true" />
          ) : (
            <ChevronLeft className="h-4 w-4" aria-hidden="true" />
          )}
          <span>{t.previous}</span>
        </button>

        <div className="flex flex-wrap items-center justify-center gap-x-2.5 gap-y-1 text-xs text-[#78716C] dark:text-[#9CA3AF]">
          <span className="tabular-nums text-sm font-semibold text-[#1C1917] dark:text-[#F5F3EF]">
            {formatCardIndex(safeIndex, orderedTerms.length)}
          </span>
          <span aria-hidden="true" className="text-[#C7B899] dark:text-[#353B48]">
            ·
          </span>
          <button
            type="button"
            onClick={() => setShowArabicPronunciation((prev) => !prev)}
            className="min-h-[36px] underline decoration-[#D8CCB0] underline-offset-4 hover:text-[#9A6B1E] dark:decoration-[#353B48] dark:hover:text-[#D4AF37]"
          >
            {showArabicPronunciation ? t.hideArabicAid : t.showArabicAid}
          </button>
        </div>

        <button
          type="button"
          onClick={goToNext}
          className="inline-flex min-h-10 shrink-0 items-center gap-2 whitespace-nowrap rounded-lg border border-[#E5DEC9] bg-[#FFFFFF] px-4 py-2 text-sm font-medium text-[#1C1917] hover:border-[#9A6B1E]/55 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#9A6B1E] dark:border-[#262B36] dark:bg-[#161920] dark:text-[#F5F3EF] dark:hover:border-[#D4AF37]/50"
        >
          <span>{t.next}</span>
          {isRtl ? (
            <ChevronLeft className="h-4 w-4" aria-hidden="true" />
          ) : (
            <ChevronRight className="h-4 w-4" aria-hidden="true" />
          )}
        </button>
      </div>

      {/* Desktop Keyboard Shortcut Hint Bar (>= 768px) */}
      <div
        data-desktop-shortcuts-bar="true"
        className="mt-4 hidden items-center justify-center md:flex"
      >
        <div className="inline-flex items-center gap-3 rounded-lg border border-[#E5DEC9] bg-[#FFFFFF] px-4 py-1.5 text-xs text-[#78716C] dark:border-[#262B36] dark:bg-[#161920] dark:text-[#9CA3AF]">
          <span className="inline-flex items-center gap-1.5">
            <kbd
              dir="ltr"
              className="rounded border border-[#E5DEC9] bg-[#F7F4ED] px-1.5 py-0.5 font-sans text-[11px] font-semibold text-[#57534E] dark:border-[#262B36] dark:bg-[#0D0F12] dark:text-[#D6D3CD]"
            >
              {t.shortcutSpaceKey}
            </kbd>
            <span>{t.shortcutSpaceAction}</span>
          </span>
          <span aria-hidden="true" className="text-[#D8CCB0] dark:text-[#353B48]">
            •
          </span>
          <span className="inline-flex items-center gap-1.5">
            <kbd
              dir="ltr"
              className="rounded border border-[#E5DEC9] bg-[#F7F4ED] px-1.5 py-0.5 font-sans text-[11px] font-semibold text-[#57534E] dark:border-[#262B36] dark:bg-[#0D0F12] dark:text-[#D6D3CD]"
            >
              {t.shortcutEnterKey}
            </kbd>
            <span>{t.shortcutEnterAction}</span>
          </span>
          <span aria-hidden="true" className="text-[#D8CCB0] dark:text-[#353B48]">
            •
          </span>
          <span className="inline-flex items-center gap-1.5">
            <kbd
              dir="ltr"
              className="rounded border border-[#E5DEC9] bg-[#F7F4ED] px-1.5 py-0.5 font-sans text-[11px] font-semibold text-[#57534E] dark:border-[#262B36] dark:bg-[#0D0F12] dark:text-[#D6D3CD]"
            >
              ← →
            </kbd>
            <span>{t.shortcutArrowsAction}</span>
          </span>
        </div>
      </div>
    </div>
  );
}
