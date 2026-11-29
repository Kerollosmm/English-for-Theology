import { Sun, Moon } from 'lucide-react';

export type StudyMode = 'flashcards' | 'list' | 'quiz';

interface HeaderProps {
  activeMode: StudyMode;
  onModeChange: (mode: StudyMode) => void;
  isDark: boolean;
  onToggleTheme: () => void;
}

const NAV_ITEMS: { id: StudyMode; label: string }[] = [
  { id: 'flashcards', label: 'Flashcards' },
  { id: 'list', label: 'Term Index' },
  { id: 'quiz', label: 'Quick Quiz' },
];

export function Header({
  activeMode,
  onModeChange,
  isDark,
  onToggleTheme,
}: HeaderProps) {
  return (
    <header className="sticky top-0 z-30 border-b border-[#E2E6EC] bg-[#F8F9FA]/95 backdrop-blur-md dark:border-[#232D3F] dark:bg-[#0B0F17]/95">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="flex items-center justify-between gap-4 py-3 sm:gap-8 sm:py-3.5">
          {/* Zone 1: Single-line Brand Wordmark */}
          <button
            type="button"
            onClick={() => onModeChange('flashcards')}
            className="font-display shrink-0 whitespace-nowrap text-lg font-semibold tracking-tight text-[#111827] transition-colors hover:text-[#1E3A8A] focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#1E3A8A] dark:text-[#F3F4F6] dark:hover:text-[#60A5FA] sm:text-xl"
          >
            English for Theology
          </button>

          {/* Zone 2 (Desktop): Clean Single-Line Mode Navigation Links */}
          <nav
            aria-label="Study modes"
            className="hidden items-center gap-7 sm:flex"
          >
            {NAV_ITEMS.map((item) => {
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

          {/* Zone 3: Single Primary Utility Action (Theme Toggle) */}
          <div className="flex shrink-0 items-center">
            <button
              type="button"
              onClick={onToggleTheme}
              aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
              className="inline-flex min-h-9 shrink-0 items-center gap-2 whitespace-nowrap rounded-lg border border-[#E2E6EC] bg-white px-3 py-1.5 text-xs font-medium text-[#111827] transition-colors hover:bg-[#F1F5F9] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E3A8A] dark:border-[#232D3F] dark:bg-[#131A26] dark:text-[#F3F4F6] dark:hover:bg-[#1C2536] sm:min-h-10 sm:px-3.5 sm:py-2"
            >
              {isDark ? (
                <>
                  <Sun className="h-4 w-4 text-[#FBBF24]" aria-hidden="true" />
                  <span>Light</span>
                </>
              ) : (
                <>
                  <Moon className="h-4 w-4 text-[#1E3A8A]" aria-hidden="true" />
                  <span>Dark</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Mobile Mode Navigation Row (keeps mobile width overflow-free and under 15% sticky height cap) */}
        <nav
          aria-label="Mobile study modes"
          className="flex items-center justify-around border-t border-[#E2E6EC]/80 dark:border-[#232D3F]/80 sm:hidden"
        >
          {NAV_ITEMS.map((item) => {
            const isActive = activeMode === item.id;
            return (
              <button
                key={item.id}
                type="button"
                aria-current={isActive ? 'page' : undefined}
                onClick={() => onModeChange(item.id)}
                className={`relative min-h-10 flex-1 whitespace-nowrap py-2 text-center text-xs font-medium transition-colors ${
                  isActive
                    ? 'text-[#1E3A8A] dark:text-[#60A5FA]'
                    : 'text-[#4B5563] hover:text-[#111827] dark:text-[#9CA3AF]'
                }`}
              >
                {item.label}
                {isActive && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-x-4 bottom-0 h-0.5 bg-[#1E3A8A] dark:bg-[#60A5FA]"
                  />
                )}
              </button>
            );
          })}
        </nav>
      </div>
    </header>
  );
}
