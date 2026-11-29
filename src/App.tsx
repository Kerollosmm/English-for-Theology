import { useCallback, useEffect, useMemo, useState } from 'react';
import { TERMINOLOGY_DATA } from './data/terminology';
import {
  computeMasteryStats,
  filterTermsBySheet,
  type SheetFilter,
} from './utils/studyLogic';
import { speechEngine, type VoiceAccent } from './utils/speechEngine';
import { Header, type StudyMode } from './components/Header';
import { StudyToolbar } from './components/StudyToolbar';
import { FlashcardView } from './components/FlashcardView';
import { TermListView } from './components/TermListView';
import { QuizView } from './components/QuizView';

const STORAGE_KEYS = {
  theme: 'st250-theme',
  mastered: 'st250-mastered-ids',
  accent: 'st250-voice-accent',
  voiceURI: 'st250-male-voice-uri',
  repeat: 'st250-repeat-twice',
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
  const [masteredIds, setMasteredIds] = useState<Set<string>>(readSavedMastered);
  const [accent, setAccent] = useState<VoiceAccent>(readSavedAccent);
  const [selectedVoiceURI, setSelectedVoiceURI] = useState<string | null>(
    readSavedVoiceURI
  );
  const [repeatTwice, setRepeatTwice] = useState<boolean>(readSavedRepeat);
  const [focusedTermId, setFocusedTermId] = useState<string | null>(null);

  // Sync dark mode class on <html> and persist preference
  useEffect(() => {
    const root = document.documentElement;
    if (isDark) {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      localStorage.setItem(STORAGE_KEYS.theme, isDark ? 'dark' : 'light');
    } catch {
      // Ignore
    }
  }, [isDark]);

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

  const handleModeChange = useCallback((mode: StudyMode) => {
    speechEngine.cancel();
    setActiveMode(mode);
  }, []);

  const handleInspectTerm = useCallback((termId: string) => {
    speechEngine.cancel();
    setFocusedTermId(termId);
    setActiveMode('flashcards');
  }, []);

  const handleClearInitialTerm = useCallback(() => {
    setFocusedTermId(null);
  }, []);

  return (
    <div className="flex min-h-screen flex-col bg-[#F8F9FA] text-[#111827] transition-colors dark:bg-[#0B0F17] dark:text-[#F3F4F6]">
      <Header
        activeMode={activeMode}
        onModeChange={handleModeChange}
        isDark={isDark}
        onToggleTheme={() => setIsDark((prev) => !prev)}
      />

      <StudyToolbar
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
      />

      <main className="flex-1">
        {activeMode === 'flashcards' && (
          <FlashcardView
            terms={activeSheetTerms}
            masteredIds={masteredIds}
            onToggleMastered={handleToggleMastered}
            accent={accent}
            voiceURI={selectedVoiceURI}
            repeatTwice={repeatTwice}
            initialTermId={focusedTermId}
            onClearInitialTerm={handleClearInitialTerm}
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
          />
        )}

        {activeMode === 'quiz' && (
          <QuizView
            pool={activeSheetTerms}
            allTerms={TERMINOLOGY_DATA}
            accent={accent}
            voiceURI={selectedVoiceURI}
            repeatTwice={repeatTwice}
          />
        )}
      </main>

      <footer className="border-t border-[#E2E6EC] py-5 text-center text-xs text-[#6B7280] dark:border-[#232D3F] dark:text-[#9CA3AF]">
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          Tyrannus&rsquo; Orthodox Theological Seminary · English for Theology ST250 · Sheets 1–4 &amp; 7–12 ({TERMINOLOGY_DATA.length} Terms)
        </div>
      </footer>
    </div>
  );
}
