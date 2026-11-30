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

  return (
    <nav
      aria-label={dict.nav.mobileStudyModesAria}
      data-floating-bottom-dock="true"
      className="pb-safe fixed inset-x-0 bottom-0 z-40 border-t border-[#E5DEC9] bg-[#FFFFFF] dark:border-[#262B36] dark:bg-[#161920] md:hidden"
    >
      <div className="mx-auto grid max-w-md grid-cols-4 items-stretch px-1.5 py-1">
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
              className={`flex min-h-[52px] flex-col items-center justify-center gap-0.5 rounded-lg px-1 py-1.5 text-center focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#9A6B1E] dark:focus-visible:outline-[#D4AF37] ${
                isActive
                  ? 'bg-[#F7F4ED] text-[#7F1D1D] dark:bg-[#212631] dark:text-[#FDE68A]'
                  : 'text-[#6B6258] dark:text-[#9CA3AF]'
              }`}
            >
              <Icon
                className={`h-[19px] w-[19px] shrink-0 ${
                  isActive
                    ? 'stroke-[2.25] text-[#9A6B1E] dark:text-[#D4AF37]'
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
  );
}
