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
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 p-0 sm:items-center sm:p-4"
    >
      <div className="pb-safe relative flex max-h-[86vh] w-full max-w-lg flex-col overflow-hidden rounded-t-2xl border border-b-0 border-[#E5DEC9] bg-[#FFFFFF] dark:border-[#262B36] dark:bg-[#161920] sm:rounded-xl sm:border-b sm:pb-0">
        {/* Top Header */}
        <div className="flex items-start justify-between gap-3 border-b border-[#E5DEC9] px-5 py-3.5 dark:border-[#262B36] sm:py-4">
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
                  className="stroke-[#EFE8D8] dark:stroke-[#262B36]"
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
                  className="stroke-[#9A6B1E] dark:stroke-[#D4AF37]"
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
            className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-[#E5DEC9] bg-[#F7F4ED] text-[#57534E] hover:text-[#1C1917] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#9A6B1E] dark:border-[#262B36] dark:bg-[#0D0F12] dark:text-[#9CA3AF] dark:hover:text-[#F5F3EF] sm:h-9 sm:w-9"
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
                className={`flex min-h-[52px] w-full flex-col gap-1.5 rounded-lg border px-3.5 py-2.5 text-start focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#9A6B1E] dark:focus-visible:outline-[#D4AF37] ${
                  isSelected
                    ? 'border-[#9A6B1E] bg-[#F7F4ED] dark:border-[#D4AF37] dark:bg-[#1F242E]'
                    : 'border-[#E5DEC9] bg-[#FFFFFF] hover:border-[#9A6B1E]/50 dark:border-[#262B36] dark:bg-[#0D0F12] dark:hover:border-[#D4AF37]/45'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-2">
                    <span
                      className={`inline-flex shrink-0 items-center justify-center rounded px-1.5 py-0.5 text-[11px] font-bold ${
                        isSelected
                          ? 'bg-[#9A6B1E] text-[#FFFFFF] dark:bg-[#D4AF37] dark:text-[#0D0F12]'
                          : 'bg-[#F7F4ED] text-[#7F1D1D] dark:bg-[#161920] dark:text-[#D4AF37]'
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

                <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#EFE8D8] dark:bg-[#262B36]">
                  <div
                    className="h-full rounded-full bg-[#9A6B1E] dark:bg-[#D4AF37]"
                    style={{ width: `${item.percentage}%` }}
                  />
                </div>
              </button>
            );
          })}
        </div>

        {/* Footer Hint + All Sheets Quick Reset */}
        <div className="flex items-center justify-between gap-2 border-t border-[#E5DEC9] bg-[#F7F4ED] px-5 py-3 text-xs text-[#78716C] dark:border-[#262B36] dark:bg-[#0D0F12] dark:text-[#9CA3AF]">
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
              className="min-h-[36px] font-semibold text-[#7F1D1D] underline underline-offset-4 hover:text-[#9A6B1E] dark:text-[#D4AF37] dark:hover:text-[#FDE68A]"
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
        className="relative inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#9A6B1E] dark:focus-visible:outline-[#D4AF37] sm:h-9 sm:w-9"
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
            className="stroke-[#E5DEC9] dark:stroke-[#262B36]"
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
            className="stroke-[#9A6B1E] dark:stroke-[#D4AF37]"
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
