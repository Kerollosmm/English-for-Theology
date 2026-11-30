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
import type { SheetFilter, SheetInfo, TermEntry } from '../data/terminologyTypes';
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
  sheetList: readonly SheetInfo[];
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
  sheetList,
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
  const activeSheetInfo = useMemo(
    () => getSheetInfo(sheetFilter, sheetList),
    [sheetFilter, sheetList]
  );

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
          <h1 className="font-display text-2xl font-semibold tracking-tight text-[#1C1917] dark:text-[#F5F3EF] sm:text-3xl">
            {t.title}
          </h1>
          <p className="mt-1 text-sm text-[#57534E] dark:text-[#9CA3AF]">
            {t.subtitle}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            aria-pressed={!sfxMuted}
            onClick={onToggleSfxMuted}
            className="inline-flex min-h-10 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl border border-[#D8C59B]/75 bg-[#FFFDF9]/80 px-3 py-1.5 text-xs font-medium text-[#44403C] backdrop-blur-md transition-all duration-150 hover:border-[#9A6B1E]/40 hover:bg-[#F4EEE1] active:scale-[0.96] dark:border-amber-400/20 dark:bg-[#15181E]/75 dark:text-[#D6D3CD] dark:hover:border-[#D4AF37]/35 dark:hover:bg-[#1C2029]"
          >
            {sfxMuted ? (
              <VolumeX className="h-3.5 w-3.5 text-[#78716C] dark:text-[#9CA3AF]" aria-hidden="true" />
            ) : (
              <Volume2 className="h-3.5 w-3.5 text-[#9A6B1E] dark:text-[#D4AF37]" aria-hidden="true" />
            )}
            <span>{sfxMuted ? t.sfxOff : t.sfxOn}</span>
          </button>

          {sessionPhase !== 'ready' && (
            <button
              type="button"
              onClick={handleReturnToReady}
              className="inline-flex min-h-10 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl border border-[#D8C59B]/75 bg-[#FFFDF9]/80 px-3 py-1.5 text-xs font-medium text-[#44403C] backdrop-blur-md transition-all duration-150 hover:border-[#9A6B1E]/40 hover:bg-[#F4EEE1] active:scale-[0.96] dark:border-amber-400/20 dark:bg-[#15181E]/75 dark:text-[#D6D3CD] dark:hover:border-[#D4AF37]/35 dark:hover:bg-[#1C2029]"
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
        className="manuscript-folio mb-5 grid grid-cols-1 gap-3 rounded-2xl border border-[#D8C59B]/75 bg-[#FFFDF9]/80 p-4 backdrop-blur-xl transition-all duration-200 dark:border-amber-400/20 dark:bg-[#15181E]/75 md:grid-cols-3 md:items-center"
      >
        {/* Hearts / Lives */}
        <div className="flex items-center justify-between md:justify-start md:gap-3">
          <span className="text-xs font-medium text-[#57534E] dark:text-[#9CA3AF]">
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
                      ? 'fill-[#991B1B] text-[#991B1B] dark:fill-[#F87171] dark:text-[#F87171]'
                      : 'text-[#DDD4BE] dark:text-[#2A303C]'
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
            <span className="text-[#9A6B1E] dark:text-[#D4AF37]">
              {t.levelLabel(levelInfo.level)}
            </span>
            <span className="tabular-nums text-[#57534E] dark:text-[#9CA3AF]">
              {t.xpLabel(totalXp)} · {t.xpToNext(levelInfo.currentLevelXp, levelInfo.xpForNextLevel)}
            </span>
          </div>
          <div
            role="progressbar"
            aria-label="Level XP progress"
            aria-valuenow={levelInfo.progressPct}
            aria-valuemin={0}
            aria-valuemax={100}
            className="h-2 w-full overflow-hidden rounded-full bg-[#EFE8D8] dark:bg-[#1C2029]"
          >
            <div
              className="h-full rounded-full bg-[#9A6B1E] transition-[width] duration-300 dark:bg-[#D4AF37]"
              style={{ width: `${levelInfo.progressPct}%` }}
            />
          </div>
        </div>

        {/* Combo Multiplier & Streak */}
        <div className="flex items-center justify-between md:justify-end md:gap-3">
          <span className="tabular-nums text-xs font-medium text-[#57534E] dark:text-[#9CA3AF]">
            {t.streakLabel(streak)}
          </span>
          <span
            className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-semibold tabular-nums transition-colors ${
              comboMultiplier >= 2
                ? 'border-[#9A6B1E]/40 bg-[#FBF4E2] text-[#7F1D1D] dark:border-[#D4AF37]/40 dark:bg-[#D4AF37]/15 dark:text-[#FBBF24]'
                : 'border-[#E6DEC8] bg-[#F4EEE1] text-[#57534E] dark:border-[#D4AF37]/15 dark:bg-[#101318] dark:text-[#9CA3AF]'
            }`}
          >
            <Flame
              className={`h-3.5 w-3.5 ${
                comboMultiplier >= 2
                  ? 'fill-[#B45309] text-[#B45309] dark:fill-[#FBBF24] dark:text-[#FBBF24]'
                  : 'text-[#78716C] dark:text-[#9CA3AF]'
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
              className={`flex items-center gap-3 rounded-xl border px-4 py-3 text-start backdrop-blur-md transition-all duration-150 active:scale-[0.96] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#9A6B1E] dark:focus-visible:outline-[#D4AF37] ${
                active
                  ? 'border-[#9A6B1E] bg-[#FBF4E2]/85 text-[#1C1917] shadow-xs dark:border-[#D4AF37]/60 dark:bg-[#D4AF37]/14 dark:text-[#F5F3EF]'
                  : 'border-[#D8C59B]/70 bg-[#FFFDF9]/80 text-[#44403C] hover:border-[#9A6B1E]/40 hover:bg-[#F4EEE1]/75 dark:border-amber-400/20 dark:bg-[#15181E]/75 dark:text-[#D6D3CD] dark:hover:border-[#D4AF37]/30 dark:hover:bg-[#1C2029]'
              }`}
            >
              <span
                className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg transition-colors ${
                  active
                    ? 'bg-[#9A6B1E] text-[#FFFDF9] dark:bg-[#D4AF37] dark:text-[#0D0F12]'
                    : 'bg-[#F4EEE1] text-[#57534E] dark:bg-[#101318] dark:text-[#9CA3AF]'
                }`}
              >
                <Icon className="h-4 w-4" aria-hidden="true" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-semibold">
                  {game.label}
                </span>
                <span className="block truncate text-xs text-[#78716C] dark:text-[#9CA3AF]">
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
          className="manuscript-folio relative overflow-hidden rounded-2xl border border-[#D8C59B]/75 bg-[#FFFDF9]/80 px-6 py-10 text-center backdrop-blur-xl transition-all duration-200 dark:border-amber-400/20 dark:bg-[#15181E]/75 sm:px-10 sm:py-12"
        >
          {/* Delicate manuscript corner filigree accents */}
          <span
            aria-hidden="true"
            className="pointer-events-none absolute top-3 left-3 h-3 w-3 border-t border-l border-[#9A6B1E]/35 dark:border-[#D4AF37]/30"
          />
          <span
            aria-hidden="true"
            className="pointer-events-none absolute top-3 right-3 h-3 w-3 border-t border-r border-[#9A6B1E]/35 dark:border-[#D4AF37]/30"
          />
          <span
            aria-hidden="true"
            className="pointer-events-none absolute bottom-3 left-3 h-3 w-3 border-b border-l border-[#9A6B1E]/35 dark:border-[#D4AF37]/30"
          />
          <span
            aria-hidden="true"
            className="pointer-events-none absolute bottom-3 right-3 h-3 w-3 border-b border-r border-[#9A6B1E]/35 dark:border-[#D4AF37]/30"
          />

          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-[#9A6B1E]/25 bg-[#FBF4E2] text-[#9A6B1E] dark:border-[#D4AF37]/25 dark:bg-[#D4AF37]/12 dark:text-[#D4AF37]">
            <ActiveGameIcon className="h-7 w-7" aria-hidden="true" />
          </div>

          <h2 className="font-display mt-4 text-2xl font-semibold tracking-tight text-[#1C1917] dark:text-[#F5F3EF] sm:text-3xl">
            {activeGameMeta.label}
          </h2>

          <p className="mx-auto mt-2 max-w-xl text-sm leading-relaxed text-[#57534E] dark:text-[#9CA3AF] sm:text-base">
            {activeGameMeta.rule}
          </p>

          {/* Unboxed Session Metadata Row: Active Sheet · 3 Hearts · Best Record */}
          <div className="mt-6 flex flex-wrap items-center justify-center gap-x-4 gap-y-2 text-xs font-medium text-[#57534E] dark:text-[#9CA3AF] sm:text-sm">
            <span className="font-semibold text-[#1C1917] dark:text-[#F5F3EF]">
              {getLocalizedSheetLabel(
                activeSheetInfo.sheetNumber,
                lang,
                activeSheetInfo.customLabel
              )}{' '}
              ({pool.length} {dict.toolbar.termsWord})
            </span>
            <span aria-hidden="true" className="text-[#D6C7A3] dark:text-[#D4AF37]/35">
              ·
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Heart
                className="h-3.5 w-3.5 fill-[#991B1B] text-[#991B1B] dark:fill-[#F87171] dark:text-[#F87171]"
                aria-hidden="true"
              />
              <span>{t.readyLivesInfo}</span>
            </span>
            <span aria-hidden="true" className="text-[#D6C7A3] dark:text-[#D4AF37]/35">
              ·
            </span>
            <span className="inline-flex items-center gap-1.5">
              <Trophy
                className="h-3.5 w-3.5 text-[#9A6B1E] dark:text-[#D4AF37]"
                aria-hidden="true"
              />
              <span>
                {t.readyBestRecordLabel}:{' '}
                <strong className="tabular-nums font-semibold text-[#1C1917] dark:text-[#F5F3EF]">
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
              className="cta-gold-shimmer inline-flex min-h-12 items-center justify-center gap-2.5 rounded-xl bg-[#9A6B1E] px-8 py-3 text-base font-semibold text-[#FFFDF9] shadow-xs transition-all duration-150 hover:bg-[#825816] active:scale-[0.96] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#9A6B1E] disabled:cursor-not-allowed disabled:opacity-50 dark:bg-[#D4AF37] dark:text-[#0D0F12] dark:hover:bg-[#E2C15A] dark:focus-visible:outline-[#D4AF37]"
            >
              <Play className="h-5 w-5 fill-current" aria-hidden="true" />
              <span>{t.startGame}</span>
            </button>
          </div>
        </section>
      ) : sessionPhase === 'gameover' ? (
        <section
          aria-label="Game Over summary"
          className="manuscript-folio rounded-2xl border border-[#D8C59B]/75 bg-[#FFFDF9]/80 p-7 text-center backdrop-blur-xl transition-all duration-200 dark:border-amber-400/20 dark:bg-[#15181E]/75 sm:p-10"
        >
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border border-[#7F1D1D]/20 bg-[#FDF2F2] text-[#7F1D1D] dark:border-[#F87171]/25 dark:bg-[#7F1D1D]/25 dark:text-[#F87171]">
            <Heart className="h-6 w-6" aria-hidden="true" />
          </div>
          <h2 className="font-display mt-4 text-2xl font-semibold text-[#1C1917] dark:text-[#F5F3EF] sm:text-3xl">
            {t.gameOverTitle}
          </h2>
          <p className="mx-auto mt-1.5 max-w-md text-sm text-[#57534E] dark:text-[#9CA3AF]">
            {t.gameOverSubtitle}
          </p>

          <div className="mx-auto mt-6 grid max-w-xl grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="rounded-xl border border-[#E6DEC8] bg-[#F4EEE1]/70 p-3.5 dark:border-[#D4AF37]/15 dark:bg-[#101318]">
              <p className="text-xs text-[#78716C] dark:text-[#9CA3AF]">{t.scoreStat}</p>
              <p className="mt-1 tabular-nums text-xl font-bold text-[#1C1917] dark:text-[#F5F3EF]">
                {sessionHits}
              </p>
            </div>
            <div className="rounded-xl border border-[#E6DEC8] bg-[#F4EEE1]/70 p-3.5 dark:border-[#D4AF37]/15 dark:bg-[#101318]">
              <p className="text-xs text-[#78716C] dark:text-[#9CA3AF]">{t.accuracyStat}</p>
              <p className="mt-1 tabular-nums text-xl font-bold text-[#1C1917] dark:text-[#F5F3EF]">
                {sessionAccuracy}%
              </p>
            </div>
            <div className="rounded-xl border border-[#E6DEC8] bg-[#F4EEE1]/70 p-3.5 dark:border-[#D4AF37]/15 dark:bg-[#101318]">
              <p className="text-xs text-[#78716C] dark:text-[#9CA3AF]">{t.xpEarnedStat}</p>
              <p className="mt-1 tabular-nums text-xl font-bold text-[#9A6B1E] dark:text-[#D4AF37]">
                +{sessionXp}
              </p>
            </div>
            <div className="rounded-xl border border-[#E6DEC8] bg-[#F4EEE1]/70 p-3.5 dark:border-[#D4AF37]/15 dark:bg-[#101318]">
              <p className="text-xs text-[#78716C] dark:text-[#9CA3AF]">{t.bestComboStat}</p>
              <p className="mt-1 tabular-nums text-xl font-bold text-[#7F1D1D] dark:text-[#FBBF24]">
                {bestStreak}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleStartGame}
            className="cta-gold-shimmer mt-7 inline-flex min-h-11 items-center gap-2 rounded-xl bg-[#9A6B1E] px-6 py-2.5 text-sm font-semibold text-[#FFFDF9] transition-all duration-150 hover:bg-[#825816] active:scale-[0.96] dark:bg-[#D4AF37] dark:text-[#0D0F12] dark:hover:bg-[#E2C15A]"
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
