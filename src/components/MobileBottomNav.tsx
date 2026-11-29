import { BookOpen, CheckCircle2, Layers, Zap } from 'lucide-react';
import type { StudyMode } from './Header';
import type { UiDictionary } from '../utils/i18n';

interface MobileBottomNavProps {
  activeMode: StudyMode;
  onModeChange: (mode: StudyMode) => void;
  dict: UiDictionary;
}

export function MobileBottomNav({
  activeMode,
  onModeChange,
  dict,
}: MobileBottomNavProps) {
  const navItems: Array<{
    id: StudyMode;
    label: string;
    icon: typeof Layers;
  }> = [
    { id: 'flashcards', label: dict.nav.flashcards, icon: Layers },
    { id: 'list', label: dict.nav.termIndex, icon: BookOpen },
    { id: 'quiz', label: dict.nav.quickQuiz, icon: CheckCircle2 },
    { id: 'smart', label: dict.nav.smartMemorize, icon: Zap },
  ];

  return (
    <nav
      aria-label={dict.nav.mobileStudyModesAria}
      className="pb-safe fixed inset-x-0 bottom-0 z-40 border-t border-[#E2E6EC] bg-white/95 backdrop-blur-md dark:border-[#232D3F] dark:bg-[#0E1420]/95 md:hidden"
    >
      <div className="mx-auto grid max-w-lg grid-cols-4 items-stretch">
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = activeMode === item.id;
          return (
            <button
              key={item.id}
              type="button"
              aria-current={isActive ? 'page' : undefined}
              onClick={() => onModeChange(item.id)}
              className={`relative flex min-h-[58px] flex-col items-center justify-center gap-0.5 px-0.5 py-1.5 text-center transition-colors focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[#1E3A8A] ${
                isActive
                  ? 'text-[#1E3A8A] dark:text-[#60A5FA]'
                  : 'text-[#6B7280] hover:text-[#111827] dark:text-[#9CA3AF] dark:hover:text-[#F3F4F6]'
              }`}
            >
              {isActive && (
                <span
                  aria-hidden="true"
                  className="absolute inset-x-3 top-0 h-0.5 rounded-full bg-[#1E3A8A] dark:bg-[#60A5FA]"
                />
              )}
              <Icon
                className={`h-5 w-5 shrink-0 transition-transform ${
                  isActive ? 'scale-105 stroke-[2.25]' : 'stroke-[1.85]'
                }`}
                aria-hidden="true"
              />
              <span className="max-w-full truncate px-0.5 text-[10.5px] font-medium leading-snug tracking-tight">
                {item.label}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
