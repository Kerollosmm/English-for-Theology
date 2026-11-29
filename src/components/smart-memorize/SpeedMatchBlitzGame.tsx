import { useCallback, useEffect, useRef, useState } from 'react';
import {
  CheckCircle2,
  RefreshCw,
  Timer,
  Trophy,
  Volume2,
} from 'lucide-react';
import type { SheetFilter, TermEntry } from '../../data/terminologyTypes';
import {
  buildBlitzRound,
  formatStopwatchMs,
  type BlitzRound,
} from '../../utils/smartMemorizeLogic';
import { speechEngine, type VoiceAccent } from '../../utils/speechEngine';
import { soundEffects } from '../../utils/soundEffects';
import {
  getSheetRecordKey,
  type UiDictionary,
  type UiLanguage,
} from '../../utils/i18n';

interface SpeedMatchBlitzGameProps {
  pool: readonly TermEntry[];
  sheetFilter: SheetFilter;
  masteredIds: ReadonlySet<string>;
  accent: VoiceAccent;
  voiceURI: string | null;
  repeatTwice: boolean;
  lang: UiLanguage;
  dict: UiDictionary;
  disabled: boolean;
  onPairMatch: (term: TermEntry) => number;
  onPairMismatch: () => void;
}

function readBestTime(filter: SheetFilter): number | null {
  try {
    const raw = localStorage.getItem(getSheetRecordKey(filter));
    if (!raw) return null;
    const parsed = Number(raw);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
  } catch {
    return null;
  }
}

export function SpeedMatchBlitzGame({
  pool,
  sheetFilter,
  masteredIds,
  accent,
  voiceURI,
  repeatTwice,
  lang,
  dict,
  disabled,
  onPairMatch,
  onPairMismatch,
}: SpeedMatchBlitzGameProps) {
  const t = dict.smartMemorize;
  const [round, setRound] = useState<BlitzRound>(() =>
    buildBlitzRound(pool, masteredIds, 6)
  );
  const [selectedEnId, setSelectedEnId] = useState<string | null>(null);
  const [selectedArId, setSelectedArId] = useState<string | null>(null);
  const [matchedIds, setMatchedIds] = useState<Set<string>>(() => new Set());
  const [flashingMatchId, setFlashingMatchId] = useState<string | null>(null);
  const [mismatchPair, setMismatchPair] = useState<{ enId: string; arId: string } | null>(null);
  const [elapsedMs, setElapsedMs] = useState<number>(0);
  const [bestTimeMs, setBestTimeMs] = useState<number | null>(() =>
    readBestTime(sheetFilter)
  );
  const [isNewRecord, setIsNewRecord] = useState(false);
  const [roundXp, setRoundXp] = useState(0);
  const [speakingTermId, setSpeakingTermId] = useState<string | null>(null);

  const startTimestampRef = useRef<number>(Date.now());
  const masteredIdsRef = useRef(masteredIds);
  masteredIdsRef.current = masteredIds;

  const isRoundCleared =
    round.pairs.length > 0 && matchedIds.size === round.pairs.length;

  const startFreshRound = useCallback(() => {
    speechEngine.cancel();
    setSpeakingTermId(null);
    const next = buildBlitzRound(pool, masteredIdsRef.current, 6);
    setRound(next);
    setSelectedEnId(null);
    setSelectedArId(null);
    setMatchedIds(new Set());
    setFlashingMatchId(null);
    setMismatchPair(null);
    setElapsedMs(0);
    setIsNewRecord(false);
    setRoundXp(0);
    setBestTimeMs(readBestTime(sheetFilter));
    startTimestampRef.current = Date.now();
  }, [pool, sheetFilter]);

  // Reset when active sheet filter changes
  useEffect(() => {
    startFreshRound();
  }, [sheetFilter, pool]);

  // Live stopwatch ticking every 100ms while round is active
  useEffect(() => {
    if (isRoundCleared || disabled || round.pairs.length === 0) return;

    const timer = window.setInterval(() => {
      setElapsedMs(Date.now() - startTimestampRef.current);
    }, 100);

    return () => window.clearInterval(timer);
  }, [isRoundCleared, disabled, round.pairs.length]);

  const checkPair = useCallback(
    (enId: string, arId: string) => {
      if (enId === arId) {
        const matchedTerm = round.pairs.find((p) => p.id === enId);
        setFlashingMatchId(enId);
        setSelectedEnId(null);
        setSelectedArId(null);

        const earned = matchedTerm ? onPairMatch(matchedTerm) : 0;
        setRoundXp((prev) => prev + earned);

        window.setTimeout(() => {
          setFlashingMatchId(null);
          setMatchedIds((prev) => {
            const next = new Set(prev);
            next.add(enId);

            // Check if this completed the entire 6-pair round
            if (next.size === round.pairs.length) {
              const finalMs = Date.now() - startTimestampRef.current;
              setElapsedMs(finalMs);
              soundEffects.playRoundWin();

              const currentBest = readBestTime(sheetFilter);
              if (currentBest === null || finalMs < currentBest) {
                try {
                  localStorage.setItem(getSheetRecordKey(sheetFilter), String(finalMs));
                } catch {
                  // Ignore storage failure
                }
                setBestTimeMs(finalMs);
                setIsNewRecord(true);
              }
            }
            return next;
          });
        }, 300);
      } else {
        setMismatchPair({ enId, arId });
        onPairMismatch();

        window.setTimeout(() => {
          setMismatchPair(null);
          setSelectedEnId(null);
          setSelectedArId(null);
        }, 440);
      }
    },
    [round.pairs, sheetFilter, onPairMatch, onPairMismatch]
  );

  const handleClickEnglish = (term: TermEntry) => {
    if (disabled || matchedIds.has(term.id) || mismatchPair || flashingMatchId) return;
    if (selectedEnId === term.id) {
      setSelectedEnId(null);
      return;
    }
    setSelectedEnId(term.id);
    if (selectedArId) {
      checkPair(term.id, selectedArId);
    }
  };

  const handleClickArabic = (term: TermEntry) => {
    if (disabled || matchedIds.has(term.id) || mismatchPair || flashingMatchId) return;
    if (selectedArId === term.id) {
      setSelectedArId(null);
      return;
    }
    setSelectedArId(term.id);
    if (selectedEnId) {
      checkPair(selectedEnId, term.id);
    }
  };

  const handleSpeakMini = (e: React.MouseEvent, term: TermEntry) => {
    e.stopPropagation();
    speechEngine.speak({
      text: term.spokenText,
      accent,
      voiceURI,
      rate: 1.0,
      repeatTwice,
      onStart: () => setSpeakingTermId(term.id),
      onEnd: () => setSpeakingTermId((curr) => (curr === term.id ? null : curr)),
    });
  };

  if (round.pairs.length === 0) {
    return (
      <div className="rounded-2xl border border-[#E2E6EC] bg-white p-10 text-center text-sm text-[#4B5563] dark:border-[#232D3F] dark:bg-[#131A26] dark:text-[#9CA3AF]">
        {t.emptyPool}
      </div>
    );
  }

  const pairsLeft = round.pairs.length - matchedIds.size;

  return (
    <article className="overflow-hidden rounded-2xl border border-[#E2E6EC] bg-white p-5 shadow-xs dark:border-[#232D3F] dark:bg-[#131A26] sm:p-7">
      {/* Top Stopwatch, Best Record & Next Round Header */}
      <div className="flex flex-col gap-3 border-b border-[#E2E6EC] pb-4 dark:border-[#232D3F] sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="font-display text-lg font-semibold text-[#111827] dark:text-[#F3F4F6] sm:text-xl">
            {t.blitzTitle}
          </h2>
          <p className="mt-0.5 text-xs text-[#4B5563] dark:text-[#9CA3AF]">
            {t.blitzInstructions}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {/* Live Stopwatch */}
          <div className="flex items-center gap-1.5 text-xs font-medium text-[#4B5563] dark:text-[#9CA3AF]">
            <Timer className="h-4 w-4 text-[#1E3A8A] dark:text-[#60A5FA]" aria-hidden="true" />
            <span>{t.blitzTimer}:</span>
            <span className="font-mono text-sm font-semibold tabular-nums text-[#111827] dark:text-[#F9FAFB]">
              {formatStopwatchMs(elapsedMs)}
            </span>
          </div>

          <span aria-hidden="true" className="text-[#CBD5E1] dark:text-[#334155]">
            ·
          </span>

          {/* Best Record */}
          <div className="flex items-center gap-1.5 text-xs font-medium text-[#4B5563] dark:text-[#9CA3AF]">
            <Trophy className="h-4 w-4 text-[#B45309] dark:text-[#FBBF24]" aria-hidden="true" />
            <span>{t.blitzBestRecord}:</span>
            <span className="font-mono text-sm font-semibold tabular-nums text-[#111827] dark:text-[#F9FAFB]">
              {bestTimeMs !== null ? formatStopwatchMs(bestTimeMs) : t.blitzNoRecord}
            </span>
          </div>

          <button
            type="button"
            onClick={startFreshRound}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-lg border border-[#E2E6EC] bg-[#F8F9FA] px-3.5 py-2 text-xs font-medium text-[#111827] transition-colors hover:bg-[#EFF6FF] dark:border-[#232D3F] dark:bg-[#0F172A] dark:text-[#F3F4F6] dark:hover:bg-[#1E293B] sm:min-h-9 sm:px-3 sm:py-1.5"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{t.blitzNextRound}</span>
          </button>
        </div>
      </div>

      {/* Round Progress Metadata */}
      <div className="mt-3 flex items-center justify-between text-xs text-[#6B7280] dark:text-[#9CA3AF]">
        <span className="tabular-nums">
          {t.blitzPairsLeft(pairsLeft, round.pairs.length)}
        </span>
        {isNewRecord && (
          <span className="font-semibold text-[#B45309] dark:text-[#FCD34D]">
            {t.blitzNewRecord}
          </span>
        )}
      </div>

      {/* Round Cleared Celebration Banner */}
      {isRoundCleared ? (
        <div
          aria-live="polite"
          className="mt-5 rounded-2xl border border-[#059669]/35 bg-[#ECFDF5] px-6 py-8 text-center dark:border-[#34D399]/30 dark:bg-[#064E3B]/25"
        >
          <CheckCircle2
            className="mx-auto h-10 w-10 text-[#059669] dark:text-[#34D399]"
            aria-hidden="true"
          />
          <p className="mt-3 text-lg font-semibold text-[#065F46] dark:text-[#A7F3D0]">
            {t.blitzRoundCleared(formatStopwatchMs(elapsedMs), roundXp)}
          </p>
          {isNewRecord && (
            <p className="mt-1 text-sm font-medium text-[#B45309] dark:text-[#FCD34D]">
              {t.blitzNewRecord}
            </p>
          )}
          <button
            type="button"
            onClick={startFreshRound}
            className="mt-5 inline-flex min-h-[48px] items-center gap-2 rounded-xl bg-[#1E3A8A] px-6 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#1E40AF] dark:bg-[#2563EB] dark:hover:bg-[#1D4ED8] sm:min-h-11 sm:rounded-lg sm:px-5"
          >
            <RefreshCw className="h-4 w-4" aria-hidden="true" />
            <span>{t.blitzNextRound}</span>
          </button>
        </div>
      ) : (
        /* Two-Column Pairing Arena (English LTR left + Arabic RTL right) */
        <div
          dir="ltr"
          className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-2 md:gap-5"
        >
          {/* Left Column: 6 English Cards with Mini Speaker Icons */}
          <div className="space-y-3">
            <p
              dir={lang === 'ar' ? 'rtl' : 'ltr'}
              className="text-xs font-semibold text-[#4B5563] dark:text-[#9CA3AF]"
            >
              {t.blitzEnglishCol}
            </p>

            {round.englishColumn.map((term) => {
              const isMatched = matchedIds.has(term.id);
              const isFlashing = flashingMatchId === term.id;
              const isMismatch = mismatchPair?.enId === term.id;
              const isSelected = selectedEnId === term.id;
              const isSpeaking = speakingTermId === term.id;

              if (isMatched) {
                return (
                  <div
                    key={`en-${term.id}`}
                    aria-hidden="true"
                    className="flex min-h-[56px] items-center justify-center rounded-xl border border-dashed border-[#059669]/25 bg-[#ECFDF5]/40 text-xs font-medium text-[#059669]/70 transition-all dark:border-[#34D399]/20 dark:bg-[#064E3B]/10 dark:text-[#34D399]/60"
                  >
                    <CheckCircle2 className="h-4 w-4" />
                  </div>
                );
              }

              let cls =
                'border-[#E2E6EC] bg-white text-[#111827] hover:border-[#1E3A8A]/50 hover:bg-[#F8FAFC] dark:border-[#232D3F] dark:bg-[#0F172A] dark:text-[#F3F4F6] dark:hover:border-[#60A5FA]/50 dark:hover:bg-[#182234]';
              if (isFlashing) {
                cls =
                  'border-[#059669] bg-[#ECFDF5] text-[#065F46] dark:border-[#34D399] dark:bg-[#064E3B]/45 dark:text-[#A7F3D0]';
              } else if (isMismatch) {
                cls =
                  'animate-sm-shake border-[#DC2626] bg-[#FEF2F2] text-[#991B1B] dark:border-[#F87171] dark:bg-[#7F1D1D]/45 dark:text-[#FECACA]';
              } else if (isSelected) {
                cls =
                  'border-[#1E3A8A] bg-[#EFF6FF] text-[#1E3A8A] ring-2 ring-[#1E3A8A]/20 dark:border-[#60A5FA] dark:bg-[#1E3A8A]/30 dark:text-[#BFDBFE] dark:ring-[#60A5FA]/20';
              }

              return (
                <div
                  key={`en-${term.id}`}
                  className={`flex min-h-[56px] items-center justify-between gap-2.5 rounded-xl border px-4 py-3 transition-all ${cls}`}
                >
                  <button
                    type="button"
                    disabled={disabled}
                    onClick={() => handleClickEnglish(term)}
                    className="font-display min-w-0 flex-1 text-left text-sm font-semibold leading-snug focus-visible:outline-none sm:text-base"
                  >
                    {term.english}
                  </button>
                  <button
                    type="button"
                    onClick={(e) => handleSpeakMini(e, term)}
                    aria-label={`Pronounce ${term.english}`}
                    className={`inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-lg border border-current/15 bg-white/70 text-[#1E3A8A] transition-colors hover:bg-[#EFF6FF] dark:bg-[#131A26]/70 dark:text-[#93C5FD] dark:hover:bg-[#1E293B] sm:h-9 sm:w-9 sm:min-h-0 sm:min-w-0 ${
                      isSpeaking ? 'ring-2 ring-[#1E3A8A]/35 dark:ring-[#60A5FA]/45' : ''
                    }`}
                  >
                    <Volume2
                      className={`h-4 w-4 sm:h-3.5 sm:w-3.5 ${isSpeaking ? 'animate-speaker-pulse' : ''}`}
                      aria-hidden="true"
                    />
                  </button>
                </div>
              );
            })}
          </div>

          {/* Right Column: 6 Shuffled Arabic Cards */}
          <div className="space-y-3">
            <p
              dir={lang === 'ar' ? 'rtl' : 'ltr'}
              className="text-xs font-semibold text-[#4B5563] dark:text-[#9CA3AF]"
            >
              {t.blitzArabicCol}
            </p>

            {round.arabicColumn.map((term) => {
              const isMatched = matchedIds.has(term.id);
              const isFlashing = flashingMatchId === term.id;
              const isMismatch = mismatchPair?.arId === term.id;
              const isSelected = selectedArId === term.id;

              if (isMatched) {
                return (
                  <div
                    key={`ar-${term.id}`}
                    aria-hidden="true"
                    className="flex min-h-[56px] items-center justify-center rounded-xl border border-dashed border-[#059669]/25 bg-[#ECFDF5]/40 text-xs font-medium text-[#059669]/70 transition-all dark:border-[#34D399]/20 dark:bg-[#064E3B]/10 dark:text-[#34D399]/60"
                  >
                    <CheckCircle2 className="h-4 w-4" />
                  </div>
                );
              }

              let cls =
                'border-[#E2E6EC] bg-white text-[#111827] hover:border-[#1E3A8A]/50 hover:bg-[#F8FAFC] dark:border-[#232D3F] dark:bg-[#0F172A] dark:text-[#F3F4F6] dark:hover:border-[#60A5FA]/50 dark:hover:bg-[#182234]';
              if (isFlashing) {
                cls =
                  'border-[#059669] bg-[#ECFDF5] text-[#065F46] dark:border-[#34D399] dark:bg-[#064E3B]/45 dark:text-[#A7F3D0]';
              } else if (isMismatch) {
                cls =
                  'animate-sm-shake border-[#DC2626] bg-[#FEF2F2] text-[#991B1B] dark:border-[#F87171] dark:bg-[#7F1D1D]/45 dark:text-[#FECACA]';
              } else if (isSelected) {
                cls =
                  'border-[#1E3A8A] bg-[#EFF6FF] text-[#1E3A8A] ring-2 ring-[#1E3A8A]/20 dark:border-[#60A5FA] dark:bg-[#1E3A8A]/30 dark:text-[#BFDBFE] dark:ring-[#60A5FA]/20';
              }

              return (
                <button
                  key={`ar-${term.id}`}
                  type="button"
                  disabled={disabled}
                  onClick={() => handleClickArabic(term)}
                  dir="rtl"
                  lang="ar"
                  className={`font-arabic flex min-h-[56px] w-full items-center justify-start rounded-xl border px-4 py-3 text-right leading-snug transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E3A8A] ${
                    term.arabic.length > 90 ? 'text-xs sm:text-sm' : 'text-sm font-medium sm:text-base'
                  } ${cls}`}
                >
                  {term.arabic}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </article>
  );
}
