import { useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { Award, CheckCircle2, X } from 'lucide-react';
import type { SheetFilter, SheetInfo, TermEntry } from '../data/terminology';
import {
  computeMasteryStats,
  computePerSheetMastery,
  computeRingStrokeMetrics,
} from '../utils/studyLogic';
import {
  getLocalizedSheetLabel,
  getLocalizedSheetShortLabel,
  getLocalizedSheetTopic,
  type UiDictionary,
  type UiLanguage,
} from '../utils/i18n';

interface MasteryRingPopoverProps {
  allTerms: readonly TermEntry[];
  sheetList: readonly SheetInfo[];
  masteredIds: ReadonlySet<string>;
  activePercentage: number;
  activeSheetFilter: SheetFilter;
  onSelectSheet: (sheet: SheetFilter) => void;
  lang: UiLanguage;
  dict: UiDictionary;
}

export function MasteryRingPopover({
  allTerms,
  sheetList,
  masteredIds,
  activePercentage,
  activeSheetFilter,
  onSelectSheet,
  lang,
  dict,
}: MasteryRingPopoverProps) {
  const [isOpen, setIsOpen] = useState(false);

  const overallStats = useMemo(
    () => computeMasteryStats(allTerms, masteredIds),
    [allTerms, masteredIds]
  );

  const perSheetBreakdown = useMemo(
    () => computePerSheetMastery(allTerms, masteredIds, sheetList),
    [allTerms, masteredIds, sheetList]
  );

  // Compact header ring geometry (36px box, r=14.5)
  const triggerRing = computeRingStrokeMetrics(activePercentage, 14.5);
  // Larger summary ring inside modal (56px box, r=23)
  const summaryRing = computeRingStrokeMetrics(overallStats.percentage, 23);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        setIsOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen]);

  const handleChooseSheet = (sheetId: SheetFilter) => {
    onSelectSheet(sheetId);
    setIsOpen(false);
  };

  const modalNode = isOpen ? (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="mastery-breakdown-heading"
      data-mastery-breakdown-modal="true"
      data-bottom-sheet="true"
      onClick={(e) => {
        if (e.target === e.currentTarget) setIsOpen(false);
      }}
      className="fixed inset-0 z-50 flex items-end justify-center bg-[#0D0F12]/55 p-0 backdrop-blur-sm sm:items-center sm:p-4"
    >
      <div className="manuscript-folio animate-bottom-sheet pb-safe relative flex max-h-[86vh] w-full max-w-lg flex-col overflow-hidden rounded-t-3xl border border-b-0 border-[#D8C59B]/85 bg-[#FFFDF9]/90 shadow-2xl backdrop-blur-xl dark:border-amber-400/25 dark:bg-[#15181E]/88 sm:rounded-2xl sm:border-b sm:pb-0">
        {/* Mobile Native Bottom-Sheet Drag Handle */}
        <div className="flex justify-center pt-2.5 pb-1 sm:hidden" aria-hidden="true">
          <span className="h-1.5 w-11 rounded-full bg-[#D8C59B]/80 dark:bg-amber-400/30" />
        </div>

        {/* Top Header */}
        <div className="flex items-start justify-between gap-3 border-b border-[#E6DEC8]/85 px-5 py-3.5 dark:border-amber-500/15 sm:py-4">
          <div className="flex items-center gap-3.5">
            <div className="relative flex h-14 w-14 shrink-0 items-center justify-center">
              <svg
                width="56"
                height="56"
                viewBox="0 0 56 56"
                aria-hidden="true"
                className="-rotate-90"
              >
                <circle
                  cx="28"
                  cy="28"
                  r="23"
                  fill="none"
                  strokeWidth="4.5"
                  className="stroke-[#EFE8D8] dark:stroke-[#232833]"
                />
                <circle
                  cx="28"
                  cy="28"
                  r="23"
                  fill="none"
                  strokeWidth="4.5"
                  strokeLinecap="round"
                  strokeDasharray={summaryRing.circumference}
                  strokeDashoffset={summaryRing.strokeDashoffset}
                  className="stroke-[#9A6B1E] transition-[stroke-dashoffset] duration-500 ease-out dark:stroke-[#D4AF37]"
                />
              </svg>
              <span className="pointer-events-none absolute inset-0 flex items-center justify-center tabular-nums text-xs font-bold text-[#7F1D1D] dark:text-[#D4AF37]">
                {summaryRing.clampedPct}%
              </span>
            </div>

            <div>
              <h2
                id="mastery-breakdown-heading"
                className="font-display text-lg font-semibold tracking-tight text-[#1C1917] dark:text-[#F5F3EF]"
              >
                {dict.toolbar.masteryBreakdownTitle}
              </h2>
              <p className="mt-0.5 text-xs text-[#57534E] dark:text-[#9CA3AF]">
                {dict.toolbar.overallMastery}:{' '}
                <span className="tabular-nums font-semibold text-[#1C1917] dark:text-[#F5F3EF]">
                  {dict.toolbar.masteredProgress(
                    overallStats.mastered,
                    overallStats.total
                  )}
                </span>
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setIsOpen(false)}
            aria-label={dict.pwa.close}
            className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#E6DEC8] bg-[#F7F3EA]/90 text-[#57534E] transition-all duration-150 hover:border-[#D4AF37]/60 hover:text-[#1C1917] active:scale-[0.96] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#9A6B1E] dark:border-amber-500/20 dark:bg-[#101318]/85 dark:text-[#9CA3AF] dark:hover:text-[#F5F3EF] sm:h-9 sm:w-9 sm:rounded-lg"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        {/* Per-Sheet Progress Bars List */}
        <div className="flex-1 space-y-2 overflow-y-auto px-4 py-3.5 sm:px-5 sm:py-4">
          {perSheetBreakdown.map((item) => {
            const isSelected = activeSheetFilter === item.id;
            const isComplete = item.total > 0 && item.mastered === item.total;
            const shortLabel = getLocalizedSheetShortLabel(item.sheetNumber, lang);
            const fullLabel = getLocalizedSheetLabel(
              item.sheetNumber,
              lang,
              item.customLabel
            );
            const topicLabel = getLocalizedSheetTopic(
              item.sheetNumber,
              item.topic,
              lang
            );

            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleChooseSheet(item.id)}
                data-sheet-progress={item.id}
                className={`group flex min-h-[52px] w-full flex-col gap-1.5 rounded-xl border px-3.5 py-2.5 text-start transition-all duration-150 active:scale-[0.98] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#9A6B1E] dark:focus-visible:outline-[#D4AF37] ${
                  isSelected
                    ? 'border-[#9A6B1E]/55 bg-[#FBF4E2]/90 dark:border-[#D4AF37]/45 dark:bg-[#D4AF37]/14'
                    : 'border-[#E6DEC8]/90 bg-[#FFFDF9]/80 hover:border-[#D4AF37]/60 hover:bg-[#F7F3EA] dark:border-amber-500/15 dark:bg-[#101318]/75 dark:hover:border-amber-400/35 dark:hover:bg-[#1A1F28]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-2">
                    <span
                      className={`inline-flex shrink-0 items-center justify-center rounded-md px-1.5 py-0.5 text-[11px] font-bold ${
                        isSelected
                          ? 'bg-[#9A6B1E] text-[#FFFDF9] dark:bg-[#D4AF37] dark:text-[#0D0F12]'
                          : 'bg-[#EFE8D8] text-[#7F1D1D] dark:bg-[#1E222B] dark:text-[#D4AF37]'
                      }`}
                    >
                      {shortLabel}
                    </span>
                    <span className="truncate text-xs font-semibold text-[#1C1917] dark:text-[#F5F3EF]">
                      {fullLabel}
                    </span>
                    <span className="hidden truncate text-xs text-[#78716C] dark:text-[#9CA3AF] sm:inline">
                      · {topicLabel}
                    </span>
                  </div>

                  <div className="flex shrink-0 items-center gap-1.5 tabular-nums text-xs">
                    {isComplete && (
                      <CheckCircle2
                        className="h-3.5 w-3.5 text-[#9A6B1E] dark:text-[#D4AF37]"
                        aria-hidden="true"
                      />
                    )}
                    <span className="text-[#57534E] dark:text-[#9CA3AF]">
                      {item.mastered}/{item.total}
                    </span>
                    <span className="min-w-[34px] text-end font-semibold text-[#7F1D1D] dark:text-[#D4AF37]">
                      {item.percentage}%
                    </span>
                  </div>
                </div>

                <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#EFE8D8] dark:bg-[#232833]">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-[#9A6B1E] to-[#B45309] transition-[width] duration-300 ease-out dark:from-[#B89228] dark:to-[#D4AF37]"
                    style={{ width: `${item.percentage}%` }}
                  />
                </div>
              </button>
            );
          })}
        </div>

        {/* Footer Hint + All Sheets Quick Reset */}
        <div className="flex items-center justify-between gap-2 border-t border-[#E6DEC8]/85 bg-[#F7F3EA]/80 px-5 py-3 text-xs text-[#78716C] dark:border-amber-500/15 dark:bg-[#101318]/85 dark:text-[#9CA3AF]">
          <span className="inline-flex items-center gap-1.5">
            <Award
              className="h-3.5 w-3.5 text-[#9A6B1E] dark:text-[#D4AF37]"
              aria-hidden="true"
            />
            <span>{dict.toolbar.jumpToSheetHint}</span>
          </span>

          {activeSheetFilter !== 'all' && (
            <button
              type="button"
              onClick={() => handleChooseSheet('all')}
              className="min-h-[36px] font-semibold text-[#7F1D1D] underline underline-offset-4 hover:text-[#9A6B1E] active:scale-[0.96] dark:text-[#D4AF37] dark:hover:text-[#FDE68A]"
            >
              {getLocalizedSheetLabel(null, lang)}
            </button>
          )}
        </div>
      </div>
    </div>
  ) : null;

  return (
    <>
      <button
        type="button"
        onClick={() => setIsOpen(true)}
        aria-haspopup="dialog"
        aria-expanded={isOpen}
        aria-label={dict.toolbar.masteryRingAria(triggerRing.clampedPct)}
        title={dict.toolbar.masteryBreakdownTitle}
        data-mastery-ring-trigger="true"
        className="group relative inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full transition-transform duration-150 hover:scale-105 active:scale-[0.94] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#9A6B1E] dark:focus-visible:outline-[#D4AF37] sm:h-9 sm:w-9"
      >
        <svg
          width="36"
          height="36"
          viewBox="0 0 36 36"
          aria-hidden="true"
          className="-rotate-90"
        >
          <circle
            cx="18"
            cy="18"
            r="14.5"
            fill="none"
            strokeWidth="3"
            className="stroke-[#E6DEC8] transition-colors group-hover:stroke-[#D8CCB0] dark:stroke-[#232833] dark:group-hover:stroke-[#2F3645]"
          />
          <circle
            cx="18"
            cy="18"
            r="14.5"
            fill="none"
            strokeWidth="3"
            strokeLinecap="round"
            strokeDasharray={triggerRing.circumference}
            strokeDashoffset={triggerRing.strokeDashoffset}
            className="stroke-[#9A6B1E] transition-[stroke-dashoffset] duration-500 ease-out dark:stroke-[#D4AF37]"
          />
        </svg>
        <span className="pointer-events-none absolute inset-0 flex items-center justify-center tabular-nums text-[10px] font-bold tracking-tight text-[#7F1D1D] dark:text-[#F5F3EF]">
          {triggerRing.clampedPct}%
        </span>
      </button>

      {modalNode && typeof document !== 'undefined'
        ? createPortal(modalNode, document.body)
        : modalNode}
    </>
  );
}
