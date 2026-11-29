import { useCallback, useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  CheckCircle2,
  RotateCcw,
  Star,
  Trophy,
  Turtle,
  Volume2,
  VolumeX,
  XCircle,
} from 'lucide-react';
import type { TermEntry } from '../data/terminology';
import {
  buildQuizQuestions,
  getQuizResultTier,
  type QuizDirection,
  type QuizQuestion,
} from '../utils/studyLogic';
import {
  speechEngine,
  type SpeechSpeed,
  type VoiceAccent,
} from '../utils/speechEngine';
import { soundEffects } from '../utils/soundEffects';
import type { UiDictionary, UiLanguage } from '../utils/i18n';
import { ConfettiCanvas } from './ConfettiCanvas';

interface QuizViewProps {
  pool: TermEntry[];
  allTerms: readonly TermEntry[];
  accent: VoiceAccent;
  voiceURI: string | null;
  repeatTwice: boolean;
  sfxMuted: boolean;
  onToggleSfxMuted: () => void;
  lang: UiLanguage;
  dict: UiDictionary;
}

const OPTION_LETTERS = ['A', 'B', 'C', 'D'] as const;

export function QuizView({
  pool,
  allTerms,
  accent,
  voiceURI,
  repeatTwice,
  sfxMuted,
  onToggleSfxMuted,
  lang,
  dict,
}: QuizViewProps) {
  const t = dict.quiz;
  const NextArrow = lang === 'ar' ? ArrowLeft : ArrowRight;
  const [direction, setDirection] = useState<QuizDirection>('en-to-ar');
  const [questionCount, setQuestionCount] = useState<number>(10);
  const [questions, setQuestions] = useState<QuizQuestion[]>(() =>
    buildQuizQuestions(pool, allTerms, Math.min(10, pool.length))
  );
  const [currentIdx, setCurrentIdx] = useState(0);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [score, setScore] = useState(0);
  const [streak, setStreak] = useState(0);
  const [missedTerms, setMissedTerms] = useState<TermEntry[]>([]);
  const [isFinished, setIsFinished] = useState(false);
  const [celebrationKey, setCelebrationKey] = useState(0);
  const [speakingKey, setSpeakingKey] = useState<string | null>(null);

  const startQuiz = useCallback(
    (customPool: readonly TermEntry[] = pool, customCount?: number) => {
      speechEngine.cancel();
      const targetCount = customCount ?? Math.min(questionCount, customPool.length);
      setQuestions(buildQuizQuestions(customPool, allTerms, targetCount));
      setCurrentIdx(0);
      setSelectedId(null);
      setScore(0);
      setStreak(0);
      setMissedTerms([]);
      setIsFinished(false);
    },
    [pool, allTerms, questionCount]
  );

  // Rebuild quiz whenever the selected sheet pool changes
  useEffect(() => {
    const clampedCount =
      questionCount >= pool.length ? pool.length : questionCount;
    startQuiz(pool, clampedCount);
  }, [pool]);

  const currentQuestion = questions[currentIdx];

  const handleSelectOption = (optionId: string) => {
    if (!currentQuestion || selectedId !== null) return;
    soundEffects.unlock();
    setSelectedId(optionId);
    if (optionId === currentQuestion.correctId) {
      soundEffects.playQuizCorrectPop();
      setScore((prev) => prev + 1);
      setStreak((prev) => prev + 1);
    } else {
      setStreak(0);
      setMissedTerms((prev) =>
        prev.some((term) => term.id === currentQuestion.term.id)
          ? prev
          : [...prev, currentQuestion.term]
      );
    }
  };

  const handleNext = () => {
    speechEngine.cancel();
    if (currentIdx + 1 < questions.length) {
      setCurrentIdx((prev) => prev + 1);
      setSelectedId(null);
    } else {
      soundEffects.unlock();
      const tier = getQuizResultTier(score, questions.length);
      if (tier === 'perfect') {
        soundEffects.playQuizPerfectFanfare();
      } else if (tier === 'passed') {
        soundEffects.playQuizPassChime();
      } else {
        soundEffects.playQuizRetryTone();
      }
      setCelebrationKey((prev) => prev + 1);
      setIsFinished(true);
    }
  };

  const handleSpeakTerm = (term: TermEntry, rate: SpeechSpeed) => {
    const key = `${term.id}-${rate}`;
    speechEngine.speak({
      text: term.spokenText,
      accent,
      voiceURI,
      rate,
      repeatTwice,
      onStart: () => setSpeakingKey(key),
      onEnd: () => setSpeakingKey((prev) => (prev === key ? null : prev)),
    });
  };

  const handleChangeCount = (nextCount: number) => {
    setQuestionCount(nextCount);
    startQuiz(pool, Math.min(nextCount, pool.length));
  };

  const handleChangeDirection = (nextDir: QuizDirection) => {
    setDirection(nextDir);
    startQuiz(pool, Math.min(questionCount, pool.length));
  };

  if (questions.length === 0) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16 text-center">
        <p className="text-base text-[#4B5563] dark:text-[#9CA3AF]">
          {t.emptySheet}
        </p>
      </div>
    );
  }

  const accuracyPct =
    questions.length > 0 ? Math.round((score / questions.length) * 100) : 0;
  const resultTier = getQuizResultTier(score, questions.length);

  return (
    <div className="mx-auto max-w-4xl px-4 py-6 sm:px-6 sm:py-8">
      {isFinished && (resultTier === 'perfect' || resultTier === 'passed') && (
        <ConfettiCanvas key={celebrationKey} mode={resultTier} />
      )}
      {/* Quiz Header & Configuration Controls */}
      <div className="mb-6 flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-[#111827] dark:text-[#F3F4F6] sm:text-3xl">
            {t.title}
          </h1>
          <p className="mt-1 text-sm text-[#4B5563] dark:text-[#9CA3AF]">
            {t.subtitle}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 lg:shrink-0 lg:flex-nowrap">
          {/* Direction Toggle */}
          <div
            role="group"
            aria-label="Quiz translation direction"
            className="inline-flex items-center rounded-lg border border-[#E2E6EC] bg-[#F1F5F9] p-1 dark:border-[#232D3F] dark:bg-[#0B0F17]"
          >
            <button
              type="button"
              aria-pressed={direction === 'en-to-ar'}
              onClick={() => handleChangeDirection('en-to-ar')}
              className={`min-h-8 shrink-0 whitespace-nowrap rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                direction === 'en-to-ar'
                  ? 'bg-white text-[#111827] shadow-xs dark:bg-[#1C2536] dark:text-[#F3F4F6]'
                  : 'text-[#4B5563] hover:text-[#111827] dark:text-[#9CA3AF]'
              }`}
            >
              {t.enToAr}
            </button>
            <button
              type="button"
              aria-pressed={direction === 'ar-to-en'}
              onClick={() => handleChangeDirection('ar-to-en')}
              className={`min-h-8 shrink-0 whitespace-nowrap rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                direction === 'ar-to-en'
                  ? 'bg-white text-[#111827] shadow-xs dark:bg-[#1C2536] dark:text-[#F3F4F6]'
                  : 'text-[#4B5563] hover:text-[#111827] dark:text-[#9CA3AF]'
              }`}
            >
              {t.arToEn}
            </button>
          </div>

          {/* Length Selector */}
          <div
            role="group"
            aria-label="Number of questions"
            className="inline-flex items-center rounded-lg border border-[#E2E6EC] bg-[#F1F5F9] p-1 dark:border-[#232D3F] dark:bg-[#0B0F17]"
          >
            {[10, 20, pool.length]
              .filter((val, idx, arr) => val <= pool.length && arr.indexOf(val) === idx)
              .map((cnt) => {
                const isAll = cnt === pool.length;
                const active = questions.length === cnt && !isFinished;
                return (
                  <button
                    key={cnt}
                    type="button"
                    onClick={() => handleChangeCount(cnt)}
                    className={`min-h-8 shrink-0 whitespace-nowrap rounded-md px-2.5 py-1 text-xs font-medium tabular-nums transition-colors ${
                      active
                        ? 'bg-white text-[#111827] shadow-xs dark:bg-[#1C2536] dark:text-[#F3F4F6]'
                        : 'text-[#4B5563] hover:text-[#111827] dark:text-[#9CA3AF]'
                    }`}
                  >
                    {isAll ? t.allCount(cnt) : `${cnt}`}
                  </button>
                );
              })}
          </div>
          {/* Shared SFX Mute Toggle */}
          <button
            type="button"
            aria-pressed={!sfxMuted}
            onClick={onToggleSfxMuted}
            className="inline-flex min-h-10 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#E2E6EC] bg-white px-3 py-1.5 text-xs font-medium text-[#374151] transition-colors hover:bg-[#F1F5F9] dark:border-[#232D3F] dark:bg-[#131A26] dark:text-[#D1D5DB] dark:hover:bg-[#1C2536]"
          >
            {sfxMuted ? (
              <VolumeX className="h-3.5 w-3.5 text-[#6B7280]" aria-hidden="true" />
            ) : (
              <Volume2 className="h-3.5 w-3.5 text-[#1E3A8A] dark:text-[#60A5FA]" aria-hidden="true" />
            )}
            <span>{sfxMuted ? dict.smartMemorize.sfxOff : dict.smartMemorize.sfxOn}</span>
          </button>
        </div>
      </div>

      {/* Results Summary Screen */}
      {isFinished ? (
        <section
          aria-label="Quiz results"
          data-result-tier={resultTier}
          className={`overflow-hidden rounded-2xl border bg-white shadow-xs dark:bg-[#131A26] ${
            resultTier === 'perfect'
              ? 'border-[#F59E0B]/55 dark:border-[#F59E0B]/40'
              : resultTier === 'passed'
                ? 'border-[#1E3A8A]/35 dark:border-[#60A5FA]/35'
                : 'border-[#E2E6EC] dark:border-[#232D3F]'
          }`}
        >
          {/* Tiered Celebration Top Accent Strip */}
          {resultTier === 'perfect' && (
            <div
              aria-hidden="true"
              className="h-1.5 w-full bg-gradient-to-r from-[#D97706] via-[#F59E0B] to-[#1E3A8A] dark:from-[#F59E0B] dark:via-[#FBBF24] dark:to-[#60A5FA]"
            />
          )}
          {resultTier === 'passed' && (
            <div
              aria-hidden="true"
              className="h-1.5 w-full bg-gradient-to-r from-[#1E3A8A] via-[#2563EB] to-[#059669] dark:from-[#3B82F6] dark:via-[#60A5FA] dark:to-[#34D399]"
            />
          )}

          <div className="p-6 sm:p-10">
            <div className="text-center">
              {/* Tiered Visual Medallion */}
              <div className="mb-4 flex justify-center">
                {resultTier === 'perfect' ? (
                  <div className="animate-quiz-pop relative inline-flex h-16 w-16 items-center justify-center rounded-2xl bg-[#FFFBEB] text-[#B45309] ring-4 ring-[#F59E0B]/20 dark:bg-[#78350F]/35 dark:text-[#FCD34D] dark:ring-[#F59E0B]/25">
                    <Trophy
                      className="animate-quiz-float h-8 w-8"
                      aria-hidden="true"
                    />
                  </div>
                ) : resultTier === 'passed' ? (
                  <div className="animate-quiz-pop relative inline-flex h-16 w-16 items-center justify-center rounded-2xl bg-[#EFF6FF] text-[#1E3A8A] ring-4 ring-[#2563EB]/15 dark:bg-[#1E3A8A]/30 dark:text-[#93C5FD] dark:ring-[#60A5FA]/20">
                    <Trophy className="h-7 w-7" aria-hidden="true" />
                    <Star
                      className="absolute -end-1.5 -top-1.5 h-5 w-5 fill-[#F59E0B] text-[#F59E0B] dark:fill-[#FBBF24] dark:text-[#FBBF24]"
                      aria-hidden="true"
                    />
                  </div>
                ) : (
                  <div className="inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-[#F1F5F9] text-[#475569] dark:bg-[#1E293B] dark:text-[#94A3B8]">
                    <BookOpen className="h-7 w-7" aria-hidden="true" />
                  </div>
                )}
              </div>

              {/* 100% Animated Perfect Score Badge */}
              {resultTier === 'perfect' ? (
                <div className="mb-3 flex justify-center">
                  <span className="animate-quiz-pop inline-flex items-center gap-1.5 rounded-full border border-[#F59E0B]/45 bg-[#FFFBEB] px-3.5 py-1 text-xs font-semibold text-[#92400E] shadow-xs dark:border-[#FBBF24]/40 dark:bg-[#78350F]/40 dark:text-[#FDE68A]">
                    {t.perfectBadge}
                  </span>
                </div>
              ) : (
                <p className="text-xs font-medium text-[#4B5563] dark:text-[#9CA3AF]">
                  {t.sessionComplete}
                </p>
              )}

              {/* Tiered Celebratory / Supportive Headline */}
              <h2
                className={`font-display mx-auto mt-1 max-w-xl text-2xl font-semibold tracking-tight sm:text-3xl ${
                  resultTier === 'perfect'
                    ? 'text-[#92400E] dark:text-[#FDE68A]'
                    : resultTier === 'passed'
                      ? 'text-[#1E3A8A] dark:text-[#93C5FD]'
                      : 'text-[#111827] dark:text-[#F9FAFB]'
                }`}
                style={{ textWrap: 'balance' }}
              >
                {resultTier === 'perfect'
                  ? t.perfectMessage
                  : resultTier === 'passed'
                    ? t.passedMessage
                    : t.retryMessage}
              </h2>

              {/* Prominent Score Counter & Accuracy Summary */}
              <p className="font-display mt-3 text-3xl font-semibold text-[#111827] dark:text-[#F9FAFB] sm:text-4xl">
                <span className="tabular-nums">
                  {score} / {questions.length}
                </span>{' '}
                {t.correctSuffix}
              </p>
              <p className="mt-1.5 tabular-nums text-sm text-[#4B5563] dark:text-[#9CA3AF] sm:text-base">
                {t.accuracySummary(accuracyPct, questions.length)}
              </p>

              <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
                <button
                  type="button"
                  onClick={() => startQuiz(pool, Math.min(questionCount, pool.length))}
                  className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-[#1E3A8A] px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#1E40AF] dark:bg-[#2563EB] dark:hover:bg-[#1D4ED8]"
                >
                  <RotateCcw className="h-4 w-4" aria-hidden="true" />
                  <span>{t.retakeQuiz}</span>
                </button>

                {missedTerms.length > 0 && (
                  <button
                    type="button"
                    onClick={() => startQuiz(missedTerms, missedTerms.length)}
                    className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-[#E2E6EC] bg-white px-5 py-2.5 text-sm font-medium text-[#111827] transition-colors hover:bg-[#F1F5F9] dark:border-[#232D3F] dark:bg-[#0F172A] dark:text-[#F3F4F6] dark:hover:bg-[#1E293B]"
                  >
                    <span>{t.practiceMissed(missedTerms.length)}</span>
                  </button>
                )}
              </div>
            </div>

          {missedTerms.length > 0 && (
            <div className="mt-8 border-t border-[#E2E6EC] pt-6 dark:border-[#232D3F]">
              <h3 className="text-sm font-semibold text-[#111827] dark:text-[#F3F4F6]">
                {t.termsToReview}
              </h3>
              <ul className="mt-3 divide-y divide-[#E2E6EC] dark:divide-[#232D3F]">
                {missedTerms.map((term) => (
                  <li
                    key={term.id}
                    className="flex flex-col gap-2 py-3.5 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div dir="ltr">
                      <p className="font-display text-base font-semibold text-[#111827] dark:text-[#F3F4F6]">
                        {term.english}
                      </p>
                      <p className="font-phonetic text-xs text-[#4B5563] dark:text-[#9CA3AF]">
                        {term.ipa} · {term.phonetic}
                      </p>
                    </div>
                    <div className="flex items-center justify-between gap-3 sm:justify-end">
                      <p
                        dir="rtl"
                        lang="ar"
                        className="font-arabic text-base font-medium text-[#111827] dark:text-[#F3F4F6]"
                      >
                        {term.arabic}
                      </p>
                      <button
                        type="button"
                        onClick={() => handleSpeakTerm(term, 1.0)}
                        aria-label={`Pronounce ${term.english}`}
                        className={`inline-flex min-h-[48px] min-w-[48px] shrink-0 items-center justify-center rounded-xl border px-3 py-2 transition-colors sm:min-h-9 sm:min-w-0 sm:rounded-lg sm:px-2.5 sm:py-1.5 ${
                          speakingKey === `${term.id}-1`
                            ? 'border-[#1E3A8A] bg-[#1E3A8A] text-white dark:border-[#3B82F6] dark:bg-[#3B82F6]'
                            : 'border-[#E2E6EC] text-[#111827] hover:bg-[#F1F5F9] dark:border-[#232D3F] dark:text-[#F3F4F6] dark:hover:bg-[#1C2536]'
                        }`}
                      >
                        <Volume2
                          className={`h-4 w-4 ${speakingKey === `${term.id}-1` ? 'animate-speaker-pulse' : ''}`}
                          aria-hidden="true"
                        />
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          )}
          </div>
        </section>
      ) : (
        /* Active Quiz Question Card */
        currentQuestion && (
          <article className="overflow-hidden rounded-2xl border border-[#E2E6EC] bg-white shadow-xs dark:border-[#232D3F] dark:bg-[#131A26]">
            {/* Progress Bar */}
            <div
              role="progressbar"
              aria-label="Quiz progress"
              aria-valuenow={Math.round(((currentIdx + 1) / questions.length) * 100)}
              aria-valuemin={0}
              aria-valuemax={100}
              className="h-1 w-full bg-[#E2E6EC]/70 dark:bg-[#1E293B]"
            >
              <div
                className="h-full bg-[#1E3A8A] transition-[width] duration-300 dark:bg-[#60A5FA]"
                style={{
                  width: `${((currentIdx + 1) / questions.length) * 100}%`,
                }}
              />
            </div>

            <div className="p-6 sm:p-9">
              {/* Unboxed Metadata Bar */}
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-medium text-[#4B5563] dark:text-[#9CA3AF] sm:text-sm">
                <span className="tabular-nums">
                  {t.questionProgress(currentIdx + 1, questions.length, currentQuestion.term.sheet)}
                </span>
                <span className="tabular-nums">
                  {t.scoreLabel(score, streak)}
                </span>
              </div>

              {/* Prompt */}
              <div className="mt-7 text-center">
                <p className="text-xs font-medium text-[#6B7280] dark:text-[#9CA3AF]">
                  {direction === 'en-to-ar' ? t.chooseArabic : t.chooseEnglish}
                </p>

                {direction === 'en-to-ar' ? (
                  <>
                    <h2
                      dir="ltr"
                      lang="en"
                      className={`font-display mx-auto mt-3 max-w-2xl font-semibold text-[#111827] dark:text-[#F9FAFB] ${
                        currentQuestion.term.english.length > 48
                          ? 'text-xl sm:text-2xl'
                          : 'text-3xl sm:text-4xl'
                      }`}
                      style={{ textWrap: 'balance' }}
                    >
                      {currentQuestion.term.english}
                    </h2>
                    <p
                      dir="ltr"
                      className="font-phonetic mt-2 text-sm text-[#1E3A8A] dark:text-[#93C5FD]"
                    >
                      {currentQuestion.term.ipa}
                    </p>
                    <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5">
                      <button
                        type="button"
                        onClick={() => handleSpeakTerm(currentQuestion.term, 1.0)}
                        className={`inline-flex min-h-[48px] items-center gap-2 rounded-xl border px-4 py-2 text-sm font-medium transition-colors sm:min-h-9 sm:rounded-lg sm:px-3 sm:py-1.5 sm:text-xs ${
                          speakingKey === `${currentQuestion.term.id}-1`
                            ? 'border-[#1E3A8A] bg-[#1E3A8A] text-white ring-4 ring-[#1E3A8A]/20 dark:border-[#3B82F6] dark:bg-[#3B82F6] dark:ring-[#60A5FA]/25'
                            : 'border-[#E2E6EC] bg-[#F8F9FA] text-[#111827] hover:bg-[#EFF6FF] dark:border-[#232D3F] dark:bg-[#0F172A] dark:text-[#F3F4F6] dark:hover:bg-[#1E293B]'
                        }`}
                      >
                        <Volume2
                          className={`h-4 w-4 sm:h-3.5 sm:w-3.5 ${
                            speakingKey === `${currentQuestion.term.id}-1`
                              ? 'animate-speaker-pulse'
                              : ''
                          }`}
                          aria-hidden="true"
                        />
                        <span>{t.listenNormal}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleSpeakTerm(currentQuestion.term, 0.7)}
                        className={`inline-flex min-h-[48px] items-center gap-2 rounded-xl border px-4 py-2 text-sm font-medium transition-colors sm:min-h-9 sm:rounded-lg sm:px-3 sm:py-1.5 sm:text-xs ${
                          speakingKey === `${currentQuestion.term.id}-0.7`
                            ? 'border-[#1E3A8A] bg-[#1E3A8A] text-white ring-4 ring-[#1E3A8A]/20 dark:border-[#3B82F6] dark:bg-[#3B82F6] dark:ring-[#60A5FA]/25'
                            : 'border-[#E2E6EC] bg-[#F8F9FA] text-[#374151] hover:bg-[#EFF6FF] dark:border-[#232D3F] dark:bg-[#0F172A] dark:text-[#D1D5DB] dark:hover:bg-[#1E293B]'
                        }`}
                      >
                        <Turtle
                          className={`h-4 w-4 sm:h-3.5 sm:w-3.5 ${
                            speakingKey === `${currentQuestion.term.id}-0.7`
                              ? 'animate-speaker-pulse'
                              : ''
                          }`}
                          aria-hidden="true"
                        />
                        <span>{t.listenSlow}</span>
                      </button>
                    </div>
                  </>
                ) : (
                  <h2
                    dir="rtl"
                    lang="ar"
                    className={`font-arabic mx-auto mt-4 max-w-2xl leading-relaxed text-[#111827] dark:text-[#F9FAFB] ${
                      currentQuestion.term.arabic.length > 130
                        ? 'text-right text-base font-medium sm:text-lg'
                        : 'text-center text-2xl font-semibold sm:text-3xl'
                    }`}
                  >
                    {currentQuestion.term.arabic}
                  </h2>
                )}
              </div>

              {/* 4 Multiple Choice Options */}
              <div className="mt-8 grid grid-cols-1 gap-3 sm:grid-cols-2">
                {currentQuestion.options.map((option, idx) => {
                  const isAnswered = selectedId !== null;
                  const isCorrectOption = option.id === currentQuestion.correctId;
                  const isPicked = selectedId === option.id;

                  let buttonClasses =
                    'border-[#E2E6EC] bg-white text-[#111827] hover:border-[#1E3A8A]/50 hover:bg-[#F8FAFC] dark:border-[#232D3F] dark:bg-[#0F172A] dark:text-[#F3F4F6] dark:hover:border-[#60A5FA]/50 dark:hover:bg-[#182234]';

                  if (isAnswered) {
                    if (isCorrectOption) {
                      buttonClasses =
                        'border-[#059669] bg-[#ECFDF5] text-[#065F46] dark:border-[#34D399] dark:bg-[#064E3B]/35 dark:text-[#A7F3D0]';
                    } else if (isPicked) {
                      buttonClasses =
                        'border-[#DC2626] bg-[#FEF2F2] text-[#991B1B] dark:border-[#F87171] dark:bg-[#7F1D1D]/35 dark:text-[#FECACA]';
                    } else {
                      buttonClasses =
                        'border-[#E2E6EC] bg-white/60 text-[#6B7280] opacity-70 dark:border-[#232D3F] dark:bg-[#0F172A]/60 dark:text-[#9CA3AF]';
                    }
                  }

                  return (
                    <button
                      key={option.id}
                      type="button"
                      disabled={isAnswered}
                      onClick={() => handleSelectOption(option.id)}
                      className={`flex min-h-16 w-full items-center gap-3 rounded-xl border p-4 text-start transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E3A8A] ${buttonClasses}`}
                    >
                      <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md border border-current/25 text-xs font-semibold">
                        {OPTION_LETTERS[idx]}
                      </span>

                      <span className="min-w-0 flex-1">
                        {direction === 'en-to-ar' ? (
                          <span
                            dir="rtl"
                            lang="ar"
                            className={`font-arabic block text-right leading-relaxed ${
                              option.arabic.length > 100
                                ? 'text-xs font-normal sm:text-sm'
                                : 'text-base font-medium'
                            }`}
                          >
                            {option.arabic}
                          </span>
                        ) : (
                          <span dir="ltr" lang="en" className="block text-left">
                            <span className="font-display block text-sm font-semibold sm:text-base">
                              {option.english}
                            </span>
                            <span className="font-phonetic mt-0.5 block text-xs opacity-75">
                              {option.ipa}
                            </span>
                          </span>
                        )}
                      </span>

                      {isAnswered && isCorrectOption && (
                        <CheckCircle2
                          className="mt-0.5 h-5 w-5 shrink-0 text-[#059669] dark:text-[#34D399]"
                          aria-hidden="true"
                        />
                      )}
                      {isAnswered && isPicked && !isCorrectOption && (
                        <XCircle
                          className="mt-0.5 h-5 w-5 shrink-0 text-[#DC2626] dark:text-[#F87171]"
                          aria-hidden="true"
                        />
                      )}
                    </button>
                  );
                })}
              </div>

              {/* Immediate Feedback & Next Button */}
              {selectedId !== null && (
                <div
                  aria-live="polite"
                  className="mt-6 flex flex-col items-center justify-between gap-4 border-t border-[#E2E6EC] pt-6 dark:border-[#232D3F] sm:flex-row"
                >
                  <div className="flex items-center gap-2 text-sm font-medium">
                    {selectedId === currentQuestion.correctId ? (
                      <>
                        <CheckCircle2
                          className="h-5 w-5 shrink-0 text-[#059669] dark:text-[#34D399]"
                          aria-hidden="true"
                        />
                        <span className="text-[#065F46] dark:text-[#A7F3D0]">
                          {t.correctFeedback(currentQuestion.term.english)}
                        </span>
                      </>
                    ) : (
                      <>
                        <XCircle
                          className="h-5 w-5 shrink-0 text-[#DC2626] dark:text-[#F87171]"
                          aria-hidden="true"
                        />
                        <span className="text-[#991B1B] dark:text-[#FECACA]">
                          {t.incorrectFeedback(
                            direction === 'en-to-ar'
                              ? currentQuestion.term.arabic
                              : currentQuestion.term.english
                          )}
                        </span>
                      </>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={handleNext}
                    className="inline-flex min-h-11 shrink-0 items-center gap-2 rounded-lg bg-[#1E3A8A] px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#1E40AF] dark:bg-[#2563EB] dark:hover:bg-[#1D4ED8]"
                  >
                    <span>
                      {currentIdx + 1 < questions.length
                        ? t.nextQuestion
                        : t.viewResults}
                    </span>
                    <NextArrow className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              )}
            </div>
          </article>
        )
      )}
    </div>
  );
}
