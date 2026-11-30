import { BookOpen, CheckCircle2, Layers, Zap } from 'lucide-react';
import type { StudyMode } from './Header';
import type { UiDictionary, UiLanguage } from '../utils/i18n';

interface MobileBottomNavProps {
  activeMode: StudyMode;
  onModeChange: (mode: StudyMode) => void;
  lang: UiLanguage;
  dict: UiDictionary;
}

export function MobileBottomNav({
  activeMode,
  onModeChange,
  lang,
  dict,
}: MobileBottomNavProps) {
  const navItems: Array<{
    id: StudyMode;
    label: string;
    fullLabel: string;
    icon: typeof Layers;
  }> = [
    {
      id: 'flashcards',
      label: dict.nav.flashcards,
      fullLabel: dict.nav.flashcards,
      icon: Layers,
    },
    {
      id: 'list',
      label: lang === 'ar' ? 'المصطلحات' : dict.nav.termIndex,
      fullLabel: dict.nav.termIndex,
      icon: BookOpen,
    },
    {
      id: 'quiz',
      label: dict.nav.quickQuiz,
      fullLabel: dict.nav.quickQuiz,
      icon: CheckCircle2,
    },
    {
      id: 'smart',
      label: lang === 'ar' ? dict.nav.smartMemorize : 'Memorize',
      fullLabel: dict.nav.smartMemorize,
      icon: Zap,
    },
  ];

  const activeIndex = Math.max(
    0,
    navItems.findIndex((item) => item.id === activeMode)
  );
  const isRtl = lang === 'ar';
  const indicatorShift = isRtl ? -activeIndex * 100 : activeIndex * 100;

  return (
    <div className="pb-safe pointer-events-none fixed inset-x-0 bottom-0 z-40 px-3 pb-2.5 md:hidden">
      <nav
        aria-label={dict.nav.mobileStudyModesAria}
        data-floating-bottom-dock="true"
        className="pointer-events-auto mx-auto max-w-md rounded-2xl border border-[#D8C59B]/80 bg-[#FFFDF9]/82 p-1.5 shadow-[0_12px_36px_-10px_rgba(28,25,23,0.22),0_0_0_1px_rgba(212,175,55,0.12)] backdrop-blur-xl transition-colors duration-200 dark:border-amber-400/20 dark:bg-[#15181E]/78 dark:shadow-[0_14px_40px_-10px_rgba(0,0,0,0.75),0_0_24px_-12px_rgba(212,175,55,0.28)]"
      >
        <div className="relative grid grid-cols-4 items-stretch">
          {/* Animated Glowing Gold Active Pill Indicator */}
          <div
            aria-hidden="true"
            style={{
              transform: `translateX(${indicatorShift}%)`,
            }}
            className="pointer-events-none absolute inset-y-0 start-0 w-1/4 p-0.5 transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)]"
          >
            <div className="h-full w-full rounded-xl border border-[#9A6B1E]/30 bg-gradient-to-b from-[#FBF4E2] to-[#F3E4BF]/90 shadow-[0_2px_12px_-3px_rgba(154,107,30,0.32)] dark:border-[#D4AF37]/35 dark:bg-gradient-to-b dark:from-[#D4AF37]/24 dark:to-[#D4AF37]/10 dark:shadow-[0_0_18px_-4px_rgba(212,175,55,0.45)]" />
          </div>

          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeMode === item.id;
            return (
              <button
                key={item.id}
                type="button"
                aria-label={item.fullLabel}
                aria-current={isActive ? 'page' : undefined}
                onClick={() => onModeChange(item.id)}
                className={`relative z-10 flex min-h-[52px] flex-col items-center justify-center gap-0.5 rounded-xl px-1 py-1.5 text-center transition-all duration-150 active:scale-[0.96] focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#9A6B1E] dark:focus-visible:outline-[#D4AF37] ${
                  isActive
                    ? 'text-[#7F1D1D] dark:text-[#FDE68A]'
                    : 'text-[#6B6258] hover:text-[#1C1917] dark:text-[#9CA3AF] dark:hover:text-[#F5F3EF]'
                }`}
              >
                <Icon
                  className={`h-[19px] w-[19px] shrink-0 transition-transform duration-200 ${
                    isActive
                      ? 'scale-105 stroke-[2.25] text-[#9A6B1E] dark:text-[#D4AF37]'
                      : 'stroke-[1.85]'
                  }`}
                  aria-hidden="true"
                />
                <span className="max-w-full whitespace-nowrap px-0.5 text-[10.5px] font-semibold leading-tight tracking-tight">
                  {item.label}
                </span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}
