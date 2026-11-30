import { Search, Sun, Moon } from 'lucide-react';
import type { SheetInfo, TermEntry } from '../data/terminology';
import type { SheetFilter } from '../utils/studyLogic';
import type { UiDictionary, UiLanguage } from '../utils/i18n';
import { BrandLogo } from './BrandLogo';
import { MasteryRingPopover } from './MasteryRingPopover';

export type StudyMode = 'flashcards' | 'list' | 'quiz' | 'smart';

interface HeaderProps {
  activeMode: StudyMode;
  onModeChange: (mode: StudyMode) => void;
  isDark: boolean;
  onToggleTheme: () => void;
  lang: UiLanguage;
  onToggleLang: () => void;
  onOpenSearch: () => void;
  allTerms: readonly TermEntry[];
  sheetList: readonly SheetInfo[];
  masteredIds: ReadonlySet<string>;
  activeMasteryPct: number;
  sheetFilter: SheetFilter;
  onSheetFilterChange: (filter: SheetFilter) => void;
  dict: UiDictionary;
}

export function Header({
  activeMode,
  onModeChange,
  isDark,
  onToggleTheme,
  lang,
  onToggleLang,
  onOpenSearch,
  allTerms,
  sheetList,
  masteredIds,
  activeMasteryPct,
  sheetFilter,
  onSheetFilterChange,
  dict,
}: HeaderProps) {
  const navItems: { id: StudyMode; label: string }[] = [
    { id: 'flashcards', label: dict.nav.flashcards },
    { id: 'list', label: dict.nav.termIndex },
    { id: 'quiz', label: dict.nav.quickQuiz },
    { id: 'smart', label: dict.nav.smartMemorize },
  ];

  return (
    <header className="pt-safe sticky top-0 z-30 border-b border-[#D8C59B]/65 bg-[#F7F3EA]/78 backdrop-blur-xl transition-colors duration-200 dark:border-amber-400/20 dark:bg-[#0D0F12]/78">
      <div className="mx-auto max-w-6xl px-3 sm:px-6">
        <div className="flex h-14 items-center justify-between gap-2 md:h-auto md:gap-6 md:py-3.5">
          {/* Zone 1: Custom SVG Brand Emblem + Compact Single-line Wordmark */}
          <button
            type="button"
            dir="ltr"
            onClick={() => onModeChange('flashcards')}
            className="group inline-flex min-h-[40px] min-w-0 shrink items-center gap-2 whitespace-nowrap rounded-lg text-left transition-transform duration-150 active:scale-[0.96] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#9A6B1E] dark:focus-visible:outline-[#D4AF37] sm:gap-2.5"
          >
            <BrandLogo className="h-7 w-7 shrink-0 shadow-xs transition-transform duration-200 group-hover:scale-[1.04] sm:h-9 sm:w-9" />
            <span className="font-display truncate text-[15px] font-semibold tracking-tight text-[#1C1917] transition-colors duration-200 group-hover:text-[#9A6B1E] dark:text-[#F5F3EF] dark:group-hover:text-[#D4AF37] sm:hidden">
              Theology
            </span>
            <span className="font-display hidden text-lg font-semibold tracking-tight text-[#1C1917] transition-colors duration-200 group-hover:text-[#9A6B1E] dark:text-[#F5F3EF] dark:group-hover:text-[#D4AF37] sm:inline lg:text-xl">
              English for Theology
            </span>
          </button>

          {/* Zone 2 (Desktop >= 768px): Clean Single-Line Mode Navigation Links */}
          <nav
            aria-label={dict.nav.studyModesAria}
            className="hidden items-center gap-6 md:flex lg:gap-7"
          >
            {navItems.map((item) => {
              const isActive = activeMode === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  aria-current={isActive ? 'page' : undefined}
                  onClick={() => onModeChange(item.id)}
                  className={`relative shrink-0 whitespace-nowrap py-1.5 text-sm font-medium transition-all duration-150 active:scale-[0.96] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#9A6B1E] dark:focus-visible:outline-[#D4AF37] ${
                    isActive
                      ? 'text-[#9A6B1E] dark:text-[#D4AF37]'
                      : 'text-[#57534E] hover:text-[#1C1917] dark:text-[#9CA3AF] dark:hover:text-[#F5F3EF]'
                  }`}
                >
                  {item.label}
                  {isActive && (
                    <span
                      aria-hidden="true"
                      className="absolute inset-x-0 -bottom-[15px] h-0.5 rounded-full bg-[#9A6B1E] dark:bg-[#D4AF37]"
                    />
                  )}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Mobile Mastery Ring + Quick Search + Compact EN|عربي & Dark/Light Cluster */}
          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            {/* Mobile-only Circular Mastery Ring in Header */}
            <div className="flex items-center md:hidden">
              <MasteryRingPopover
                allTerms={allTerms}
                sheetList={sheetList}
                masteredIds={masteredIds}
                activePercentage={activeMasteryPct}
                activeSheetFilter={sheetFilter}
                onSelectSheet={onSheetFilterChange}
                lang={lang}
                dict={dict}
              />
            </div>

            <button
              type="button"
              onClick={onOpenSearch}
              aria-label={dict.nav.quickSearchAria}
              title={dict.nav.quickSearchAria}
              data-global-search-trigger="true"
              className="inline-flex min-h-[40px] min-w-[40px] shrink-0 items-center justify-center gap-2 whitespace-nowrap rounded-xl border border-[#D8C59B]/75 bg-[#FFFDF9]/80 px-2.5 py-1.5 text-xs font-medium text-[#57534E] backdrop-blur-md transition-all duration-150 hover:border-[#D4AF37]/60 hover:bg-[#F4EEE1] hover:text-[#1C1917] active:scale-[0.96] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#9A6B1E] dark:border-amber-400/20 dark:bg-[#15181E]/75 dark:text-[#D6D3CD] dark:hover:border-amber-400/35 dark:hover:bg-[#1C2029] dark:hover:text-[#F5F3EF] dark:focus-visible:outline-[#D4AF37] sm:rounded-lg lg:px-3"
            >
              <Search className="h-4 w-4 text-[#9A6B1E] dark:text-[#D4AF37]" aria-hidden="true" />
              <span className="hidden lg:inline">{dict.nav.quickSearch}</span>
              <kbd
                dir="ltr"
                className="hidden rounded border border-[#E6DEC8] bg-[#F7F3EA] px-1.5 py-0.5 font-sans text-[10px] font-semibold text-[#78716C] dark:border-amber-500/20 dark:bg-[#0D0F12] dark:text-[#9CA3AF] lg:inline-block"
              >
                Ctrl K
              </kbd>
            </button>

            <button
              type="button"
              onClick={onToggleLang}
              aria-label={dict.nav.switchLanguageAria}
              dir="ltr"
              className="inline-flex min-h-[40px] shrink-0 items-center gap-1 whitespace-nowrap rounded-xl border border-[#D8C59B]/75 bg-[#FFFDF9]/80 px-2 py-1.5 text-xs font-medium backdrop-blur-md transition-all duration-150 hover:border-[#D4AF37]/60 hover:bg-[#F4EEE1] active:scale-[0.96] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#9A6B1E] dark:border-amber-400/20 dark:bg-[#15181E]/75 dark:hover:border-amber-400/35 dark:hover:bg-[#1C2029] dark:focus-visible:outline-[#D4AF37] sm:rounded-lg sm:px-3"
            >
              <span
                className={
                  lang === 'en'
                    ? 'font-semibold text-[#9A6B1E] dark:text-[#D4AF37]'
                    : 'text-[#78716C] dark:text-[#9CA3AF]'
                }
              >
                EN
              </span>
              <span aria-hidden="true" className="text-[#D8CCB0] dark:text-amber-500/25">
                |
              </span>
              <span
                className={`font-arabic ${
                  lang === 'ar'
                    ? 'font-semibold text-[#9A6B1E] dark:text-[#D4AF37]'
                    : 'text-[#78716C] dark:text-[#9CA3AF]'
                }`}
              >
                عربي
              </span>
            </button>

            <button
              type="button"
              onClick={onToggleTheme}
              aria-label={isDark ? dict.nav.switchToLight : dict.nav.switchToDark}
              className="inline-flex min-h-[40px] min-w-[40px] shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-xl border border-[#D8C59B]/75 bg-[#FFFDF9]/80 px-2.5 py-1.5 text-xs font-medium text-[#1C1917] backdrop-blur-md transition-all duration-150 hover:border-[#D4AF37]/60 hover:bg-[#F4EEE1] active:scale-[0.96] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#9A6B1E] dark:border-amber-400/20 dark:bg-[#15181E]/75 dark:text-[#F5F3EF] dark:hover:border-amber-400/35 dark:hover:bg-[#1C2029] dark:focus-visible:outline-[#D4AF37] sm:gap-2 sm:rounded-lg sm:px-3.5 sm:py-2"
            >
              {isDark ? (
                <>
                  <Sun className="h-4 w-4 text-[#D4AF37]" aria-hidden="true" />
                  <span className="hidden sm:inline">{dict.nav.light}</span>
                </>
              ) : (
                <>
                  <Moon className="h-4 w-4 text-[#7F1D1D]" aria-hidden="true" />
                  <span className="hidden sm:inline">{dict.nav.dark}</span>
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </header>
  );
}
