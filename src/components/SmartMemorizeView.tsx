import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Crosshair,
  Flame,
  Heart,
  Play,
  Puzzle,
  RotateCcw,
  Trophy,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import type { SheetFilter, TermEntry } from '../data/terminologyTypes';
import { getSheetInfo } from '../data/terminology';
import {
  calculateAnswerXp,
  formatStopwatchMs,
  getComboMultiplier,
  getLevelFromXp,
  MAX_HEARTS,
} from '../utils/smartMemorizeLogic';
import { soundEffects } from '../utils/soundEffects';
import { speechEngine, type VoiceAccent } from '../utils/speechEngine';
import {
  getGameRecordKey,
  getLocalizedSheetLabel,
  type UiDictionary,
  type UiLanguage,
} from '../utils/i18n';
import { AudioSniperGame } from './smart-memorize/AudioSniperGame';
import { WordBuilderGame } from './smart-memorize/WordBuilderGame';
import { SpeedMatchBlitzGame } from './smart-memorize/SpeedMatchBlitzGame';

export type MiniGameId = 'sniper' | 'builder' | 'blitz';
type SessionPhase = 'ready' | 'playing' | 'gameover';

const ARCADE_STORAGE_KEYS = {
  xp: 'st250-arcade-xp',
  level: 'st250-arcade-level',
} as const;

function readSavedXp(): number {
  try {
    const raw = localStorage.getItem(ARCADE_STORAGE_KEYS.xp);
    const parsed = raw ? Number(raw) : 0;
    return Number.isFinite(parsed) && parsed > 0 ? Math.floor(parsed) : 0;
  } catch {
    return 0;
  }
}

function readGameRecord(gameId: MiniGameId, filter: SheetFilter): number | null {
  try {
    const raw = localStorage.getItem(getGameRecordKey(gameId, filter));
    if (!raw) return null;
    const parsed = Number(raw);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : null;
  } catch {
    return null;
  }
}

interface SmartMemorizeViewProps {
  pool: readonly TermEntry[];
  allTerms: readonly TermEntry[];
  sheetFilter: SheetFilter;
  masteredIds: ReadonlySet<string>;
  onMarkMastered: (id: string) => void;
  accent: VoiceAccent;
  voiceURI: string | null;
  repeatTwice: boolean;
  sfxMuted: boolean;
  onToggleSfxMuted: () => void;
  lang: UiLanguage;
  dict: UiDictionary;
}

export function SmartMemorizeView({
  pool,
  allTerms,
  sheetFilter,
  masteredIds,
  onMarkMastered,
  accent,
  voiceURI,
  repeatTwice,
  sfxMuted,
  onToggleSfxMuted,
  lang,
  dict,
}: SmartMemorizeViewProps) {
  const t = dict.smartMemorize;

  const [activeGame, setActiveGame] = useState<MiniGameId>('sniper');
  const [sessionPhase, setSessionPhase] = useState<SessionPhase>('ready');
  const [hearts, setHearts] = useState<number>(MAX_HEARTS);
  const [heartsShake, setHeartsShake] = useState(false);
  const [totalXp, setTotalXp] = useState<number>(readSavedXp);

  // Per-run session stats
  const [sessionHits, setSessionHits] = useState(0);
  const [sessionMisses, setSessionMisses] = useState(0);
  const [sessionXp, setSessionXp] = useState(0);
  const [streak, setStreak] = useState(0);
  const [bestStreak, setBestStreak] = useState(0);
  const [runNonce, setRunNonce] = useState(0);
  const [recordRefreshTick, setRecordRefreshTick] = useState(0);

  const levelInfo = useMemo(() => getLevelFromXp(totalXp), [totalXp]);
  const comboMultiplier = getComboMultiplier(streak);
  const activeSheetInfo = useMemo(() => getSheetInfo(sheetFilter), [sheetFilter]);

  const currentBestRecord = useMemo(
    () => readGameRecord(activeGame, sheetFilter),
    [activeGame, sheetFilter, recordRefreshTick]
  );

  // Persist XP & Level
  useEffect(() => {
    try {
      localStorage.setItem(ARCADE_STORAGE_KEYS.xp, String(totalXp));
      localStorage.setItem(ARCADE_STORAGE_KEYS.level, String(levelInfo.level));
    } catch {
      // Ignore
    }
  }, [totalXp, levelInfo.level]);

  // Return to Pre-Game Ready Screen whenever sheet filter changes
  useEffect(() => {
    speechEngine.cancel();
    setSessionPhase('ready');
    setHearts(MAX_HEARTS);
    setStreak(0);
    setSessionHits(0);
    setSessionMisses(0);
    setSessionXp(0);
    setBestStreak(0);
    setRecordRefreshTick((prev) => prev + 1);
  }, [sheetFilter]);

  // Cancel speech on unmount
  useEffect(() => {
    return () => {
      speechEngine.cancel();
    };
  }, []);

  const handleStartGame = useCallback(() => {
    speechEngine.cancel();
    soundEffects.unlock();
    soundEffects.playTileTap();
    setHearts(MAX_HEARTS);
    setSessionHits(0);
    setSessionMisses(0);
    setSessionXp(0);
    setStreak(0);
    setBestStreak(0);
    setRunNonce((prev) => prev + 1);
    setSessionPhase('playing');
  }, []);

  const handleReturnToReady = useCallback(() => {
    speechEngine.cancel();
    setHearts(MAX_HEARTS);
    setSessionHits(0);
    setSessionMisses(0);
    setSessionXp(0);
    setStreak(0);
    setBestStreak(0);
    setSessionPhase('ready');
    setRecordRefreshTick((prev) => prev + 1);
  }, []);

  const handleCorrectHit = useCallback(
    (term: TermEntry, baseXp: number, speedBonusXp = 0): number => {
      const prevMult = getComboMultiplier(streak);
      const nextStreak = streak + 1;
      const { total: earned, multiplier } = calculateAnswerXp(
        baseXp,
        nextStreak,
        speedBonusXp
      );

      const prevLevel = getLevelFromXp(totalXp).level;
      const nextLevel = getLevelFromXp(totalXp + earned).level;

      if (nextLevel > prevLevel || multiplier > prevMult) {
        soundEffects.playComboLevelUp();
      } else {
        soundEffects.playCorrect(multiplier);
      }

      const nextHits = sessionHits + 1;
      setStreak(nextStreak);
      setBestStreak((prev) => Math.max(prev, nextStreak));
      setSessionHits(nextHits);
      setSessionXp((prev) => prev + earned);
      setTotalXp((prev) => prev + earned);
      onMarkMastered(term.id);

      // Persist high-score record for Audio Sniper & Word Builder per sheet
      if (activeGame === 'sniper' || activeGame === 'builder') {
        const key = getGameRecordKey(activeGame, sheetFilter);
        const existing = readGameRecord(activeGame, sheetFilter) ?? 0;
        if (nextHits > existing) {
          try {
            localStorage.setItem(key, String(nextHits));
          } catch {
            // Ignore
          }
          setRecordRefreshTick((prev) => prev + 1);
        }
      }

      return earned;
    },
    [streak, totalXp, sessionHits, activeGame, sheetFilter, onMarkMastered]
  );

  const handleWrongHit = useCallback(() => {
    soundEffects.playWrong();
    setStreak(0);
    setSessionMisses((prev) => prev + 1);
    setHearts((prev) => {
      const next = Math.max(0, prev - 1);
      if (next === 0) {
        speechEngine.cancel();
        setSessionPhase('gameover');
      }
      return next;
    });
    setHeartsShake(true);
    window.setTimeout(() => setHeartsShake(false), 450);
  }, []);

  const handleBlitzPairMatch = useCallback(
    (term: TermEntry): number => {
      return handleCorrectHit(term, 15, 0);
    },
    [handleCorrectHit]
  );

  const handleSwitchGame = (nextGame: MiniGameId) => {
    speechEngine.cancel();
    setActiveGame(nextGame);
    setHearts(MAX_HEARTS);
    setSessionHits(0);
    setSessionMisses(0);
    setSessionXp(0);
    setStreak(0);
    setBestStreak(0);
    setSessionPhase('ready');
    setRecordRefreshTick((prev) => prev + 1);
  };

  const totalAttempts = sessionHits + sessionMisses;
  const sessionAccuracy =
    totalAttempts > 0 ? Math.round((sessionHits / totalAttempts) * 100) : 0;

  const gameTabs: Array<{
    id: MiniGameId;
    label: string;
    desc: string;
    rule: string;
    icon: typeof Crosshair;
  }> = [
    {
      id: 'sniper',
      label: t.gameSniper,
      desc: t.gameSniperDesc,
      rule: t.sniperRule,
      icon: Crosshair,
    },
    {
      id: 'builder',
      label: t.gameBuilder,
      desc: t.gameBuilderDesc,
      rule: t.builderRule,
      icon: Puzzle,
    },
    {
      id: 'blitz',
      label: t.gameBlitz,
      desc: t.gameBlitzDesc,
      rule: t.blitzRule,
      icon: Zap,
    },
  ];

  const activeGameMeta =
    gameTabs.find((g) => g.id === activeGame) ?? gameTabs[0];
  const ActiveGameIcon = activeGameMeta.icon;

  const formattedBestRecord = useMemo(() => {
    if (currentBestRecord === null) return t.blitzNoRecord;
    if (activeGame === 'blitz') return formatStopwatchMs(currentBestRecord);
    if (activeGame === 'sniper') return t.bestHitsValue(currentBestRecord);
    return t.bestWordsValue(currentBestRecord);
  }, [currentBestRecord, activeGame, t]);

  return (
    <div className="mx-auto max-w-5xl px-4 py-6 sm:px-6 sm:py-8">
      {/* Section Heading */}
      <div className="mb-5 flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-[#111827] dark:text-[#F3F4F6] sm:text-3xl">
            {t.title}
          </h1>
          <p className="mt-1 text-sm text-[#4B5563] dark:text-[#9CA3AF]">
            {t.subtitle}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            aria-pressed={!sfxMuted}
            onClick={onToggleSfxMuted}
            className="inline-flex min-h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#E2E6EC] bg-white px-3 py-1.5 text-xs font-medium text-[#374151] transition-colors hover:bg-[#F1F5F9] dark:border-[#232D3F] dark:bg-[#131A26] dark:text-[#D1D5DB] dark:hover:bg-[#1C2536]"
          >
            {sfxMuted ? (
              <VolumeX className="h-3.5 w-3.5 text-[#6B7280]" aria-hidden="true" />
            ) : (
              <Volume2 className="h-3.5 w-3.5 text-[#1E3A8A] dark:text-[#60A5FA]" aria-hidden="true" />
            )}
            <span>{sfxMuted ? t.sfxOff : t.sfxOn}</span>
          </button>

          {sessionPhase !== 'ready' && (
            <button
              type="button"
              onClick={handleReturnToReady}
              className="inline-flex min-h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-[#E2E6EC] bg-white px-3 py-1.5 text-xs font-medium text-[#374151] transition-colors hover:bg-[#F1F5F9] dark:border-[#232D3F] dark:bg-[#131A26] dark:text-[#D1D5DB] dark:hover:bg-[#1C2536]"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{t.newSession}</span>
            </button>
          )}
        </div>
      </div>

      {/* Arcade Game HUD Strip: 3 Hearts, Level & XP Bar, Combo Streak */}
      <section
        aria-label="Game status HUD"
        className="mb-5 grid grid-cols-1 gap-3 rounded-2xl border border-[#E2E6EC] bg-white p-4 shadow-xs dark:border-[#232D3F] dark:bg-[#131A26] md:grid-cols-3 md:items-center"
      >
        {/* Hearts / Lives */}
        <div className="flex items-center justify-between md:justify-start md:gap-3">
          <span className="text-xs font-medium text-[#4B5563] dark:text-[#9CA3AF]">
            {t.heartsLabel}
          </span>
          <div
            aria-label={`${hearts} of ${MAX_HEARTS} hearts remaining`}
            className={`inline-flex items-center gap-1.5 ${
              heartsShake ? 'animate-sm-shake' : ''
            }`}
          >
            {Array.from({ length: MAX_HEARTS }).map((_, idx) => {
              const filled = idx < hearts;
              return (
                <Heart
                  key={idx}
                  className={`h-5 w-5 transition-all ${
                    filled
                      ? 'fill-[#DC2626] text-[#DC2626] dark:fill-[#F87171] dark:text-[#F87171]'
                      : 'text-[#CBD5E1] dark:text-[#334155]'
                  }`}
                  aria-hidden="true"
                />
              );
            })}
          </div>
        </div>

        {/* Level + XP Progress Bar */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-xs font-semibold">
            <span className="text-[#1E3A8A] dark:text-[#60A5FA]">
              {t.levelLabel(levelInfo.level)}
            </span>
            <span className="tabular-nums text-[#4B5563] dark:text-[#9CA3AF]">
              {t.xpLabel(totalXp)} · {t.xpToNext(levelInfo.currentLevelXp, levelInfo.xpForNextLevel)}
            </span>
          </div>
          <div
            role="progressbar"
            aria-label="Level XP progress"
            aria-valuenow={levelInfo.progressPct}
            aria-valuemin={0}
            aria-valuemax={100}
            className="h-2 w-full overflow-hidden rounded-full bg-[#E2E6EC] dark:bg-[#1E293B]"
          >
            <div
              className="h-full rounded-full bg-[#1E3A8A] transition-[width] duration-300 dark:bg-[#60A5FA]"
              style={{ width: `${levelInfo.progressPct}%` }}
            />
          </div>
        </div>

        {/* Combo Multiplier & Streak */}
        <div className="flex items-center justify-between md:justify-end md:gap-3">
          <span className="tabular-nums text-xs font-medium text-[#4B5563] dark:text-[#9CA3AF]">
            {t.streakLabel(streak)}
          </span>
          <span
            className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-semibold tabular-nums transition-colors ${
              comboMultiplier >= 2
                ? 'border-[#D97706]/40 bg-[#FFFBEB] text-[#B45309] dark:border-[#FBBF24]/35 dark:bg-[#78350F]/30 dark:text-[#FCD34D]'
                : 'border-[#E2E6EC] bg-[#F8FAFC] text-[#4B5563] dark:border-[#232D3F] dark:bg-[#0B0F17] dark:text-[#9CA3AF]'
            }`}
          >
            <Flame
              className={`h-3.5 w-3.5 ${
                comboMultiplier >= 2
                  ? 'fill-[#D97706] text-[#D97706] dark:fill-[#FBBF24] dark:text-[#FBBF24]'
                  : 'text-[#9CA3AF]'
              }`}
              aria-hidden="true"
            />
            <span>{t.comboLabel(comboMultiplier)}</span>
          </span>
        </div>
      </section>

      {/* 3 Selectable Mini-Game Mode Cards */}
      <div
        role="tablist"
        aria-label="Smart Memorize mini-games"
        className="mb-5 grid grid-cols-1 gap-2.5 sm:grid-cols-3"
      >
        {gameTabs.map((game) => {
          const Icon = game.icon;
          const active = activeGame === game.id;
          return (
            <button
              key={game.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => handleSwitchGame(game.id)}
              className={`flex items-center gap-3 rounded-xl border px-4 py-3 text-start transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E3A8A] ${
                active
                  ? 'border-[#1E3A8A] bg-[#EFF6FF]/75 text-[#111827] dark:border-[#60A5FA] dark:bg-[#1E3A8A]/25 dark:text-[#F9FAFB]'
                  : 'border-[#E2E6EC] bg-white text-[#374151] hover:bg-[#F8FAFC] dark:border-[#232D3F] dark:bg-[#131A26] dark:text-[#D1D5DB] dark:hover:bg-[#182234]'
              }`}
            >
              <span
                className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${
                  active
                    ? 'bg-[#1E3A8A] text-white dark:bg-[#2563EB]'
                    : 'bg-[#F1F5F9] text-[#4B5563] dark:bg-[#0B0F17] dark:text-[#9CA3AF]'
                }`}
              >
                <Icon className="h-4 w-4" aria-hidden="true" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-semibold">
                  {game.label}
                </span>
                <span className="block truncate text-xs text-[#6B7280] dark:text-[#9CA3AF]">
                  {game.desc}
                </span>
              </span>
            </button>
          );
        })}
      </div>

      {/* Pre-Game Ready Screen OR Game Over Summary OR Active Mini-Game */}
      {sessionPhase === 'ready' ? (
        <section
          aria-label="Pre-game ready screen"
          className="rounded-2xl border border-[#E2E6EC] bg-white px-6 py-10 text-center shadow-xs dark:border-[#232D3F] dark:bg-[#131A26] sm:px-10 sm:py-12"
        >
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-[#EFF6FF] text-[#1E3A8A] dark:bg-[#1E3A8A]/30 dark:text-[#60A5FA]">
            <ActiveGameIcon className="h-7 w-7" aria-hidden="true" />
          </div>

          <h2 className="font-display mt-4 text-2xl font-semibold tracking-tight text-[#111827] dark:text-[#F9FAFB] sm:text-3xl">
            {activeGameMeta.label}
          </h2>

          <p className="mx-auto mt-2 max-w-xl text-sm leading-relaxed text-[#4B5563] dark:text-[#9CA3AF] sm:text-base">
            {activeGameMeta.rule}
          </p>

          {/* Unboxed Session Metadata Row: Active Sheet · 3 Hearts · Best Record */}
          <div className="mt-6 flex flex-wrap items-center justify-center gap-x-4 gap-y-2 text-xs font-medium text-[#4B5563] dark:text-[#9CA3AF] sm:text-sm">
            <span className="font-semibold text-[#111827] dark:text-[#F3F4F6]">
              {getLocalizedSheetLabel(activeSheetInfo.sheetNumber, lang)} ({pool.length}{' '}
              {dict.toolbar.termsWord})
            </span>
            <span aria-hidden="true" className="text-[#CBD5E1] dark:text-[#334155]">
              ·
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Heart
                className="h-3.5 w-3.5 fill-[#DC2626] text-[#DC2626] dark:fill-[#F87171] dark:text-[#F87171]"
                aria-hidden="true"
              />
              <span>{t.readyLivesInfo}</span>
            </span>
            <span aria-hidden="true" className="text-[#CBD5E1] dark:text-[#334155]">
              ·
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Trophy
                className="h-3.5 w-3.5 text-[#B45309] dark:text-[#FBBF24]"
                aria-hidden="true"
              />
              <span>
                {t.readyBestRecordLabel}:{' '}
                <strong className="tabular-nums font-semibold text-[#111827] dark:text-[#F3F4F6]">
                  {formattedBestRecord}
                </strong>
              </span>
            </span>
          </div>

          <div className="mt-7">
            <button
              type="button"
              disabled={pool.length === 0}
              onClick={handleStartGame}
              className="inline-flex min-h-12 items-center justify-center gap-2.5 rounded-xl bg-[#1E3A8A] px-8 py-3 text-base font-semibold text-white shadow-xs transition-colors hover:bg-[#1E40AF] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E3A8A] disabled:cursor-not-allowed disabled:opacity-50 dark:bg-[#2563EB] dark:hover:bg-[#1D4ED8]"
            >
              <Play className="h-5 w-5 fill-current" aria-hidden="true" />
              <span>{t.startGame}</span>
            </button>
          </div>
        </section>
      ) : sessionPhase === 'gameover' ? (
        <section
          aria-label="Game Over summary"
          className="rounded-2xl border border-[#E2E6EC] bg-white p-7 text-center shadow-xs dark:border-[#232D3F] dark:bg-[#131A26] sm:p-10"
        >
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-[#FEF2F2] text-[#DC2626] dark:bg-[#7F1D1D]/30 dark:text-[#F87171]">
            <Heart className="h-6 w-6" aria-hidden="true" />
          </div>
          <h2 className="font-display mt-4 text-2xl font-semibold text-[#111827] dark:text-[#F9FAFB] sm:text-3xl">
            {t.gameOverTitle}
          </h2>
          <p className="mx-auto mt-1.5 max-w-md text-sm text-[#4B5563] dark:text-[#9CA3AF]">
            {t.gameOverSubtitle}
          </p>

          <div className="mx-auto mt-6 grid max-w-xl grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-xl border border-[#E2E6EC] bg-[#F8FAFC] p-3.5 dark:border-[#232D3F] dark:bg-[#0B0F17]">
              <p className="text-xs text-[#6B7280] dark:text-[#9CA3AF]">{t.scoreStat}</p>
              <p className="mt-1 tabular-nums text-xl font-bold text-[#111827] dark:text-[#F9FAFB]">
                {sessionHits}
              </p>
            </div>
            <div className="rounded-xl border border-[#E2E6EC] bg-[#F8FAFC] p-3.5 dark:border-[#232D3F] dark:bg-[#0B0F17]">
              <p className="text-xs text-[#6B7280] dark:text-[#9CA3AF]">{t.accuracyStat}</p>
              <p className="mt-1 tabular-nums text-xl font-bold text-[#111827] dark:text-[#F9FAFB]">
                {sessionAccuracy}%
              </p>
            </div>
            <div className="rounded-xl border border-[#E2E6EC] bg-[#F8FAFC] p-3.5 dark:border-[#232D3F] dark:bg-[#0B0F17]">
              <p className="text-xs text-[#6B7280] dark:text-[#9CA3AF]">{t.xpEarnedStat}</p>
              <p className="mt-1 tabular-nums text-xl font-bold text-[#1E3A8A] dark:text-[#60A5FA]">
                +{sessionXp}
              </p>
            </div>
            <div className="rounded-xl border border-[#E2E6EC] bg-[#F8FAFC] p-3.5 dark:border-[#232D3F] dark:bg-[#0B0F17]">
              <p className="text-xs text-[#6B7280] dark:text-[#9CA3AF]">{t.bestComboStat}</p>
              <p className="mt-1 tabular-nums text-xl font-bold text-[#B45309] dark:text-[#FCD34D]">
                {bestStreak}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleStartGame}
            className="mt-7 inline-flex min-h-11 items-center gap-2 rounded-lg bg-[#1E3A8A] px-6 py-2.5 text-sm font-medium text-white transition-colors hover:bg-[#1E40AF] dark:bg-[#2563EB] dark:hover:bg-[#1D4ED8]"
          >
            <RotateCcw className="h-4 w-4" aria-hidden="true" />
            <span>{t.playAgain}</span>
          </button>
        </section>
      ) : (
        <div key={runNonce}>
          {activeGame === 'sniper' && (
            <AudioSniperGame
              pool={pool}
              allTerms={allTerms}
              accent={accent}
              voiceURI={voiceURI}
              repeatTwice={repeatTwice}
              lang={lang}
              dict={dict}
              disabled={false}
              onCorrectHit={handleCorrectHit}
              onWrongHit={handleWrongHit}
            />
          )}

          {activeGame === 'builder' && (
            <WordBuilderGame
              pool={pool}
              accent={accent}
              voiceURI={voiceURI}
              repeatTwice={repeatTwice}
              lang={lang}
              dict={dict}
              disabled={false}
              onCorrectHit={handleCorrectHit}
              onWrongHit={handleWrongHit}
            />
          )}

          {activeGame === 'blitz' && (
            <SpeedMatchBlitzGame
              pool={pool}
              sheetFilter={sheetFilter}
              masteredIds={masteredIds}
              accent={accent}
              voiceURI={voiceURI}
              repeatTwice={repeatTwice}
              lang={lang}
              dict={dict}
              disabled={false}
              onPairMatch={handleBlitzPairMatch}
              onPairMismatch={handleWrongHit}
            />
          )}
        </div>
      )}
    </div>
  );
}
