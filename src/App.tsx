import { useCallback, useEffect, useMemo, useState } from 'react';
import { SHEET_LIST, TERMINOLOGY_DATA } from './data/terminology';
import {
  computeMasteryStats,
  filterTermsBySheet,
  type SheetFilter,
} from './utils/studyLogic';
import { speechEngine, type VoiceAccent } from './utils/speechEngine';
import {
  readSavedSfxMuted,
  SFX_MUTED_STORAGE_KEY,
  soundEffects,
} from './utils/soundEffects';
import {
  getDictionary,
  UI_LANGUAGE_STORAGE_KEY,
  type UiLanguage,
} from './utils/i18n';
import { Header, type StudyMode } from './components/Header';
import { MobileBottomNav } from './components/MobileBottomNav';
import { OfflineIndicator, PWAInstallButton } from './components/PWAInstallPrompt';
import { StudyToolbar } from './components/StudyToolbar';
import { FlashcardView } from './components/FlashcardView';
import { TermListView } from './components/TermListView';
import { QuizView } from './components/QuizView';
import { SmartMemorizeView } from './components/SmartMemorizeView';
import { GlobalSearchModal } from './components/GlobalSearchModal';

const STORAGE_KEYS = {
  theme: 'st250-theme',
  mastered: 'st250-mastered-ids',
  accent: 'st250-voice-accent',
  voiceURI: 'st250-male-voice-uri',
  repeat: 'st250-repeat-twice',
  lang: UI_LANGUAGE_STORAGE_KEY,
} as const;

function readSavedMastered(): Set<string> {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.mastered);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return new Set(parsed.filter((item): item is string => typeof item === 'string'));
    }
  } catch {
    // Ignore storage access failures
  }
  return new Set();
}

function readInitialTheme(): boolean {
  try {
    const saved = localStorage.getItem(STORAGE_KEYS.theme);
    if (saved === 'dark') return true;
    if (saved === 'light') return false;
  } catch {
    // Ignore
  }
  return (
    typeof document !== 'undefined' &&
    document.documentElement.classList.contains('dark')
  );
}

function readInitialLang(): UiLanguage {
  try {
    const saved = localStorage.getItem(STORAGE_KEYS.lang);
    if (saved === 'ar' || saved === 'en') return saved;
  } catch {
    // Ignore
  }
  return 'en';
}

function readSavedAccent(): VoiceAccent {
  try {
    const saved = localStorage.getItem(STORAGE_KEYS.accent);
    if (saved === 'en-GB' || saved === 'en-US') return saved;
  } catch {
    // Ignore
  }
  return 'en-US';
}

function readSavedVoiceURI(): string | null {
  try {
    const saved = localStorage.getItem(STORAGE_KEYS.voiceURI);
    return saved && saved.trim().length > 0 ? saved : null;
  } catch {
    return null;
  }
}

function readSavedRepeat(): boolean {
  try {
    return localStorage.getItem(STORAGE_KEYS.repeat) === 'true';
  } catch {
    return false;
  }
}

export default function App() {
  const [activeMode, setActiveMode] = useState<StudyMode>('flashcards');
  const [sheetFilter, setSheetFilter] = useState<SheetFilter>('all');
  const [isDark, setIsDark] = useState<boolean>(readInitialTheme);
  const [uiLang, setUiLang] = useState<UiLanguage>(readInitialLang);
  const [masteredIds, setMasteredIds] = useState<Set<string>>(readSavedMastered);
  const [accent, setAccent] = useState<VoiceAccent>(readSavedAccent);
  const [selectedVoiceURI, setSelectedVoiceURI] = useState<string | null>(
    readSavedVoiceURI
  );
  const [repeatTwice, setRepeatTwice] = useState<boolean>(readSavedRepeat);
  const [sfxMuted, setSfxMuted] = useState<boolean>(readSavedSfxMuted);
  const [focusedTermId, setFocusedTermId] = useState<string | null>(null);
  const [isSearchOpen, setIsSearchOpen] = useState<boolean>(false);

  const dict = useMemo(() => getDictionary(uiLang), [uiLang]);

  // Global Quick Search shortcut (Ctrl+K / Cmd+K) usable from any tab
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setIsSearchOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // Sync dark mode class on <html>, mobile theme-color meta, and persist preference
  useEffect(() => {
    const root = document.documentElement;
    if (isDark) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    const themeMeta = document.getElementById('app-theme-color');
    if (themeMeta) {
      themeMeta.setAttribute('content', isDark ? '#0D0F12' : '#F7F3EA');
    }
    try {
      localStorage.setItem(STORAGE_KEYS.theme, isDark ? 'dark' : 'light');
    } catch {
      // Ignore
    }
  }, [isDark]);

  // Unlock mobile window.speechSynthesis and Web Audio on the very first user tap
  useEffect(() => {
    const handleFirstGesture = () => {
      speechEngine.unlock();
      soundEffects.unlock();
      window.removeEventListener('touchstart', handleFirstGesture, true);
      window.removeEventListener('pointerdown', handleFirstGesture, true);
    };
    window.addEventListener('touchstart', handleFirstGesture, {
      capture: true,
      passive: true,
    });
    window.addEventListener('pointerdown', handleFirstGesture, {
      capture: true,
      passive: true,
    });
    return () => {
      window.removeEventListener('touchstart', handleFirstGesture, true);
      window.removeEventListener('pointerdown', handleFirstGesture, true);
    };
  }, []);

  // Sync UI language (lang + dir="rtl"|"ltr") on <html> and persist preference
  useEffect(() => {
    const root = document.documentElement;
    root.lang = uiLang;
    root.dir = uiLang === 'ar' ? 'rtl' : 'ltr';
    try {
      localStorage.setItem(STORAGE_KEYS.lang, uiLang);
    } catch {
      // Ignore
    }
  }, [uiLang]);

  // Persist mastered IDs
  useEffect(() => {
    try {
      localStorage.setItem(
        STORAGE_KEYS.mastered,
        JSON.stringify(Array.from(masteredIds))
      );
    } catch {
      // Ignore
    }
  }, [masteredIds]);

  // Persist voice accent, selected male voice URI, and repeat toggle
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.accent, accent);
      if (selectedVoiceURI) {
        localStorage.setItem(STORAGE_KEYS.voiceURI, selectedVoiceURI);
      } else {
        localStorage.removeItem(STORAGE_KEYS.voiceURI);
      }
      localStorage.setItem(STORAGE_KEYS.repeat, String(repeatTwice));
    } catch {
      // Ignore
    }
  }, [accent, selectedVoiceURI, repeatTwice]);

  // Sync shared SFX mute toggle across Quick Quiz and Smart Memorize
  useEffect(() => {
    soundEffects.setMuted(sfxMuted);
    try {
      localStorage.setItem(SFX_MUTED_STORAGE_KEY, String(sfxMuted));
    } catch {
      // Ignore
    }
  }, [sfxMuted]);

  const activeSheetTerms = useMemo(
    () => filterTermsBySheet(TERMINOLOGY_DATA, sheetFilter),
    [sheetFilter]
  );

  const masteryStats = useMemo(
    () => computeMasteryStats(activeSheetTerms, masteredIds),
    [activeSheetTerms, masteredIds]
  );

  const handleToggleMastered = useCallback((id: string) => {
    setMasteredIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  }, []);

  const handleMarkMastered = useCallback((id: string) => {
    setMasteredIds((prev) => {
      if (prev.has(id)) return prev;
      const next = new Set(prev);
      next.add(id);
      return next;
    });
  }, []);

  const handleModeChange = useCallback((mode: StudyMode) => {
    speechEngine.cancel();
    setActiveMode(mode);
  }, []);

  const handleInspectTerm = useCallback(
    (termId: string) => {
      speechEngine.cancel();
      // If active sheet filter excludes the chosen term, reset to All Sheets so it opens immediately
      if (!activeSheetTerms.some((term) => term.id === termId)) {
        setSheetFilter('all');
      }
      setFocusedTermId(termId);
      setActiveMode('flashcards');
    },
    [activeSheetTerms]
  );

  const handleClearInitialTerm = useCallback(() => {
    setFocusedTermId(null);
  }, []);

  return (
    <div className="relative flex min-h-screen flex-col overflow-x-clip bg-[#F7F3EA] text-[#1C1917] transition-colors duration-200 dark:bg-[#0D0F12] dark:text-[#F5F3EF]">
      {/* Ambient Drifting Radial Background Glow Orbs (for authentic glassmorphism refraction) */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-0 overflow-hidden"
      >
        <div className="animate-ambient-orb-a absolute -top-24 -start-24 h-[340px] w-[340px] rounded-full bg-[radial-gradient(circle,rgba(212,175,55,0.22)_0%,rgba(180,83,9,0.06)_50%,transparent_72%)] blur-2xl dark:bg-[radial-gradient(circle,rgba(212,175,55,0.12)_0%,rgba(154,107,30,0.05)_50%,transparent_72%)] sm:h-[480px] sm:w-[480px]" />
        <div className="animate-ambient-orb-b absolute -bottom-28 -end-20 h-[360px] w-[360px] rounded-full bg-[radial-gradient(circle,rgba(180,120,40,0.16)_0%,rgba(127,29,29,0.05)_52%,transparent_72%)] blur-3xl dark:bg-[radial-gradient(circle,rgba(146,84,22,0.14)_0%,rgba(212,175,55,0.05)_48%,transparent_72%)] sm:h-[520px] sm:w-[520px]" />
      </div>

      <div className="relative z-10 flex min-h-screen flex-col">
        <Header
          activeMode={activeMode}
          onModeChange={handleModeChange}
          isDark={isDark}
          onToggleTheme={() => setIsDark((prev) => !prev)}
          lang={uiLang}
          onToggleLang={() => setUiLang((prev) => (prev === 'en' ? 'ar' : 'en'))}
          onOpenSearch={() => setIsSearchOpen(true)}
          allTerms={TERMINOLOGY_DATA}
          sheetList={SHEET_LIST}
          masteredIds={masteredIds}
          activeMasteryPct={masteryStats.percentage}
          sheetFilter={sheetFilter}
          onSheetFilterChange={(next) => {
            speechEngine.cancel();
            setSheetFilter(next);
          }}
          dict={dict}
        />

      <StudyToolbar
        allTerms={TERMINOLOGY_DATA}
        sheetList={SHEET_LIST}
        masteredIds={masteredIds}
        sheetFilter={sheetFilter}
        onSheetFilterChange={(next) => {
          speechEngine.cancel();
          setSheetFilter(next);
        }}
        accent={accent}
        onAccentChange={setAccent}
        selectedVoiceURI={selectedVoiceURI}
        onSelectedVoiceURIChange={setSelectedVoiceURI}
        repeatTwice={repeatTwice}
        onToggleRepeat={() => setRepeatTwice((prev) => !prev)}
        masteredCount={masteryStats.mastered}
        totalCount={masteryStats.total}
        lang={uiLang}
        dict={dict}
      />

      <main className="flex-1">
        <div key={`${activeMode}-${sheetFilter}`} className="animate-view-enter">
          {activeMode === 'flashcards' && (
            <FlashcardView
              terms={activeSheetTerms}
              masteredIds={masteredIds}
              onToggleMastered={handleToggleMastered}
              accent={accent}
              voiceURI={selectedVoiceURI}
              repeatTwice={repeatTwice}
              onToggleRepeat={() => setRepeatTwice((prev) => !prev)}
              initialTermId={focusedTermId}
              onClearInitialTerm={handleClearInitialTerm}
              lang={uiLang}
              dict={dict}
            />
          )}

          {activeMode === 'list' && (
            <TermListView
              allTerms={TERMINOLOGY_DATA}
              sheetFilter={sheetFilter}
              masteredIds={masteredIds}
              onToggleMastered={handleToggleMastered}
              accent={accent}
              voiceURI={selectedVoiceURI}
              repeatTwice={repeatTwice}
              onInspectTerm={handleInspectTerm}
              lang={uiLang}
              dict={dict}
            />
          )}

          {activeMode === 'quiz' && (
            <QuizView
              pool={activeSheetTerms}
              allTerms={TERMINOLOGY_DATA}
              accent={accent}
              voiceURI={selectedVoiceURI}
              repeatTwice={repeatTwice}
              sfxMuted={sfxMuted}
              onToggleSfxMuted={() => setSfxMuted((prev) => !prev)}
              lang={uiLang}
              dict={dict}
            />
          )}

          {activeMode === 'smart' && (
            <SmartMemorizeView
              pool={activeSheetTerms}
              allTerms={TERMINOLOGY_DATA}
              sheetList={SHEET_LIST}
              sheetFilter={sheetFilter}
              masteredIds={masteredIds}
              onMarkMastered={handleMarkMastered}
              accent={accent}
              voiceURI={selectedVoiceURI}
              repeatTwice={repeatTwice}
              sfxMuted={sfxMuted}
              onToggleSfxMuted={() => setSfxMuted((prev) => !prev)}
              lang={uiLang}
              dict={dict}
            />
          )}
        </div>
      </main>

      <footer className="border-t border-[#D8C59B]/55 bg-[#F7F3EA]/65 pb-32 pt-6 text-center text-xs text-[#78716C] backdrop-blur-md dark:border-amber-400/15 dark:bg-[#0D0F12]/65 dark:text-[#9CA3AF] md:py-5">
        <div className="mx-auto flex max-w-6xl flex-col items-center gap-3 px-4 sm:px-6">
          <PWAInstallButton dict={dict} />
          <div>{dict.footer(TERMINOLOGY_DATA.length)}</div>
        </div>
      </footer>

      <OfflineIndicator dict={dict} />

      <MobileBottomNav
        activeMode={activeMode}
        onModeChange={handleModeChange}
        lang={uiLang}
        dict={dict}
      />

      <GlobalSearchModal
        isOpen={isSearchOpen}
        onClose={() => setIsSearchOpen(false)}
        allTerms={TERMINOLOGY_DATA}
        masteredIds={masteredIds}
        accent={accent}
        voiceURI={selectedVoiceURI}
        repeatTwice={repeatTwice}
        onSelectTerm={handleInspectTerm}
        lang={uiLang}
        dict={dict}
      />
      </div>
    </div>
  );
}
