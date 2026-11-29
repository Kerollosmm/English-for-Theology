import { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Eye,
  Timer,
  Turtle,
  Volume2,
  XCircle,
} from 'lucide-react';
import type { TermEntry } from '../../data/terminologyTypes';
import {
  buildSniperRound,
  calculateSniperSpeedBonus,
  SNIPER_DURATION_SEC,
  type SniperRound,
} from '../../utils/smartMemorizeLogic';
import { speechEngine, type VoiceAccent } from '../../utils/speechEngine';
import type { UiDictionary, UiLanguage } from '../../utils/i18n';

interface AudioSniperGameProps {
  pool: readonly TermEntry[];
  allTerms: readonly TermEntry[];
  accent: VoiceAccent;
  voiceURI: string | null;
  repeatTwice: boolean;
  lang: UiLanguage;
  dict: UiDictionary;
  disabled: boolean;
  onCorrectHit: (term: TermEntry, baseXp: number, speedBonusXp: number) => number;
  onWrongHit: () => void;
}

const OPTION_LABELS = ['A', 'B', 'C', 'D'] as const;

export function AudioSniperGame({
  pool,
  allTerms,
  accent,
  voiceURI,
  repeatTwice,
  lang,
  dict,
  disabled,
  onCorrectHit,
  onWrongHit,
}: AudioSniperGameProps) {
  const t = dict.smartMemorize;
  const seenIdsRef = useRef<Set<string>>(new Set());
  const [round, setRound] = useState<SniperRound | null>(() =>
    buildSniperRound(pool, allTerms)
  );
  const [remainingMs, setRemainingMs] = useState<number>(SNIPER_DURATION_SEC * 1000);
  const [peeked, setPeeked] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [timedOut, setTimedOut] = useState(false);
  const [lastEarned, setLastEarned] = useState<{ xp: number; bonus: number } | null>(null);
  const [shaking, setShaking] = useState(false);
  const [speakingRate, setSpeakingRate] = useState<1.0 | 0.7 | null>(null);

  const speakTarget = useCallback(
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

  const loadNextRound = useCallback(
    (resetSeen = false) => {
      speechEngine.cancel();
      setSpeakingRate(null);
      if (resetSeen) {
        seenIdsRef.current = new Set();
      }
      const next = buildSniperRound(pool, allTerms, seenIdsRef.current);
      if (next) {
        seenIdsRef.current.add(next.term.id);
        if (seenIdsRef.current.size >= pool.length) {
          seenIdsRef.current = new Set([next.term.id]);
        }
      }
      setRound(next);
      setRemainingMs(SNIPER_DURATION_SEC * 1000);
      setPeeked(false);
      setSelectedId(null);
      setTimedOut(false);
      setLastEarned(null);
      setShaking(false);
    },
    [pool, allTerms]
  );

  // Reset when active sheet pool changes
  useEffect(() => {
    loadNextRound(true);
  }, [pool]);

  // Auto-speak English term immediately when a new round starts (post Start Game click)
  useEffect(() => {
    if (!round || disabled) return;
    speakTarget(round.term, 1.0);
  }, [round?.term.id, disabled, speakTarget]);

  const isResolved = selectedId !== null || timedOut;

  // 10-second live countdown timer
  useEffect(() => {
    if (!round || isResolved || disabled) return;

    const interval = window.setInterval(() => {
      setRemainingMs((prev) => {
        if (prev <= 100) {
          window.clearInterval(interval);
          return 0;
        }
        return prev - 100;
      });
    }, 100);

    return () => window.clearInterval(interval);
  }, [round, isResolved, disabled]);

  // Handle timer expiration cleanly
  useEffect(() => {
    if (remainingMs === 0 && !isResolved && !disabled && round) {
      setTimedOut(true);
      setShaking(true);
      onWrongHit();
      window.setTimeout(() => setShaking(false), 450);
    }
  }, [remainingMs, isResolved, disabled, round, onWrongHit]);

  const handleSelectOption = (optionId: string) => {
    if (!round || isResolved || disabled) return;
    setSelectedId(optionId);

    if (optionId === round.correctId) {
      const bonus = peeked
        ? 0
        : calculateSniperSpeedBonus(remainingMs / 1000);
      const earned = onCorrectHit(round.term, 20, bonus);
      setLastEarned({ xp: earned, bonus });
    } else {
      setShaking(true);
      onWrongHit();
      window.setTimeout(() => setShaking(false), 450);
    }
  };

  if (!round) {
    return (
      <div className="rounded-2xl border border-[#E2E6EC] bg-white p-10 text-center text-sm text-[#4B5563] dark:border-[#232D3F] dark:bg-[#131A26] dark:text-[#9CA3AF]">
        {t.emptyPool}
      </div>
    );
  }

  const timePct = Math.max(0, Math.min(100, (remainingMs / (SNIPER_DURATION_SEC * 1000)) * 100));
  const timeSecDisplay = (remainingMs / 1000).toFixed(1);
  const timerColor =
    remainingMs <= 2500
      ? 'bg-[#DC2626] dark:bg-[#F87171]'
      : remainingMs <= 4500
        ? 'bg-[#D97706] dark:bg-[#FBBF24]'
        : 'bg-[#1E3A8A] dark:bg-[#60A5FA]';

  const isHit = selectedId === round.correctId;
  const NextArrow = lang === 'ar' ? ArrowLeft : ArrowRight;

  return (
    <article
      className={`overflow-hidden rounded-2xl border border-[#E2E6EC] bg-white shadow-xs transition-colors dark:border-[#232D3F] dark:bg-[#131A26] ${
        shaking ? 'animate-sm-shake' : ''
      }`}
    >
      {/* 10-Second Countdown Bar */}
      <div
        role="progressbar"
        aria-label="Countdown timer"
        aria-valuenow={Math.round(timePct)}
        aria-valuemin={0}
        aria-valuemax={100}
        className="h-1.5 w-full bg-[#E2E6EC]/70 dark:bg-[#1E293B]"
      >
        <div
          className={`h-full transition-[width,background-color] duration-100 ease-linear ${timerColor}`}
          style={{ width: `${timePct}%` }}
        />
      </div>

      <div className="p-5 sm:p-8">
        {/* Top Row: Sheet Ref + Live Timer */}
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-medium text-[#4B5563] dark:text-[#9CA3AF] sm:text-sm">
          <span>
            {t.gameSniper} · {lang === 'ar' ? `شيت ${round.term.sheet}` : `Sheet ${round.term.sheet}`}
          </span>
          <span
            className={`inline-flex items-center gap-1.5 tabular-nums font-semibold ${
              remainingMs <= 2500
                ? 'text-[#DC2626] dark:text-[#F87171]'
                : remainingMs <= 4500
                  ? 'text-[#B45309] dark:text-[#FBBF24]'
                  : 'text-[#1E3A8A] dark:text-[#60A5FA]'
            }`}
          >
            <Timer className="h-4 w-4" aria-hidden="true" />
            <span>{t.sniperTimeLeft(timeSecDisplay)}</span>
          </span>
        </div>

        {/* Center Audio Prompt */}
        <div className="mt-5 text-center">
          <p className="text-xs font-medium text-[#6B7280] dark:text-[#9CA3AF] sm:text-sm">
            {t.sniperListenPrompt}
          </p>

          {/* English Term (Hidden until Peeked or Resolved) */}
          <div className="mt-4 flex min-h-[56px] flex-col items-center justify-center">
            {peeked || isResolved ? (
              <h2
                dir="ltr"
                lang="en"
                className={`font-display max-w-2xl font-semibold text-[#111827] dark:text-[#F9FAFB] ${
                  round.term.english.length > 44
                    ? 'text-xl sm:text-2xl'
                    : 'text-2xl sm:text-4xl'
                }`}
              >
                {round.term.english}
              </h2>
            ) : (
              <div
                className={`inline-flex items-center gap-2 rounded-xl border border-dashed px-5 py-2.5 text-sm font-medium transition-colors ${
                  speakingRate !== null
                    ? 'border-[#1E3A8A]/60 bg-[#EFF6FF] text-[#1E3A8A] dark:border-[#60A5FA]/60 dark:bg-[#1E3A8A]/25 dark:text-[#BFDBFE]'
                    : 'border-[#CBD5E1] bg-[#F8FAFC] text-[#4B5563] dark:border-[#334155] dark:bg-[#0F172A] dark:text-[#9CA3AF]'
                }`}
              >
                <Volume2
                  className={`h-4 w-4 text-[#1E3A8A] dark:text-[#60A5FA] ${
                    speakingRate !== null ? 'animate-speaker-pulse' : ''
                  }`}
                  aria-hidden="true"
                />
                <span>• • • • • •</span>
              </div>
            )}
          </div>

          {/* Audio + Peek Controls */}
          <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5">
            <button
              type="button"
              onClick={() => speakTarget(round.term, 1.0)}
              className={`inline-flex min-h-[48px] items-center gap-2 rounded-xl bg-[#1E3A8A] px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#1E40AF] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E3A8A] dark:bg-[#2563EB] dark:hover:bg-[#1D4ED8] sm:min-h-10 sm:rounded-lg sm:px-4 sm:py-2 ${
                speakingRate === 1.0 ? 'ring-2 ring-[#1E3A8A]/40 dark:ring-[#60A5FA]/50' : ''
              }`}
            >
              <Volume2
                className={`h-4 w-4 ${speakingRate === 1.0 ? 'animate-speaker-pulse' : ''}`}
                aria-hidden="true"
              />
              <span>{t.sniperReplay}</span>
            </button>

            <button
              type="button"
              onClick={() => speakTarget(round.term, 0.7)}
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
              <span>{t.sniperSlow}</span>
            </button>

            <button
              type="button"
              disabled={peeked || isResolved}
              onClick={() => setPeeked(true)}
              className="inline-flex min-h-[48px] items-center gap-1.5 rounded-xl border border-[#E2E6EC] bg-white px-4 py-2.5 text-sm font-medium text-[#4B5563] transition-colors hover:bg-[#F1F5F9] disabled:cursor-not-allowed disabled:opacity-50 dark:border-[#232D3F] dark:bg-[#131A26] dark:text-[#9CA3AF] dark:hover:bg-[#1C2536] sm:min-h-10 sm:rounded-lg sm:px-3.5 sm:py-2"
            >
              <Eye className="h-4 w-4" aria-hidden="true" />
              <span>{peeked ? t.sniperPeekUsed : t.sniperPeek}</span>
            </button>
          </div>
        </div>

        {/* 4 Arabic Translation Cards */}
        <div className="mt-7 grid grid-cols-1 gap-3.5 sm:grid-cols-2">
          {round.options.map((option, idx) => {
            const isCorrectOption = option.id === round.correctId;
            const isPicked = selectedId === option.id;

            let cardClasses =
              'border-[#E2E6EC] bg-white text-[#111827] hover:border-[#1E3A8A]/60 hover:bg-[#F8FAFC] dark:border-[#232D3F] dark:bg-[#0F172A] dark:text-[#F3F4F6] dark:hover:border-[#60A5FA]/60 dark:hover:bg-[#182234]';

            if (isResolved) {
              if (isCorrectOption) {
                cardClasses =
                  'border-[#059669] bg-[#ECFDF5] text-[#065F46] dark:border-[#34D399] dark:bg-[#064E3B]/35 dark:text-[#A7F3D0]';
              } else if (isPicked) {
                cardClasses =
                  'border-[#DC2626] bg-[#FEF2F2] text-[#991B1B] dark:border-[#F87171] dark:bg-[#7F1D1D]/35 dark:text-[#FECACA]';
              } else {
                cardClasses =
                  'border-[#E2E6EC] bg-white/60 text-[#6B7280] opacity-65 dark:border-[#232D3F] dark:bg-[#0F172A]/60 dark:text-[#9CA3AF]';
              }
            }

            return (
              <button
                key={option.id}
                type="button"
                disabled={isResolved || disabled}
                onClick={() => handleSelectOption(option.id)}
                className={`flex min-h-[60px] w-full items-center gap-3 rounded-xl border p-4 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E3A8A] sm:min-h-16 ${cardClasses}`}
              >
                <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md border border-current/25 text-xs font-semibold">
                  {OPTION_LABELS[idx]}
                </span>

                <span
                  dir="rtl"
                  lang="ar"
                  className={`font-arabic min-w-0 flex-1 text-right leading-relaxed ${
                    option.arabic.length > 100
                      ? 'text-xs font-normal sm:text-sm'
                      : 'text-base font-medium'
                  }`}
                >
                  {option.arabic}
                </span>

                {isResolved && isCorrectOption && (
                  <CheckCircle2
                    className="h-5 w-5 shrink-0 text-[#059669] dark:text-[#34D399]"
                    aria-hidden="true"
                  />
                )}
                {isResolved && isPicked && !isCorrectOption && (
                  <XCircle
                    className="h-5 w-5 shrink-0 text-[#DC2626] dark:text-[#F87171]"
                    aria-hidden="true"
                  />
                )}
              </button>
            );
          })}
        </div>

        {/* Result & Next Target Strip */}
        {isResolved && !disabled && (
          <div
            aria-live="polite"
            className="mt-6 flex flex-col items-center justify-between gap-4 border-t border-[#E2E6EC] pt-5 dark:border-[#232D3F] sm:flex-row"
          >
            <div className="flex flex-wrap items-center gap-2 text-sm font-medium">
              {isHit && lastEarned ? (
                <>
                  <CheckCircle2
                    className="h-5 w-5 shrink-0 text-[#059669] dark:text-[#34D399]"
                    aria-hidden="true"
                  />
                  <span className="text-[#065F46] dark:text-[#A7F3D0]">
                    {t.sniperHitBonus(lastEarned.xp, lastEarned.bonus)}
                  </span>
                  <span aria-hidden="true" className="text-[#9CA3AF]">
                    ·
                  </span>
                  <span className="text-xs font-medium text-[#B45309] dark:text-[#FCD34D]">
                    {t.sniperMasteredNote}
                  </span>
                </>
              ) : (
                <>
                  <XCircle
                    className="h-5 w-5 shrink-0 text-[#DC2626] dark:text-[#F87171]"
                    aria-hidden="true"
                  />
                  <span className="text-[#991B1B] dark:text-[#FECACA]">
                    {timedOut ? `${t.sniperTimeUp} ` : ''}
                    {t.sniperMiss(round.term.english, round.term.arabic)}
                  </span>
                </>
              )}
            </div>

            <button
              type="button"
              onClick={() => loadNextRound(false)}
              className="inline-flex min-h-[48px] w-full shrink-0 items-center justify-center gap-2 rounded-xl bg-[#1E3A8A] px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#1E40AF] dark:bg-[#2563EB] dark:hover:bg-[#1D4ED8] sm:min-h-11 sm:w-auto sm:rounded-lg"
            >
              <span>{t.sniperNextTarget}</span>
              <NextArrow className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        )}
      </div>
    </article>
  );
}
