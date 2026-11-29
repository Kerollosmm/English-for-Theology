import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  ChevronLeft,
  ChevronRight,
  Eye,
  EyeOff,
  Pause,
  Play,
  RotateCcw,
  Shuffle,
  Square,
  Turtle,
  Volume2,
} from 'lucide-react';
import type { TermEntry } from '../data/terminology';
import {
  classifyHorizontalSwipe,
  formatCardIndex,
  shuffleArray,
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

interface FlashcardViewProps {
  terms: TermEntry[];
  masteredIds: ReadonlySet<string>;
  onToggleMastered: (id: string) => void;
  accent: VoiceAccent;
  voiceURI: string | null;
  repeatTwice: boolean;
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
  initialTermId,
  onClearInitialTerm,
  lang,
  dict,
}: FlashcardViewProps) {
  const t = dict.flashcards;
  const [isShuffled, setIsShuffled] = useState(false);
  const [deckOrder, setDeckOrder] = useState<string[]>(() => terms.map((t) => t.id));
  const [currentIndex, setCurrentIndex] = useState(0);
  const [isRevealed, setIsRevealed] = useState(false);
  const [speakingRate, setSpeakingRate] = useState<SpeechSpeed | null>(null);
  const [showArabicPronunciation, setShowArabicPronunciation] = useState(true);

  // Auto-play presentation state
  const [isAutoPlaying, setIsAutoPlaying] = useState(false);
  const [autoPlaySpeed, setAutoPlaySpeed] = useState<SpeechSpeed>(1.0);
  const [autoPlayPhase, setAutoPlayPhase] = useState<AutoPlayPhase>('idle');

  const autoPlayTimerRef = useRef<number | null>(null);
  const autoPlayRunIdRef = useRef(0);
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);
  const swipeTriggeredRef = useRef(false);
  const [dragOffsetX, setDragOffsetX] = useState(0);

  // Keep deck order synchronized whenever sheet filter changes
  useEffect(() => {
    const baseIds = terms.map((t) => t.id);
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

  // Jump to a specific term when clicked from Term Index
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
    const map = new Map(terms.map((t) => [t.id, t]));
    const resolved = deckOrder
      .map((id) => map.get(id))
      .filter((t): t is TermEntry => Boolean(t));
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

  const goToNext = useCallback(() => {
    if (orderedTerms.length === 0) return;
    if (isAutoPlaying) stopAutoPlay('idle');
    speechEngine.cancel();
    setSpeakingRate(null);
    setIsRevealed(false);
    setCurrentIndex((prev) => (prev + 1) % orderedTerms.length);
  }, [orderedTerms.length, isAutoPlaying, stopAutoPlay]);

  const goToPrev = useCallback(() => {
    if (orderedTerms.length === 0) return;
    if (isAutoPlaying) stopAutoPlay('idle');
    speechEngine.cancel();
    setSpeakingRate(null);
    setIsRevealed(false);
    setCurrentIndex((prev) => (prev - 1 + orderedTerms.length) % orderedTerms.length);
  }, [orderedTerms.length, isAutoPlaying, stopAutoPlay]);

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
      setDragOffsetX(Math.max(-28, Math.min(28, dx * 0.35)));
    }
  };

  const handleTouchEnd = (e: React.TouchEvent<HTMLElement>) => {
    if (!touchStartRef.current) return;
    const touch = e.changedTouches[0];
    const dx = touch.clientX - touchStartRef.current.x;
    const dy = touch.clientY - touchStartRef.current.y;
    touchStartRef.current = null;
    setDragOffsetX(0);

    const direction = classifyHorizontalSwipe(dx, dy, lang === 'ar', 48);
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

  // Auto-play presentation cycle effect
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

        // Brief active-recall pause before revealing Arabic translation
        autoPlayTimerRef.current = window.setTimeout(() => {
          if (autoPlayRunIdRef.current !== runId) return;
          setIsRevealed(true);
          setAutoPlayPhase('revealed');

          // Hold translation on screen proportional to Arabic text length
          const readTimeMs = Math.min(
            7000,
            Math.max(2100, currentTerm.arabic.length * 38)
          );

          autoPlayTimerRef.current = window.setTimeout(() => {
            if (autoPlayRunIdRef.current !== runId) return;
            if (safeIndex + 1 < orderedTerms.length) {
              setCurrentIndex(safeIndex + 1);
            } else {
              setIsAutoPlaying(false);
              setAutoPlayPhase('finished');
            }
          }, readTimeMs);
        }, 1250);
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
  ]);

  const handleToggleAutoPlay = () => {
    if (isAutoPlaying) {
      stopAutoPlay('idle');
      return;
    }
    if (autoPlayPhase === 'finished') {
      setCurrentIndex(0);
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

  // Keyboard shortcuts: Space (pronounce), Enter (reveal/hide), Left/Right arrows (navigate)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName?.toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select') {
        return;
      }

      if (e.code === 'Space') {
        // Only intercept spacebar if focus isn't on a button (so buttons keep native Space activation)
        if (tag === 'button') return;
        e.preventDefault();
        speakCurrentTerm(1.0);
      } else if (e.key === 'ArrowRight') {
        e.preventDefault();
        goToNext();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        goToPrev();
      } else if (e.key === 'Enter' && tag !== 'button') {
        e.preventDefault();
        toggleReveal();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [speakCurrentTerm, goToNext, goToPrev, toggleReveal]);

  if (!currentTerm) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16 text-center">
        <p className="text-base text-[#4B5563] dark:text-[#9CA3AF]">
          {t.emptySheet}
        </p>
      </div>
    );
  }

  const isMastered = masteredIds.has(currentTerm.id);
  const progressPercent = ((safeIndex + 1) / orderedTerms.length) * 100;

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
    <div className="mx-auto max-w-4xl px-4 py-3.5 sm:px-6 sm:py-6">
      {/* Top Presentation & Deck Action Row */}
      <div className="mb-3 flex flex-col gap-2.5 sm:mb-4 sm:flex-row sm:items-center sm:justify-between sm:gap-3">
        <div>
          <h1 className="font-display text-xl font-semibold tracking-tight text-[#111827] dark:text-[#F3F4F6] sm:text-3xl">
            {t.title}
          </h1>
          <p className="mt-1 hidden text-sm text-[#4B5563] dark:text-[#9CA3AF] sm:block">
            {t.subtitle}
          </p>
        </div>

        {/* Auto-Play Video Presentation Controls */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleToggleAutoPlay}
            className={`inline-flex min-h-10 shrink-0 items-center gap-2 whitespace-nowrap rounded-lg px-4 py-2 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E3A8A] ${
              isAutoPlaying
                ? 'bg-[#B45309] text-white hover:bg-[#92400E] dark:bg-[#D97706] dark:hover:bg-[#B45309]'
                : 'bg-[#1E3A8A] text-white hover:bg-[#1E40AF] dark:bg-[#2563EB] dark:hover:bg-[#1D4ED8]'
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
              className="inline-flex min-h-10 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#E2E6EC] bg-white px-3 py-2 text-sm font-medium text-[#374151] transition-colors hover:bg-[#F1F5F9] dark:border-[#232D3F] dark:bg-[#131A26] dark:text-[#D1D5DB] dark:hover:bg-[#1C2536]"
            >
              <Square className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{t.stop}</span>
            </button>
          )}

          {isAutoPlaying && (
            <button
              type="button"
              onClick={() =>
                setAutoPlaySpeed((prev) => (prev === 1.0 ? 0.7 : 1.0))
              }
              aria-label="Toggle auto-play speech speed"
              className="inline-flex min-h-10 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#E2E6EC] bg-white px-3 py-2 text-xs font-medium text-[#374151] transition-colors hover:bg-[#F1F5F9] dark:border-[#232D3F] dark:bg-[#131A26] dark:text-[#D1D5DB] dark:hover:bg-[#1C2536]"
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
            className={`inline-flex min-h-10 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border px-3 py-2 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E3A8A] ${
              isShuffled
                ? 'border-[#1E3A8A] bg-[#1E3A8A]/10 text-[#1E3A8A] dark:border-[#60A5FA] dark:bg-[#60A5FA]/15 dark:text-[#93C5FD]'
                : 'border-[#E2E6EC] bg-white text-[#374151] hover:bg-[#F1F5F9] dark:border-[#232D3F] dark:bg-[#131A26] dark:text-[#D1D5DB] dark:hover:bg-[#1C2536]'
            }`}
          >
            <Shuffle className="h-4 w-4" aria-hidden="true" />
            <span>{t.shuffle}</span>
          </button>
        </div>
      </div>

      {/* Main Flashcard Surface (Touch Swipe + Tap-to-Reveal) */}
      <article
        aria-label="Theology flashcard"
        onTouchStart={handleTouchStart}
        onTouchMove={handleTouchMove}
        onTouchEnd={handleTouchEnd}
        onTouchCancel={handleTouchCancel}
        onClick={handleCardSurfaceClick}
        style={{
          transform: dragOffsetX !== 0 ? `translateX(${dragOffsetX}px)` : undefined,
        }}
        className="cursor-pointer overflow-hidden rounded-2xl border border-[#E2E6EC] bg-white shadow-xs transition-[transform,colors] duration-150 dark:border-[#232D3F] dark:bg-[#131A26]"
      >
        {/* Deck Progress Bar */}
        <div
          role="progressbar"
          aria-label="Deck progress"
          aria-valuenow={Math.round(progressPercent)}
          aria-valuemin={0}
          aria-valuemax={100}
          className="h-1 w-full bg-[#E2E6EC]/70 dark:bg-[#1E293B]"
        >
          <div
            className="h-full bg-[#1E3A8A] transition-[width] duration-300 ease-out dark:bg-[#60A5FA]"
            style={{ width: `${progressPercent}%` }}
          />
        </div>

        {/* Auto-Play Live Banner (only when active or completed) */}
        {(isAutoPlaying || autoPlayPhase === 'finished') && (
          <div
            aria-live="polite"
            className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E2E6EC] bg-[#F8FAFC] px-6 py-2.5 text-xs font-medium text-[#1E3A8A] dark:border-[#232D3F] dark:bg-[#0F172A] dark:text-[#93C5FD]"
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
                className="inline-flex items-center gap-1 font-semibold underline underline-offset-4 hover:text-[#111827] dark:hover:text-white"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{t.replayDeck}</span>
              </button>
            ) : (
              <span className="tabular-nums text-[#4B5563] dark:text-[#9CA3AF]">
                {t.cardOf(safeIndex + 1, orderedTerms.length)}
              </span>
            )}
          </div>
        )}

        <div className="px-4 py-4 sm:px-9 sm:py-7">
          {/* Card Header Metadata (Zero-Pill Unboxed Typography) */}
          <div className="flex flex-wrap items-center justify-between gap-2 sm:gap-3">
            <div className="flex items-center gap-2 text-xs font-medium text-[#4B5563] dark:text-[#9CA3AF] sm:text-sm">
              <span>{getLocalizedSheetLabel(currentTerm.sheet, lang)}</span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">
                {t.entryLabel(String(currentTerm.sheetIndex).padStart(2, '0'))}
              </span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">
                {t.cardLabel(formatCardIndex(safeIndex, orderedTerms.length))}
              </span>
            </div>

            <button
              type="button"
              aria-pressed={isMastered}
              onClick={() => onToggleMastered(currentTerm.id)}
              className={`inline-flex min-h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E3A8A] sm:text-sm ${
                isMastered
                  ? 'border-[#B45309]/40 bg-[#FEF3C7] text-[#92400E] dark:border-[#FBBF24]/30 dark:bg-[#78350F]/30 dark:text-[#FCD34D]'
                  : 'border-[#E2E6EC] bg-transparent text-[#4B5563] hover:bg-[#F1F5F9] hover:text-[#111827] dark:border-[#232D3F] dark:text-[#9CA3AF] dark:hover:bg-[#1C2536] dark:hover:text-[#F3F4F6]'
              }`}
            >
              <Check className="h-4 w-4" aria-hidden="true" />
              <span>{isMastered ? t.mastered : t.markAsMastered}</span>
            </button>
          </div>

          {/* English Term Focal Anchor (Strictly LTR) */}
          <div className="mt-5 text-center sm:mt-6">
            <h2
              dir="ltr"
              lang="en"
              className={`font-display mx-auto max-w-3xl font-semibold leading-tight tracking-tight text-[#111827] dark:text-[#F9FAFB] ${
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

            {/* Arabic Pronunciation Aid */}
            {showArabicPronunciation && (
              <div className="mt-3">
                <p
                  dir="rtl"
                  lang="ar"
                  className="font-arabic text-sm text-[#6B7280] dark:text-[#9CA3AF]"
                >
                  {t.arabicAidPrefix} {currentTerm.arabicPhonetic}
                </p>
              </div>
            )}

            {/* Pronunciation Audio Controls: Normal (1.0x) & Slow (0.7x) */}
            <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={() => speakCurrentTerm(1.0)}
                aria-label={`Pronounce ${currentTerm.english} at normal speed`}
                className={`inline-flex min-h-[48px] shrink-0 items-center gap-2 whitespace-nowrap rounded-xl border px-5 py-2.5 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E3A8A] sm:min-h-10 sm:rounded-lg sm:px-4 sm:py-2 ${
                  speakingRate === 1.0
                    ? 'border-[#1E3A8A] bg-[#1E3A8A] text-white ring-4 ring-[#1E3A8A]/20 dark:border-[#3B82F6] dark:bg-[#3B82F6] dark:ring-[#60A5FA]/25'
                    : 'border-[#E2E6EC] bg-[#F8F9FA] text-[#111827] hover:border-[#BFDBFE] hover:bg-[#EFF6FF] dark:border-[#232D3F] dark:bg-[#0F172A] dark:text-[#F3F4F6] dark:hover:bg-[#1E293B]'
                }`}
              >
                <Volume2
                  className={`h-4 w-4 ${speakingRate === 1.0 ? 'animate-speaker-pulse' : ''}`}
                  aria-hidden="true"
                />
                <span>{speakingRate === 1.0 ? t.speakingNormal : t.listenNormal}</span>
              </button>

              <button
                type="button"
                onClick={() => speakCurrentTerm(0.7)}
                aria-label={`Pronounce ${currentTerm.english} slowly`}
                className={`inline-flex min-h-[48px] shrink-0 items-center gap-2 whitespace-nowrap rounded-xl border px-5 py-2.5 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E3A8A] sm:min-h-10 sm:rounded-lg sm:px-4 sm:py-2 ${
                  speakingRate === 0.7
                    ? 'border-[#1E3A8A] bg-[#1E3A8A] text-white ring-4 ring-[#1E3A8A]/20 dark:border-[#3B82F6] dark:bg-[#3B82F6] dark:ring-[#60A5FA]/25'
                    : 'border-[#E2E6EC] bg-[#F8F9FA] text-[#111827] hover:border-[#BFDBFE] hover:bg-[#EFF6FF] dark:border-[#232D3F] dark:bg-[#0F172A] dark:text-[#F3F4F6] dark:hover:bg-[#1E293B]'
                }`}
              >
                <Turtle
                  className={`h-4 w-4 ${speakingRate === 0.7 ? 'animate-speaker-pulse' : ''}`}
                  aria-hidden="true"
                />
                <span>{speakingRate === 0.7 ? t.speakingSlow : t.listenSlow}</span>
              </button>
            </div>
          </div>

          {/* Hairline Divider */}
          <hr className="my-4 border-[#E2E6EC] dark:border-[#232D3F] sm:my-6" />

          {/* Active Recall Arabic Translation Section */}
          <div className="flex min-h-[88px] flex-col items-center justify-center text-center sm:min-h-[104px]">
            {isRevealed ? (
              <div className="w-full space-y-5">
                <p
                  dir="rtl"
                  lang="ar"
                  className={`font-arabic mx-auto max-w-2xl leading-relaxed text-[#111827] dark:text-[#F9FAFB] ${
                    currentTerm.arabic.length > 130
                      ? 'text-right text-base font-medium sm:text-lg'
                      : currentTerm.arabic.length > 55
                        ? 'text-center text-xl font-semibold sm:text-2xl'
                        : 'text-center text-2xl font-semibold sm:text-3xl'
                  }`}
                >
                  {currentTerm.arabic}
                </p>
                <button
                  type="button"
                  onClick={toggleReveal}
                  className="inline-flex min-h-[48px] items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-medium text-[#4B5563] transition-colors hover:bg-[#F1F5F9] hover:text-[#111827] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E3A8A] dark:text-[#9CA3AF] dark:hover:bg-[#1C2536] dark:hover:text-[#F3F4F6] sm:min-h-10 sm:rounded-lg sm:px-4 sm:py-2"
                >
                  <EyeOff className="h-4 w-4" aria-hidden="true" />
                  <span>{t.hideTranslation}</span>
                </button>
              </div>
            ) : (
              <div className="space-y-3">
                <p className="text-sm text-[#6B7280] dark:text-[#9CA3AF]">
                  {t.hiddenPrompt}
                </p>
                <button
                  type="button"
                  onClick={toggleReveal}
                  className="inline-flex min-h-[48px] items-center gap-2 rounded-xl border border-[#1E3A8A]/25 bg-[#EFF6FF] px-6 py-2.5 text-sm font-semibold text-[#1E3A8A] transition-colors hover:bg-[#DBEAFE] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E3A8A] dark:border-[#60A5FA]/30 dark:bg-[#1E3A8A]/25 dark:text-[#93C5FD] dark:hover:bg-[#1E3A8A]/40 sm:min-h-11 sm:rounded-lg"
                >
                  <Eye className="h-4 w-4" aria-hidden="true" />
                  <span>{t.revealTranslation}</span>
                </button>
              </div>
            )}
          </div>
        </div>
      </article>

      {/* Card Navigation Row */}
      <div className="mt-5 flex items-center justify-between gap-2 sm:gap-4">
        <button
          type="button"
          onClick={goToPrev}
          className="inline-flex min-h-[48px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl border border-[#E2E6EC] bg-white px-4 py-2 text-sm font-medium text-[#111827] transition-colors hover:bg-[#F1F5F9] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E3A8A] dark:border-[#232D3F] dark:bg-[#131A26] dark:text-[#F3F4F6] dark:hover:bg-[#1C2536] sm:min-h-10 sm:gap-2 sm:rounded-lg"
        >
          {lang === 'ar' ? (
            <ChevronRight className="h-4 w-4" aria-hidden="true" />
          ) : (
            <ChevronLeft className="h-4 w-4" aria-hidden="true" />
          )}
          <span>{t.previous}</span>
        </button>

        <div className="flex flex-wrap items-center justify-center gap-x-2.5 gap-y-1 text-xs text-[#6B7280] dark:text-[#9CA3AF]">
          <span className="tabular-nums text-sm font-semibold text-[#111827] dark:text-[#F3F4F6]">
            {formatCardIndex(safeIndex, orderedTerms.length)}
          </span>
          <span aria-hidden="true">·</span>
          <button
            type="button"
            onClick={() => setShowArabicPronunciation((prev) => !prev)}
            className="min-h-[36px] underline decoration-[#CBD5E1] underline-offset-4 transition-colors hover:text-[#111827] dark:decoration-[#334155] dark:hover:text-[#F3F4F6]"
          >
            {showArabicPronunciation ? t.hideArabicAid : t.showArabicAid}
          </button>
        </div>

        <button
          type="button"
          onClick={goToNext}
          className="inline-flex min-h-[48px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl border border-[#E2E6EC] bg-white px-4 py-2 text-sm font-medium text-[#111827] transition-colors hover:bg-[#F1F5F9] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E3A8A] dark:border-[#232D3F] dark:bg-[#131A26] dark:text-[#F3F4F6] dark:hover:bg-[#1C2536] sm:min-h-10 sm:gap-2 sm:rounded-lg"
        >
          <span>{t.next}</span>
          {lang === 'ar' ? (
            <ChevronLeft className="h-4 w-4" aria-hidden="true" />
          ) : (
            <ChevronRight className="h-4 w-4" aria-hidden="true" />
          )}
        </button>
      </div>

      {/* Quiet Mobile Touch Gesture Hint */}
      <p className="mt-3 text-center text-xs text-[#6B7280] dark:text-[#9CA3AF] sm:hidden">
        {t.mobileSwipeHint}
      </p>

      {/* Quiet Desktop Keyboard Shortcuts Legend */}
      <p className="mt-4 hidden text-center text-xs text-[#6B7280] dark:text-[#9CA3AF] sm:block">
        {t.shortcuts}
      </p>
    </div>
  );
}
