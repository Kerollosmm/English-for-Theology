import { Sun, Moon } from 'lucide-react';
import type { UiDictionary, UiLanguage } from '../utils/i18n';

export type StudyMode = 'flashcards' | 'list' | 'quiz' | 'smart';

interface HeaderProps {
  activeMode: StudyMode;
  onModeChange: (mode: StudyMode) => void;
  isDark: boolean;
  onToggleTheme: () => void;
  lang: UiLanguage;
  onToggleLang: () => void;
  dict: UiDictionary;
}

export function Header({
  activeMode,
  onModeChange,
  isDark,
  onToggleTheme,
  lang,
  onToggleLang,
  dict,
}: HeaderProps) {
  const navItems: { id: StudyMode; label: string }[] = [
    { id: 'flashcards', label: dict.nav.flashcards },
    { id: 'list', label: dict.nav.termIndex },
    { id: 'quiz', label: dict.nav.quickQuiz },
    { id: 'smart', label: dict.nav.smartMemorize },
  ];

  return (
    <header className="pt-safe sticky top-0 z-30 border-b border-[#E2E6EC] bg-[#F8F9FA]/95 backdrop-blur-md dark:border-[#232D3F] dark:bg-[#0B0F17]/95">
      <div className="mx-auto max-w-6xl px-3.5 sm:px-6">
        <div className="flex h-[54px] items-center justify-between gap-2 sm:h-auto sm:gap-6 sm:py-3.5">
          {/* Zone 1: Single-line Brand Wordmark */}
          <button
            type="button"
            dir="ltr"
            onClick={() => onModeChange('flashcards')}
            className="font-display min-h-[40px] shrink-0 whitespace-nowrap text-base font-semibold tracking-tight text-[#111827] transition-colors hover:text-[#1E3A8A] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#1E3A8A] dark:text-[#F3F4F6] dark:hover:text-[#60A5FA] sm:text-xl"
          >
            English for Theology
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
                  className={`relative shrink-0 whitespace-nowrap py-1.5 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#1E3A8A] ${
                    isActive
                      ? 'text-[#1E3A8A] dark:text-[#60A5FA]'
                      : 'text-[#4B5563] hover:text-[#111827] dark:text-[#9CA3AF] dark:hover:text-[#F3F4F6]'
                  }`}
                >
                  {item.label}
                  {isActive && (
                    <span
                      aria-hidden="true"
                      className="absolute inset-x-0 -bottom-[15px] h-0.5 bg-[#1E3A8A] dark:bg-[#60A5FA]"
                    />
                  )}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Language Switcher (EN | عربي) + Theme Toggle */}
          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={onToggleLang}
              aria-label={dict.nav.switchLanguageAria}
              dir="ltr"
              className="inline-flex min-h-[40px] shrink-0 items-center gap-1 whitespace-nowrap rounded-lg border border-[#E2E6EC] bg-white px-2.5 py-1.5 text-xs font-medium transition-colors hover:bg-[#F1F5F9] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E3A8A] dark:border-[#232D3F] dark:bg-[#131A26] dark:hover:bg-[#1C2536] sm:px-3"
            >
              <span
                className={
                  lang === 'en'
                    ? 'font-semibold text-[#1E3A8A] dark:text-[#60A5FA]'
                    : 'text-[#6B7280] dark:text-[#9CA3AF]'
                }
              >
                EN
              </span>
              <span aria-hidden="true" className="text-[#CBD5E1] dark:text-[#334155]">
                |
              </span>
              <span
                className={`font-arabic ${
                  lang === 'ar'
                    ? 'font-semibold text-[#1E3A8A] dark:text-[#60A5FA]'
                    : 'text-[#6B7280] dark:text-[#9CA3AF]'
                }`}
              >
                عربي
              </span>
            </button>

            <button
              type="button"
              onClick={onToggleTheme}
              aria-label={isDark ? dict.nav.switchToLight : dict.nav.switchToDark}
              className="inline-flex min-h-[40px] min-w-[40px] shrink-0 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-[#E2E6EC] bg-white px-2.5 py-1.5 text-xs font-medium text-[#111827] transition-colors hover:bg-[#F1F5F9] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E3A8A] dark:border-[#232D3F] dark:bg-[#131A26] dark:text-[#F3F4F6] dark:hover:bg-[#1C2536] sm:gap-2 sm:px-3.5 sm:py-2"
            >
              {isDark ? (
                <>
                  <Sun className="h-4 w-4 text-[#FBBF24]" aria-hidden="true" />
                  <span className="hidden sm:inline">{dict.nav.light}</span>
                </>
              ) : (
                <>
                  <Moon className="h-4 w-4 text-[#1E3A8A]" aria-hidden="true" />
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
