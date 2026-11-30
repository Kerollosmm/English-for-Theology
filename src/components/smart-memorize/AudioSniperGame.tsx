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
import { AudioWaveform } from '../AudioWaveform';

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
      <div className="manuscript-folio rounded-2xl border border-[#D8C59B]/75 bg-[#FFFDF9]/80 p-10 text-center text-sm text-[#57534E] backdrop-blur-xl dark:border-amber-400/20 dark:bg-[#15181E]/75 dark:text-[#9CA3AF]">
        {t.emptyPool}
      </div>
    );
  }

  const timePct = Math.max(0, Math.min(100, (remainingMs / (SNIPER_DURATION_SEC * 1000)) * 100));
  const timeSecDisplay = (remainingMs / 1000).toFixed(1);
  const timerColor =
    remainingMs <= 2500
      ? 'bg-[#991B1B] dark:bg-[#F87171]'
      : remainingMs <= 4500
        ? 'bg-[#B45309] dark:bg-[#FBBF24]'
        : 'bg-[#9A6B1E] dark:bg-[#D4AF37]';

  const isHit = selectedId === round.correctId;
  const NextArrow = lang === 'ar' ? ArrowLeft : ArrowRight;

  return (
    <article
      className={`manuscript-folio overflow-hidden rounded-2xl border border-[#D8C59B]/75 bg-[#FFFDF9]/80 backdrop-blur-xl transition-all duration-200 dark:border-amber-400/20 dark:bg-[#15181E]/75 ${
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
        className="h-1.5 w-full bg-[#EFE8D8] dark:bg-[#1C2029]"
      >
        <div
          className={`h-full transition-[width,background-color] duration-100 ease-linear ${timerColor}`}
          style={{ width: `${timePct}%` }}
        />
      </div>

      <div className="p-5 sm:p-8">
        {/* Top Row: Sheet Ref + Live Timer */}
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-medium text-[#57534E] dark:text-[#9CA3AF] sm:text-sm">
          <span>
            {t.gameSniper} · {lang === 'ar' ? `شيت ${round.term.sheet}` : `Sheet ${round.term.sheet}`}
          </span>
          <span
            className={`inline-flex items-center gap-1.5 tabular-nums font-semibold ${
              remainingMs <= 2500
                ? 'text-[#991B1B] dark:text-[#F87171]'
                : remainingMs <= 4500
                  ? 'text-[#B45309] dark:text-[#FBBF24]'
                  : 'text-[#9A6B1E] dark:text-[#D4AF37]'
            }`}
          >
            <Timer className="h-4 w-4" aria-hidden="true" />
            <span>{t.sniperTimeLeft(timeSecDisplay)}</span>
          </span>
        </div>

        {/* Center Audio Prompt */}
        <div className="mt-5 text-center">
          <p className="text-xs font-medium text-[#78716C] dark:text-[#9CA3AF] sm:text-sm">
            {t.sniperListenPrompt}
          </p>

          {/* English Term (Hidden until Peeked or Resolved) */}
          <div className="mt-4 flex min-h-[56px] flex-col items-center justify-center">
            {peeked || isResolved ? (
              <h2
                dir="ltr"
                lang="en"
                className={`font-display max-w-2xl font-semibold text-[#1C1917] dark:text-[#F5F3EF] ${
                  round.term.english.length > 44
                    ? 'text-xl sm:text-2xl'
                    : 'text-2xl sm:text-4xl'
                }`}
              >
                {round.term.english}
              </h2>
            ) : (
              <div
                className={`inline-flex items-center gap-2.5 rounded-xl border border-dashed px-5 py-2.5 text-sm font-medium transition-colors ${
                  speakingRate !== null
                    ? 'border-[#9A6B1E]/60 bg-[#FBF4E2] text-[#9A6B1E] dark:border-[#D4AF37]/60 dark:bg-[#D4AF37]/12 dark:text-[#FDE68A]'
                    : 'border-[#D6C7A3] bg-[#F4EEE1]/70 text-[#57534E] dark:border-[#D4AF37]/25 dark:bg-[#101318] dark:text-[#9CA3AF]'
                }`}
              >
                {speakingRate !== null ? (
                  <AudioWaveform tone="gold" size="md" />
                ) : (
                  <Volume2
                    className="h-4 w-4 text-[#9A6B1E] dark:text-[#D4AF37]"
                    aria-hidden="true"
                  />
                )}
                <span>• • • • • •</span>
              </div>
            )}
          </div>

          {/* Audio + Peek Controls */}
          <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5">
            <button
              type="button"
              onClick={() => speakTarget(round.term, 1.0)}
              className={`inline-flex min-h-[48px] items-center gap-2 rounded-xl bg-[#9A6B1E] px-5 py-2.5 text-sm font-semibold text-[#FFFDF9] transition-all duration-150 hover:bg-[#825816] active:scale-[0.96] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#9A6B1E] dark:bg-[#D4AF37] dark:text-[#0D0F12] dark:hover:bg-[#E2C15A] dark:focus-visible:outline-[#D4AF37] sm:min-h-10 sm:rounded-lg sm:px-4 sm:py-2 ${
                speakingRate === 1.0 ? 'ring-2 ring-[#9A6B1E]/40 dark:ring-[#D4AF37]/50' : ''
              }`}
            >
              {speakingRate === 1.0 ? (
                <AudioWaveform tone="contrast" size="md" />
              ) : (
                <Volume2 className="h-4 w-4" aria-hidden="true" />
              )}
              <span>{t.sniperReplay}</span>
            </button>

            <button
              type="button"
              onClick={() => speakTarget(round.term, 0.7)}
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
              <span>{t.sniperSlow}</span>
            </button>

            <button
              type="button"
              disabled={peeked || isResolved}
              onClick={() => setPeeked(true)}
              className="inline-flex min-h-[48px] items-center gap-1.5 rounded-xl border border-[#D8C59B]/75 bg-[#FFFDF9]/85 px-4 py-2.5 text-sm font-medium text-[#57534E] transition-all duration-150 hover:border-[#9A6B1E]/40 hover:bg-[#F4EEE1] active:scale-[0.96] disabled:cursor-not-allowed disabled:opacity-50 dark:border-amber-400/20 dark:bg-[#15181E]/80 dark:text-[#9CA3AF] dark:hover:border-[#D4AF37]/35 dark:hover:bg-[#1C2029] sm:min-h-10 sm:rounded-lg sm:px-3.5 sm:py-2"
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
              'border-[#D8C59B]/75 bg-[#FFFDF9]/85 text-[#1C1917] hover:border-[#9A6B1E]/60 hover:bg-[#F4EEE1]/75 dark:border-amber-400/20 dark:bg-[#101318]/80 dark:text-[#F5F3EF] dark:hover:border-[#D4AF37]/50 dark:hover:bg-[#1C2029]';

            if (isResolved) {
              if (isCorrectOption) {
                cardClasses =
                  'border-[#059669] bg-[#ECFDF5] text-[#065F46] dark:border-[#34D399] dark:bg-[#064E3B]/35 dark:text-[#A7F3D0]';
              } else if (isPicked) {
                cardClasses =
                  'border-[#991B1B] bg-[#FDF2F2] text-[#7F1D1D] dark:border-[#F87171] dark:bg-[#7F1D1D]/35 dark:text-[#FECACA]';
              } else {
                cardClasses =
                  'border-[#E6DEC8] bg-[#FFFDF9]/60 text-[#78716C] opacity-65 dark:border-[#D4AF37]/10 dark:bg-[#101318]/60 dark:text-[#9CA3AF]';
              }
            }

            return (
              <button
                key={option.id}
                type="button"
                disabled={isResolved || disabled}
                onClick={() => handleSelectOption(option.id)}
                className={`flex min-h-[60px] w-full items-center gap-3 rounded-xl border p-4 transition-all duration-150 active:scale-[0.96] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#9A6B1E] dark:focus-visible:outline-[#D4AF37] sm:min-h-16 ${cardClasses}`}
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
                    className="h-5 w-5 shrink-0 text-[#991B1B] dark:text-[#F87171]"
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
            className="mt-6 flex flex-col items-center justify-between gap-4 border-t border-[#E6DEC8] pt-5 dark:border-[#D4AF37]/15 sm:flex-row"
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
                  <span aria-hidden="true" className="text-[#D6C7A3] dark:text-[#D4AF37]/40">
                    ·
                  </span>
                  <span className="text-xs font-medium text-[#9A6B1E] dark:text-[#FBBF24]">
                    {t.sniperMasteredNote}
                  </span>
                </>
              ) : (
                <>
                  <XCircle
                    className="h-5 w-5 shrink-0 text-[#991B1B] dark:text-[#F87171]"
                    aria-hidden="true"
                  />
                  <span className="text-[#7F1D1D] dark:text-[#FECACA]">
                    {timedOut ? `${t.sniperTimeUp} ` : ''}
                    {t.sniperMiss(round.term.english, round.term.arabic)}
                  </span>
                </>
              )}
            </div>

            <button
              type="button"
              onClick={() => loadNextRound(false)}
              className="cta-gold-shimmer inline-flex min-h-[48px] w-full shrink-0 items-center justify-center gap-2 rounded-xl bg-[#9A6B1E] px-5 py-2.5 text-sm font-semibold text-[#FFFDF9] transition-all duration-150 hover:bg-[#825816] active:scale-[0.96] dark:bg-[#D4AF37] dark:text-[#0D0F12] dark:hover:bg-[#E2C15A] sm:min-h-11 sm:w-auto sm:rounded-lg"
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
