import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeftRight,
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
  computeSwipeDragTilt,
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

interface ExitingCardSnapshot {
  key: string;
  term: TermEntry;
  index: number;
  total: number;
  wasFlipped: boolean;
  isMastered: boolean;
  exitTo: SlideAxis;
}

function ManuscriptCorners() {
  return (
    <>
      <span
        aria-hidden="true"
        className="pointer-events-none absolute start-2.5 top-3 h-3 w-3 border-s border-t border-[#9A6B1E]/35 dark:border-[#D4AF37]/35"
      />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute end-2.5 top-3 h-3 w-3 border-e border-t border-[#9A6B1E]/35 dark:border-[#D4AF37]/35"
      />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute bottom-2.5 start-2.5 h-3 w-3 border-b border-s border-[#9A6B1E]/35 dark:border-[#D4AF37]/35"
      />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute bottom-2.5 end-2.5 h-3 w-3 border-b border-e border-[#9A6B1E]/35 dark:border-[#D4AF37]/35"
      />
    </>
  );
}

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

  // Slide transition & exiting card snapshot state (prevents back-face flash on navigation)
  const [slideState, setSlideState] = useState<{
    nonce: number;
    enterFrom: SlideAxis | null;
  }>({ nonce: 0, enterFrom: null });
  const [exitingCard, setExitingCard] = useState<ExitingCardSnapshot | null>(null);
  const exitTimerRef = useRef<number | null>(null);

  // Auto-play presentation state
  const [isAutoPlaying, setIsAutoPlaying] = useState(false);
  const [autoPlaySpeed, setAutoPlaySpeed] = useState<SpeechSpeed>(1.0);
  const [autoPlayPhase, setAutoPlayPhase] = useState<AutoPlayPhase>('idle');

  const autoPlayTimerRef = useRef<number | null>(null);
  const autoPlayRunIdRef = useRef(0);
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);
  const swipeTriggeredRef = useRef(false);
  const [dragOffsetX, setDragOffsetX] = useState(0);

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
    setExitingCard(null);
    setSlideState((prev) => ({ nonce: prev.nonce + 1, enterFrom: null }));
  }, [terms, isShuffled]);

  // Jump to a specific term when clicked from Term Index
  useEffect(() => {
    if (!initialTermId) return;
    const idx = deckOrder.indexOf(initialTermId);
    if (idx !== -1) {
      setCurrentIndex(idx);
      setIsRevealed(false);
      setExitingCard(null);
      setSlideState((prev) => ({ nonce: prev.nonce + 1, enterFrom: null }));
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
      if (exitTimerRef.current !== null) {
        window.clearTimeout(exitTimerRef.current);
      }
      speechEngine.cancel();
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

      const { exitTo, enterFrom } = resolveCardSlideAxes(direction, isRtl);
      const nextIndex =
        direction === 'next'
          ? (safeIndex + 1) % orderedTerms.length
          : (safeIndex - 1 + orderedTerms.length) % orderedTerms.length;

      // Capture exiting snapshot so outgoing card slides away on its current face
      // while the incoming card mounts fresh on its Front Face with zero back-face flash.
      if (orderedTerms.length > 1) {
        if (exitTimerRef.current !== null) {
          window.clearTimeout(exitTimerRef.current);
        }
        setExitingCard({
          key: `exit-${currentTerm.id}-${Date.now()}`,
          term: currentTerm,
          index: safeIndex,
          total: orderedTerms.length,
          wasFlipped: isRevealed,
          isMastered: masteredIds.has(currentTerm.id),
          exitTo,
        });
        exitTimerRef.current = window.setTimeout(() => {
          setExitingCard(null);
          exitTimerRef.current = null;
        }, 300);
      }

      setIsRevealed(false);
      setCurrentIndex(nextIndex);
      setSlideState((prev) => ({ nonce: prev.nonce + 1, enterFrom }));
    },
    [
      orderedTerms.length,
      currentTerm,
      isAutoPlaying,
      stopAutoPlay,
      isRtl,
      safeIndex,
      isRevealed,
      masteredIds,
    ]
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

  const handleTouchStart = (e: React.TouchEvent<HTMLElement>) => {
    if (e.touches.length !== 1) return;
    const touch = e.touches[0];
    touchStartRef.current = { x: touch.clientX, y: touch.clientY };
    swipeTriggeredRef.current = false;
  };

  const handleTouchMove = (e: React.TouchEvent<HTMLElement>) => {
    if (!touchStartRef.current || e.touches.length !== 1) return;
    const touch = e.touches[0];
    const dx = touch.clientX - touchStartRef.current.x;
    const dy = touch.clientY - touchStartRef.current.y;
    if (Math.abs(dx) > Math.abs(dy) * 1.15 && Math.abs(dx) > 10) {
      setDragOffsetX(Math.max(-36, Math.min(36, dx * 0.38)));
    }
  };

  const handleTouchEnd = (e: React.TouchEvent<HTMLElement>) => {
    if (!touchStartRef.current) return;
    const touch = e.changedTouches[0];
    const dx = touch.clientX - touchStartRef.current.x;
    const dy = touch.clientY - touchStartRef.current.y;
    touchStartRef.current = null;
    setDragOffsetX(0);

    const direction = classifyHorizontalSwipe(dx, dy, isRtl, 48);
    if (direction === 'next') {
      swipeTriggeredRef.current = true;
      goToNext();
    } else if (direction === 'prev') {
      swipeTriggeredRef.current = true;
      goToPrev();
    }
  };

  const handleTouchCancel = () => {
    touchStartRef.current = null;
    setDragOffsetX(0);
  };

  const handleCardSurfaceClick = (e: React.MouseEvent<HTMLElement>) => {
    if (swipeTriggeredRef.current) {
      swipeTriggeredRef.current = false;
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

  // Auto-play presentation cycle synced with 3D flip & Next slide transition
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

        // Brief active-recall pause before 3D-flipping to Arabic Back Face
        autoPlayTimerRef.current = window.setTimeout(() => {
          if (autoPlayRunIdRef.current !== runId) return;
          setIsRevealed(true);
          setAutoPlayPhase('revealed');

          // Hold revealed Back Face proportional to Arabic text length (+500ms flip settle)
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
      setSlideState((prev) => ({ nonce: prev.nonce + 1, enterFrom: null }));
    }
    setIsAutoPlaying(true);
  };

  const handleReplayFromStart = () => {
    clearAutoPlayTimers();
    speechEngine.cancel();
    setCurrentIndex(0);
    setIsRevealed(false);
    setExitingCard(null);
    setSlideState((prev) => ({ nonce: prev.nonce + 1, enterFrom: null }));
    setIsAutoPlaying(true);
  };

  // Keyboard shortcuts: Space (Speak), Enter (3D Flip), Left/Right arrows (Navigate), R (Speak)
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
  const dragTilt = computeSwipeDragTilt(dragOffsetX);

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

  const enterAnimClass =
    slideState.enterFrom === 'right'
      ? 'animate-card-enter-right'
      : slideState.enterFrom === 'left'
        ? 'animate-card-enter-left'
        : '';

  const renderProgressAndBanner = (termIndex: number, totalCount: number) => {
    const pct = ((termIndex + 1) / Math.max(1, totalCount)) * 100;
    return (
      <>
        <div
          role="progressbar"
          aria-label="Deck progress"
          aria-valuenow={Math.round(pct)}
          aria-valuemin={0}
          aria-valuemax={100}
          className="h-1 w-full bg-[#EFE8D8] dark:bg-[#1E222B]"
        >
          <div
            className="h-full bg-gradient-to-r from-[#9A6B1E] to-[#B45309] transition-[width] duration-300 ease-out dark:from-[#B89228] dark:to-[#D4AF37]"
            style={{ width: `${pct}%` }}
          />
        </div>

        {(isAutoPlaying || autoPlayPhase === 'finished') && (
          <div
            aria-live="polite"
            className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E6DEC8] bg-[#F7F3EA]/85 px-6 py-2 text-xs font-medium text-[#7F1D1D] dark:border-amber-500/15 dark:bg-[#101318] dark:text-[#D4AF37]"
          >
            <div className="flex items-center gap-2">
              <span>{t.presentationMode}</span>
              <span aria-hidden="true">·</span>
              <span>{phaseLabel}</span>
            </div>
            {autoPlayPhase === 'finished' ? (
              <button
                type="button"
                onClick={handleReplayFromStart}
                className="inline-flex items-center gap-1 font-semibold underline underline-offset-4 hover:text-[#1C1917] dark:hover:text-[#F5F3EF]"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{t.replayDeck}</span>
              </button>
            ) : (
              <span className="tabular-nums text-[#57534E] dark:text-[#9CA3AF]">
                {t.cardOf(termIndex + 1, totalCount)}
              </span>
            )}
          </div>
        )}
      </>
    );
  };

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

        {/* Auto-Play Video Presentation Controls */}
        <div className="flex shrink-0 flex-wrap items-center gap-1.5 sm:gap-2">
          <button
            type="button"
            onClick={handleToggleAutoPlay}
            className={`cta-gold-shimmer inline-flex min-h-[42px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl px-3.5 py-2 text-xs font-semibold transition-all duration-150 active:scale-[0.96] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#9A6B1E] dark:focus-visible:outline-[#D4AF37] sm:min-h-10 sm:gap-2 sm:rounded-lg sm:px-4 sm:text-sm ${
              isAutoPlaying
                ? 'bg-[#7F1D1D] text-[#FFFDF9] hover:bg-[#6B1717] dark:bg-[#991B1B] dark:text-[#FEF2F2] dark:hover:bg-[#7F1D1D]'
                : 'bg-[#9A6B1E] text-[#FFFDF9] shadow-xs hover:bg-[#825816] dark:bg-[#D4AF37] dark:text-[#0D0F12] dark:hover:bg-[#E2BF4C]'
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
              className="inline-flex min-h-[42px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl border border-[#D8C59B]/75 bg-[#FFFDF9]/80 px-3 py-2 text-xs font-medium text-[#57534E] backdrop-blur-md transition-all duration-150 hover:border-[#D4AF37]/60 hover:bg-[#F4EEE1] hover:text-[#1C1917] active:scale-[0.96] dark:border-amber-400/20 dark:bg-[#15181E]/75 dark:text-[#D6D3CD] dark:hover:border-amber-400/35 dark:hover:bg-[#1C2029] sm:min-h-10 sm:rounded-lg sm:text-sm"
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
              className="inline-flex min-h-[42px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl border border-[#D8C59B]/75 bg-[#FFFDF9]/80 px-3 py-2 text-xs font-medium text-[#57534E] backdrop-blur-md transition-all duration-150 hover:border-[#D4AF37]/60 hover:bg-[#F4EEE1] active:scale-[0.96] dark:border-amber-400/20 dark:bg-[#15181E]/75 dark:text-[#D6D3CD] dark:hover:border-amber-400/35 dark:hover:bg-[#1C2029] sm:min-h-10 sm:rounded-lg"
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
            className={`inline-flex min-h-[42px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl border px-3 py-2 text-xs font-medium backdrop-blur-md transition-all duration-150 active:scale-[0.96] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#9A6B1E] dark:focus-visible:outline-[#D4AF37] sm:min-h-10 sm:rounded-lg sm:text-sm ${
              isShuffled
                ? 'border-[#9A6B1E]/50 bg-[#F4EEE1]/90 text-[#9A6B1E] dark:border-[#D4AF37]/50 dark:bg-[#D4AF37]/15 dark:text-[#D4AF37]'
                : 'border-[#D8C59B]/75 bg-[#FFFDF9]/80 text-[#57534E] hover:border-[#D4AF37]/60 hover:bg-[#F4EEE1] hover:text-[#1C1917] dark:border-amber-400/20 dark:bg-[#15181E]/75 dark:text-[#D6D3CD] dark:hover:border-amber-400/35 dark:hover:bg-[#1C2029]'
            }`}
          >
            <Shuffle className="h-4 w-4" aria-hidden="true" />
            <span>{t.shuffle}</span>
          </button>
        </div>
      </div>

      {/* 3D Flashcard Stage with Tactile Stacked Deck Edges */}
      <div className="relative -mx-2 overflow-x-clip px-2 pb-6 pt-2">
        {/* Tactile Physical Deck Stack Layers (smoothly shift up as cards navigate or drag) */}
        {orderedTerms.length > 2 && (
          <div
            aria-hidden="true"
            data-deck-stack="layer-2"
            style={{
              transform:
                dragOffsetX !== 0 || exitingCard
                  ? `translateY(14px) scale(0.952) translateX(${(dragOffsetX * -0.06).toFixed(1)}px)`
                  : 'translateY(18px) scale(0.94)',
            }}
            className="pointer-events-none absolute inset-x-2 bottom-6 top-2 z-0 rounded-2xl border border-[#DFD3B6]/80 bg-[#F2EBD9]/90 shadow-xs transition-transform duration-300 ease-out dark:border-amber-500/14 dark:bg-[#101319]/95"
          />
        )}

        {orderedTerms.length > 1 && (
          <div
            aria-hidden="true"
            data-deck-stack="layer-1"
            style={{
              transform:
                dragOffsetX !== 0 || exitingCard
                  ? `translateY(6px) scale(0.982) translateX(${(dragOffsetX * -0.1).toFixed(1)}px)`
                  : 'translateY(10px) scale(0.97)',
            }}
            className="pointer-events-none absolute inset-x-2 bottom-6 top-2 z-[5] rounded-2xl border border-[#E6DEC8] bg-[#FAF5E9] shadow-sm transition-transform duration-300 ease-out dark:border-amber-500/22 dark:bg-[#131720]"
          />
        )}

        {/* Outgoing Card Snapshot Layer (Slides out smoothly with subtle tilt on whichever face it showed) */}
        {exitingCard && (
          <div
            key={exitingCard.key}
            aria-hidden="true"
            className={`pointer-events-none absolute inset-x-2 bottom-6 top-2 z-20 ${
              exitingCard.exitTo === 'left'
                ? 'animate-card-exit-left'
                : 'animate-card-exit-right'
            }`}
          >
            <div className="manuscript-folio relative flex h-full min-h-[290px] flex-col overflow-hidden rounded-2xl border border-[#D8C59B]/75 bg-[#FFFDF9]/82 backdrop-blur-xl dark:border-amber-400/20 dark:bg-[#15181E]/78 sm:min-h-[380px]">
              <ManuscriptCorners />
              <div className="h-1 w-full bg-[#EFE8D8] dark:bg-[#1E222B]">
                <div
                  className="h-full bg-gradient-to-r from-[#9A6B1E] to-[#B45309] dark:from-[#B89228] dark:to-[#D4AF37]"
                  style={{
                    width: `${((exitingCard.index + 1) / exitingCard.total) * 100}%`,
                  }}
                />
              </div>

              <div className="flex flex-1 flex-col justify-between px-4 py-4 sm:px-9 sm:py-7">
                <div className="flex items-center justify-between gap-2 text-xs font-medium text-[#57534E] dark:text-[#9CA3AF] sm:text-sm">
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-[#7F1D1D] dark:text-[#D4AF37]">
                      {getLocalizedSheetLabel(exitingCard.term.sheet, lang)}
                    </span>
                    <span className="text-[#C7B899] dark:text-amber-500/35">·</span>
                    <span className="tabular-nums">
                      {t.entryLabel(String(exitingCard.term.sheetIndex).padStart(2, '0'))}
                    </span>
                  </div>
                  {exitingCard.isMastered && (
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#7F1D1D] dark:text-[#FBBF24]">
                      <Check className="h-3.5 w-3.5" />
                      <span>{t.mastered}</span>
                    </span>
                  )}
                </div>

                {exitingCard.wasFlipped ? (
                  <div className="my-auto py-6 text-center">
                    <p
                      dir="ltr"
                      lang="en"
                      className="font-display text-sm font-medium text-[#78716C] dark:text-[#9CA3AF]"
                    >
                      {exitingCard.term.english}
                    </p>
                    <p
                      dir="rtl"
                      lang="ar"
                      className={`font-arabic mx-auto mt-4 max-w-2xl leading-relaxed text-[#1C1917] dark:text-[#F5F3EF] ${
                        exitingCard.term.arabic.length > 130
                          ? 'text-right text-base font-medium sm:text-lg'
                          : exitingCard.term.arabic.length > 55
                            ? 'text-center text-xl font-semibold sm:text-2xl'
                            : 'text-center text-2xl font-semibold sm:text-3xl'
                      }`}
                    >
                      {exitingCard.term.arabic}
                    </p>
                  </div>
                ) : (
                  <div className="my-auto py-6 text-center">
                    <h2
                      dir="ltr"
                      lang="en"
                      className={`font-display mx-auto max-w-3xl font-semibold leading-tight tracking-tight text-[#1C1917] dark:text-[#F5F3EF] ${
                        exitingCard.term.english.length > 52
                          ? 'text-xl sm:text-3xl'
                          : exitingCard.term.english.length > 28
                            ? 'text-2xl sm:text-4xl'
                            : 'text-3xl sm:text-5xl'
                      }`}
                    >
                      {exitingCard.term.english}
                    </h2>
                  </div>
                )}

                <div className="h-6" />
              </div>
            </div>
          </div>
        )}

        {/* Active Interactive 3D Card Container (Keyed per card transition so new cards always start cleanly on Front Face) */}
        <div
          key={`${currentTerm.id}-${slideState.nonce}`}
          className={`flashcard-stage-interactive relative z-10 ${enterAnimClass}`}
        >
          {/* Tactile hover elevation lift + live touch drag tilt wrapper */}
          <div
            style={{
              transform:
                dragOffsetX !== 0
                  ? `translateX(${dragOffsetX}px) rotateZ(${dragTilt}deg)`
                  : undefined,
            }}
            className="transition-transform duration-200 ease-out hover:-translate-y-1 active:scale-[0.994]"
          >
            {/* Perspective 3D Scene */}
            <article
              aria-label="Theology flashcard"
              data-flipped={isRevealed ? 'true' : 'false'}
              onTouchStart={handleTouchStart}
              onTouchMove={handleTouchMove}
              onTouchEnd={handleTouchEnd}
              onTouchCancel={handleTouchCancel}
              onClick={handleCardSurfaceClick}
              className="flashcard-scene cursor-pointer select-none"
            >
              {/* 3D Flipper Inner (CSS Grid overlap keeps Front & Back equal height with zero clipping) */}
              <div
                className={`flashcard-3d-inner grid grid-cols-1 grid-rows-1 ${
                  isRevealed ? 'is-flipped' : ''
                }`}
              >
                {/* ================= FRONT FACE (English Term + Phonetic + Audio Controls) ================= */}
                <div
                  aria-hidden={isRevealed}
                  data-card-face="front"
                  className={`flashcard-face manuscript-folio manuscript-folio-interactive relative flex min-h-[290px] flex-col overflow-hidden rounded-2xl border border-[#D8C59B]/75 bg-[#FFFDF9]/82 backdrop-blur-xl dark:border-amber-400/20 dark:bg-[#15181E]/78 sm:min-h-[380px] ${
                    isRevealed ? 'pointer-events-none' : 'pointer-events-auto'
                  }`}
                >
                  <ManuscriptCorners />
                  {renderProgressAndBanner(safeIndex, orderedTerms.length)}

                  <div className="flex flex-1 flex-col justify-between px-4 py-4 sm:px-9 sm:py-7">
                    {/* Front Header Metadata: Sheet Badge · Entry · Card Index */}
                    <div className="flex flex-wrap items-center justify-between gap-2 sm:gap-3">
                      <div className="flex items-center gap-2 text-xs font-medium text-[#57534E] dark:text-[#9CA3AF] sm:text-sm">
                        <span className="font-semibold text-[#7F1D1D] dark:text-[#D4AF37]">
                          {getLocalizedSheetLabel(currentTerm.sheet, lang)}
                        </span>
                        <span aria-hidden="true" className="text-[#C7B899] dark:text-amber-500/35">
                          ·
                        </span>
                        <span className="tabular-nums">
                          {t.entryLabel(String(currentTerm.sheetIndex).padStart(2, '0'))}
                        </span>
                        <span aria-hidden="true" className="text-[#C7B899] dark:text-amber-500/35">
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

                    {/* Center Stage: Classic Serif English Term + Phonetic Guide + Audio Buttons */}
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

                      {/* Phonetic Pronunciation Guide */}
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

                      {/* Audio Playback Controls (Desktop interior; mobile uses one-handed thumb dock directly below card) */}
                      <div className="mt-6 hidden flex-wrap items-center justify-center gap-2.5 md:flex sm:gap-3">
                        <button
                          type="button"
                          onClick={() => speakCurrentTerm(1.0)}
                          aria-label={`Pronounce ${currentTerm.english} at normal speed`}
                          className={`inline-flex min-h-[46px] shrink-0 items-center gap-2 whitespace-nowrap rounded-xl border px-4 py-2 text-sm font-medium transition-all duration-150 active:scale-[0.96] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#9A6B1E] dark:focus-visible:outline-[#D4AF37] sm:min-h-10 sm:rounded-lg ${
                            speakingRate === 1.0
                              ? 'border-[#9A6B1E] bg-[#FBF4E2] text-[#7F1D1D] ring-2 ring-[#9A6B1E]/25 dark:border-[#D4AF37] dark:bg-[#D4AF37]/18 dark:text-[#FDE68A] dark:ring-[#D4AF37]/25'
                              : 'border-[#E6DEC8] bg-[#F7F3EA]/80 text-[#1C1917] hover:border-[#9A6B1E]/55 hover:bg-[#EFE8D8] dark:border-amber-500/15 dark:bg-[#101318] dark:text-[#F5F3EF] dark:hover:border-amber-400/40 dark:hover:bg-[#1C2029]'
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
                          onClick={() => speakCurrentTerm(0.65)}
                          aria-label={`Pronounce ${currentTerm.english} slowly at 0.65x`}
                          className={`inline-flex min-h-[46px] shrink-0 items-center gap-2 whitespace-nowrap rounded-xl border px-4 py-2 text-sm font-medium transition-all duration-200 active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#9A6B1E] dark:focus-visible:outline-[#D4AF37] sm:min-h-10 sm:rounded-lg ${
                            speakingRate === 0.65
                              ? 'border-[#9A6B1E] bg-[#FBF4E2] text-[#7F1D1D] ring-2 ring-[#9A6B1E]/25 dark:border-[#D4AF37] dark:bg-[#D4AF37]/18 dark:text-[#FDE68A] dark:ring-[#D4AF37]/25'
                              : 'border-[#E6DEC8] bg-[#F7F3EA]/80 text-[#57534E] hover:border-[#9A6B1E]/55 hover:bg-[#EFE8D8] hover:text-[#1C1917] dark:border-amber-500/15 dark:bg-[#101318] dark:text-[#D6D3CD] dark:hover:border-amber-400/40 dark:hover:bg-[#1C2029]'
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
                          aria-pressed={repeatTwice}
                          onClick={onToggleRepeat}
                          className={`inline-flex min-h-[46px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl border px-3.5 py-2 text-sm font-medium transition-all duration-200 active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#9A6B1E] dark:focus-visible:outline-[#D4AF37] sm:min-h-10 sm:rounded-lg ${
                            repeatTwice
                              ? 'border-[#9A6B1E]/55 bg-[#FBF4E2] text-[#7F1D1D] dark:border-[#D4AF37]/45 dark:bg-[#D4AF37]/15 dark:text-[#FBBF24]'
                              : 'border-[#E6DEC8] bg-[#F7F3EA]/80 text-[#57534E] hover:border-[#9A6B1E]/55 hover:bg-[#EFE8D8] hover:text-[#1C1917] dark:border-amber-500/15 dark:bg-[#101318] dark:text-[#D6D3CD] dark:hover:border-amber-400/40 dark:hover:bg-[#1C2029]'
                          }`}
                        >
                          <Repeat className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>{t.repeatTwice}</span>
                        </button>
                      </div>
                    </div>

                    {/* Front Bottom Flip Cue */}
                    <div className="border-t border-[#E6DEC8] pt-3.5 text-center dark:border-amber-500/15">
                      <button
                        type="button"
                        onClick={toggleReveal}
                        className="inline-flex min-h-[44px] items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold text-[#7F1D1D] transition-all duration-200 hover:bg-[#F4EEE1] hover:text-[#9A6B1E] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#9A6B1E] dark:text-[#FBBF24] dark:hover:bg-[#1C2029] dark:hover:text-[#FDE68A] sm:min-h-9 sm:rounded-lg"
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

                {/* ================= BACK FACE (rotateY 180deg — Arabic Translation + Replay + Mastered) ================= */}
                <div
                  aria-hidden={!isRevealed}
                  data-card-face="back"
                  className={`flashcard-face flashcard-face-back manuscript-folio manuscript-folio-interactive relative flex min-h-[290px] flex-col overflow-hidden rounded-2xl border border-[#D8C59B]/85 bg-gradient-to-b from-[#FFFDF9]/88 to-[#FBF6EA]/85 backdrop-blur-xl dark:border-[#D4AF37]/30 dark:bg-gradient-to-b dark:from-[#171B23]/84 dark:to-[#13161D]/82 sm:min-h-[380px] ${
                    isRevealed ? 'pointer-events-auto' : 'pointer-events-none'
                  }`}
                >
                  <ManuscriptCorners />
                  {renderProgressAndBanner(safeIndex, orderedTerms.length)}

                  <div className="flex flex-1 flex-col justify-between px-4 py-4 sm:px-9 sm:py-7">
                    {/* Back Header Row: Sheet Reference + Mark as Mastered Toggle */}
                    <div className="flex flex-wrap items-center justify-between gap-2 sm:gap-3">
                      <div className="flex items-center gap-2 text-xs font-medium text-[#57534E] dark:text-[#9CA3AF] sm:text-sm">
                        <span className="font-semibold text-[#7F1D1D] dark:text-[#D4AF37]">
                          {getLocalizedSheetLabel(currentTerm.sheet, lang)}
                        </span>
                        <span aria-hidden="true" className="text-[#C7B899] dark:text-amber-500/35">
                          ·
                        </span>
                        <span className="tabular-nums">
                          {t.entryLabel(String(currentTerm.sheetIndex).padStart(2, '0'))}
                        </span>
                        <span
                          aria-hidden="true"
                          className="hidden text-[#C7B899] dark:text-amber-500/35 sm:inline"
                        >
                          ·
                        </span>
                        <span className="hidden sm:inline">{t.arabicMeaningLabel}</span>
                      </div>

                      <button
                        type="button"
                        aria-pressed={isMastered}
                        onClick={() => onToggleMastered(currentTerm.id)}
                        className={`inline-flex min-h-10 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border px-3.5 py-1.5 text-xs font-semibold transition-all duration-200 active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#9A6B1E] dark:focus-visible:outline-[#D4AF37] sm:text-sm ${
                          isMastered
                            ? 'border-[#9A6B1E]/55 bg-[#FBF4E2] text-[#7F1D1D] dark:border-[#D4AF37]/50 dark:bg-[#D4AF37]/20 dark:text-[#FBBF24]'
                            : 'border-[#E6DEC8] bg-[#FFFDF9]/85 text-[#57534E] hover:border-[#9A6B1E]/55 hover:bg-[#F4EEE1] hover:text-[#1C1917] dark:border-amber-500/20 dark:bg-[#101318]/80 dark:text-[#D6D3CD] dark:hover:border-amber-400/40 dark:hover:bg-[#1C2029] dark:hover:text-[#F5F3EF]'
                        }`}
                      >
                        <Check className="h-4 w-4" aria-hidden="true" />
                        <span>{isMastered ? t.mastered : t.markAsMastered}</span>
                      </button>
                    </div>

                    {/* Center Stage: Subtle English Reference + Crisp Cairo Arabic Translation */}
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
                        className="mx-auto my-3.5 h-px w-16 bg-gradient-to-r from-transparent via-[#9A6B1E]/45 to-transparent dark:via-[#D4AF37]/45"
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
                    <div className="flex flex-wrap items-center justify-center gap-3 border-t border-[#E6DEC8] pt-3.5 dark:border-amber-500/15">
                      <button
                        type="button"
                        onClick={() => speakCurrentTerm(1.0)}
                        aria-label={`Replay pronunciation of ${currentTerm.english}`}
                        className={`inline-flex min-h-[46px] shrink-0 items-center gap-2 whitespace-nowrap rounded-xl border px-4 py-2 text-sm font-medium transition-all duration-200 active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#9A6B1E] dark:focus-visible:outline-[#D4AF37] sm:min-h-10 sm:rounded-lg ${
                          speakingRate === 1.0
                            ? 'border-[#9A6B1E] bg-[#FBF4E2] text-[#7F1D1D] ring-2 ring-[#9A6B1E]/25 dark:border-[#D4AF37] dark:bg-[#D4AF37]/18 dark:text-[#FDE68A] dark:ring-[#D4AF37]/25'
                            : 'border-[#E6DEC8] bg-[#FFFDF9] text-[#1C1917] hover:border-[#9A6B1E]/55 hover:bg-[#EFE8D8] dark:border-amber-500/20 dark:bg-[#101318] dark:text-[#F5F3EF] dark:hover:border-amber-400/40 dark:hover:bg-[#1C2029]'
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
                        onClick={toggleReveal}
                        className="inline-flex min-h-[46px] shrink-0 items-center gap-2 whitespace-nowrap rounded-xl border border-transparent px-4 py-2 text-sm font-medium text-[#57534E] transition-all duration-200 hover:bg-[#EFE8D8]/80 hover:text-[#1C1917] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#9A6B1E] dark:text-[#9CA3AF] dark:hover:bg-[#1C2029] dark:hover:text-[#F5F3EF] sm:min-h-10 sm:rounded-lg"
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
      </div>

      {/* Mobile One-Handed Thumb-Zone Primary Action Bar (< 768px): Prev | 1.0× | 0.65× | Flip | Next */}
      <div
        data-mobile-thumb-bar="true"
        className="mt-2 space-y-2.5 md:hidden"
      >
        <div className="grid grid-cols-5 gap-1.5 rounded-2xl border border-[#D8C59B]/75 bg-[#FFFDF9]/82 p-1.5 shadow-sm backdrop-blur-xl dark:border-amber-400/20 dark:bg-[#15181E]/78">
          <button
            type="button"
            onClick={goToPrev}
            aria-label={t.previous}
            className="flex min-h-[50px] flex-col items-center justify-center gap-0.5 rounded-xl border border-transparent bg-[#F7F3EA]/80 px-1 py-1.5 text-[#1C1917] transition-all duration-150 hover:border-[#D4AF37]/40 active:scale-[0.96] focus-visible:outline-2 focus-visible:outline-[#9A6B1E] dark:bg-[#101318]/80 dark:text-[#F5F3EF] dark:focus-visible:outline-[#D4AF37]"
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
            className={`flex min-h-[50px] flex-col items-center justify-center gap-0.5 rounded-xl border px-1 py-1.5 transition-all duration-150 active:scale-[0.96] focus-visible:outline-2 focus-visible:outline-[#9A6B1E] dark:focus-visible:outline-[#D4AF37] ${
              speakingRate === 1.0
                ? 'border-[#9A6B1E] bg-[#FBF4E2] text-[#7F1D1D] dark:border-[#D4AF37] dark:bg-[#D4AF37]/20 dark:text-[#FDE68A]'
                : 'border-transparent bg-[#F7F3EA]/80 text-[#1C1917] dark:bg-[#101318]/80 dark:text-[#F5F3EF]'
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
            className={`flex min-h-[50px] flex-col items-center justify-center gap-0.5 rounded-xl border px-1 py-1.5 transition-all duration-150 active:scale-[0.96] focus-visible:outline-2 focus-visible:outline-[#9A6B1E] dark:focus-visible:outline-[#D4AF37] ${
              speakingRate === 0.65
                ? 'border-[#9A6B1E] bg-[#FBF4E2] text-[#7F1D1D] dark:border-[#D4AF37] dark:bg-[#D4AF37]/20 dark:text-[#FDE68A]'
                : 'border-transparent bg-[#F7F3EA]/80 text-[#57534E] dark:bg-[#101318]/80 dark:text-[#D6D3CD]'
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
            className="flex min-h-[50px] flex-col items-center justify-center gap-0.5 rounded-xl border border-[#9A6B1E]/35 bg-[#FBF4E2]/90 px-1 py-1.5 text-[#7F1D1D] transition-all duration-150 active:scale-[0.96] focus-visible:outline-2 focus-visible:outline-[#9A6B1E] dark:border-[#D4AF37]/35 dark:bg-[#D4AF37]/16 dark:text-[#FDE68A] dark:focus-visible:outline-[#D4AF37]"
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
            className="flex min-h-[50px] flex-col items-center justify-center gap-0.5 rounded-xl border border-transparent bg-[#F7F3EA]/80 px-1 py-1.5 text-[#1C1917] transition-all duration-150 hover:border-[#D4AF37]/40 active:scale-[0.96] focus-visible:outline-2 focus-visible:outline-[#9A6B1E] dark:bg-[#101318]/80 dark:text-[#F5F3EF] dark:focus-visible:outline-[#D4AF37]"
          >
            {isRtl ? (
              <ChevronLeft className="h-4 w-4 text-[#9A6B1E] dark:text-[#D4AF37]" aria-hidden="true" />
            ) : (
              <ChevronRight className="h-4 w-4 text-[#9A6B1E] dark:text-[#D4AF37]" aria-hidden="true" />
            )}
            <span className="truncate text-[10px] font-semibold leading-none">{t.next}</span>
          </button>
        </div>

        {/* Compact Mobile Counter + Arabic Aid Toggle + Swipe Hint */}
        <div
          data-mobile-swipe-hint="true"
          className="flex items-center justify-between px-1 text-xs text-[#78716C] dark:text-[#9CA3AF]"
        >
          <span className="inline-flex items-center gap-1.5">
            <ArrowLeftRight
              className="h-3.5 w-3.5 text-[#9A6B1E]/80 dark:text-[#D4AF37]/80"
              aria-hidden="true"
            />
            <span className="tabular-nums font-semibold text-[#1C1917] dark:text-[#F5F3EF]">
              {formatCardIndex(safeIndex, orderedTerms.length)}
            </span>
            <span className="hidden xs:inline">· {t.mobileSwipeHint}</span>
          </span>

          <button
            type="button"
            onClick={() => setShowArabicPronunciation((prev) => !prev)}
            className="min-h-[36px] font-medium underline decoration-[#D8CCB0] underline-offset-4 transition-colors duration-150 hover:text-[#9A6B1E] active:scale-[0.96] dark:decoration-amber-500/30 dark:hover:text-[#D4AF37]"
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
          className="inline-flex min-h-10 shrink-0 items-center gap-2 whitespace-nowrap rounded-lg border border-[#D8C59B]/75 bg-[#FFFDF9]/80 px-4 py-2 text-sm font-medium text-[#1C1917] backdrop-blur-md transition-all duration-150 hover:border-[#D4AF37]/60 hover:bg-[#F4EEE1] active:scale-[0.96] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#9A6B1E] dark:border-amber-400/20 dark:bg-[#15181E]/75 dark:text-[#F5F3EF] dark:hover:border-amber-400/35 dark:hover:bg-[#1C2029]"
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
          <span aria-hidden="true" className="text-[#C7B899] dark:text-amber-500/35">
            ·
          </span>
          <button
            type="button"
            onClick={() => setShowArabicPronunciation((prev) => !prev)}
            className="min-h-[36px] underline decoration-[#D8CCB0] underline-offset-4 transition-colors duration-200 hover:text-[#9A6B1E] dark:decoration-amber-500/30 dark:hover:text-[#D4AF37]"
          >
            {showArabicPronunciation ? t.hideArabicAid : t.showArabicAid}
          </button>
        </div>

        <button
          type="button"
          onClick={goToNext}
          className="inline-flex min-h-10 shrink-0 items-center gap-2 whitespace-nowrap rounded-lg border border-[#D8C59B]/75 bg-[#FFFDF9]/80 px-4 py-2 text-sm font-medium text-[#1C1917] backdrop-blur-md transition-all duration-150 hover:border-[#D4AF37]/60 hover:bg-[#F4EEE1] active:scale-[0.96] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#9A6B1E] dark:border-amber-400/20 dark:bg-[#15181E]/75 dark:text-[#F5F3EF] dark:hover:border-amber-400/35 dark:hover:bg-[#1C2029]"
        >
          <span>{t.next}</span>
          {isRtl ? (
            <ChevronLeft className="h-4 w-4" aria-hidden="true" />
          ) : (
            <ChevronRight className="h-4 w-4" aria-hidden="true" />
          )}
        </button>
      </div>

      {/* Subtle Low-Contrast Desktop Keyboard Shortcut Pill Bar (>= 768px) */}
      <div
        data-desktop-shortcuts-bar="true"
        className="mt-4 hidden items-center justify-center md:flex"
      >
        <div className="inline-flex items-center gap-3 rounded-full border border-[#E6DEC8]/90 bg-[#FFFDF9]/70 px-4 py-1.5 text-xs text-[#78716C] dark:border-amber-500/15 dark:bg-[#15181E]/70 dark:text-[#9CA3AF]">
          <span className="inline-flex items-center gap-1.5">
            <kbd
              dir="ltr"
              className="rounded border border-[#DFD3B6] bg-[#F7F3EA] px-1.5 py-0.5 font-sans text-[11px] font-semibold text-[#57534E] dark:border-amber-500/20 dark:bg-[#0D0F12] dark:text-[#D6D3CD]"
            >
              {t.shortcutSpaceKey}
            </kbd>
            <span>{t.shortcutSpaceAction}</span>
          </span>
          <span aria-hidden="true" className="text-[#D8CCB0] dark:text-amber-500/25">
            •
          </span>
          <span className="inline-flex items-center gap-1.5">
            <kbd
              dir="ltr"
              className="rounded border border-[#DFD3B6] bg-[#F7F3EA] px-1.5 py-0.5 font-sans text-[11px] font-semibold text-[#57534E] dark:border-amber-500/20 dark:bg-[#0D0F12] dark:text-[#D6D3CD]"
            >
              {t.shortcutEnterKey}
            </kbd>
            <span>{t.shortcutEnterAction}</span>
          </span>
          <span aria-hidden="true" className="text-[#D8CCB0] dark:text-amber-500/25">
            •
          </span>
          <span className="inline-flex items-center gap-1.5">
            <kbd
              dir="ltr"
              className="rounded border border-[#DFD3B6] bg-[#F7F3EA] px-1.5 py-0.5 font-sans text-[11px] font-semibold text-[#57534E] dark:border-amber-500/20 dark:bg-[#0D0F12] dark:text-[#D6D3CD]"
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
