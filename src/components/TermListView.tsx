import { Fragment, useMemo, useState } from 'react';
import {
  BookOpen,
  ChevronDown,
  ChevronUp,
  Quote,
  Search,
  Turtle,
  Volume2,
  X,
} from 'lucide-react';
import type { TermEntry } from '../data/terminology';
import {
  filterTerms,
  type MasteryFilter,
  type SheetFilter,
} from '../utils/studyLogic';
import {
  speechEngine,
  type SpeechSpeed,
  type VoiceAccent,
} from '../utils/speechEngine';
import {
  getLocalizedSheetLabel,
  getLocalizedSheetShortLabel,
  type UiDictionary,
  type UiLanguage,
} from '../utils/i18n';
import { AudioWaveform } from './AudioWaveform';

interface TermListViewProps {
  allTerms: readonly TermEntry[];
  sheetFilter: SheetFilter;
  masteredIds: ReadonlySet<string>;
  onToggleMastered: (id: string) => void;
  accent: VoiceAccent;
  voiceURI: string | null;
  repeatTwice: boolean;
  onInspectTerm: (termId: string) => void;
  lang: UiLanguage;
  dict: UiDictionary;
}

export function TermListView({
  allTerms,
  sheetFilter,
  masteredIds,
  onToggleMastered,
  accent,
  voiceURI,
  repeatTwice,
  onInspectTerm,
  lang,
  dict,
}: TermListViewProps) {
  const t = dict.termList;
  const masteryTabs: { id: MasteryFilter; label: string }[] = [
    { id: 'all', label: t.filterAll },
    { id: 'unmastered', label: t.filterToStudy },
    { id: 'mastered', label: t.filterMastered },
  ];
  const [searchQuery, setSearchQuery] = useState('');
  const [masteryFilter, setMasteryFilter] = useState<MasteryFilter>('all');
  const [speakingKey, setSpeakingKey] = useState<string | null>(null);
  const [expandedTermId, setExpandedTermId] = useState<string | null>(null);

  const visibleTerms = useMemo(
    () =>
      filterTerms(allTerms, {
        sheetFilter,
        searchQuery,
        masteryFilter,
        masteredIds,
      }),
    [allTerms, sheetFilter, searchQuery, masteryFilter, masteredIds]
  );

  const totalInSheet = useMemo(
    () => filterTerms(allTerms, { sheetFilter }).length,
    [allTerms, sheetFilter]
  );

  const handleSpeakRow = (term: TermEntry, rate: SpeechSpeed) => {
    const key = `${term.id}-${rate}`;
    speechEngine.speak({
      text: term.spokenText,
      accent,
      voiceURI,
      rate,
      repeatTwice,
      onStart: () => setSpeakingKey(key),
      onEnd: () => setSpeakingKey((prev) => (prev === key ? null : prev)),
    });
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-6 sm:px-6 sm:py-9">
      {/* Section Heading + Search & Mastery Controls */}
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div className="min-w-0">
          <h1 className="font-display text-2xl font-semibold tracking-tight text-[#1C1917] dark:text-[#F5F3EF] sm:text-3xl">
            {t.title}
          </h1>
          <p className="mt-1 text-sm text-[#57534E] dark:text-[#9CA3AF]">
            {t.subtitle}
          </p>
        </div>

        <div className="flex flex-col gap-2.5 sm:flex-row sm:flex-wrap sm:items-center lg:shrink-0 lg:flex-nowrap">
          {/* Bilingual Instant Search */}
          <div className="relative min-w-[220px] flex-1 sm:w-64 lg:w-64 lg:flex-initial">
            <label htmlFor="term-search-input" className="sr-only">
              {t.searchAria}
            </label>
            <Search
              className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#78716C] dark:text-[#9CA3AF]"
              aria-hidden="true"
            />
            <input
              id="term-search-input"
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={t.searchPlaceholder}
              className="min-h-[48px] w-full rounded-xl border border-[#E6DEC8] bg-[#FFFDF9] py-2.5 ps-10 pe-10 text-base text-[#1C1917] placeholder:text-[#78716C] transition-all duration-200 focus:border-[#9A6B1E] focus:outline-none focus:ring-2 focus:ring-[#9A6B1E]/20 dark:border-amber-500/15 dark:bg-[#15181E] dark:text-[#F5F3EF] dark:placeholder:text-[#9CA3AF]/70 dark:focus:border-[#D4AF37] dark:focus:ring-[#D4AF37]/20 sm:min-h-10 sm:rounded-lg sm:py-2 sm:ps-9 sm:pe-8 sm:text-sm"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label={t.clearSearch}
                className="absolute end-1.5 top-1/2 inline-flex min-h-[40px] min-w-[40px] -translate-y-1/2 items-center justify-center rounded-lg text-[#78716C] transition-colors duration-200 hover:text-[#1C1917] dark:text-[#9CA3AF] dark:hover:text-[#F5F3EF]"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            )}
          </div>

          {/* Mastery Filter Segmented Buttons */}
          <div
            role="group"
            aria-label="Filter by mastery"
            className="inline-flex shrink-0 items-center rounded-lg border border-[#E6DEC8] bg-[#EFE8D8]/85 p-1 dark:border-amber-500/15 dark:bg-[#0D0F12]"
          >
            {masteryTabs.map((tab) => {
              const active = masteryFilter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setMasteryFilter(tab.id)}
                  className={`min-h-8 shrink-0 whitespace-nowrap rounded-md px-3 py-1 text-xs font-medium transition-all duration-200 ${
                    active
                      ? 'bg-[#FFFDF9] text-[#1C1917] shadow-xs ring-1 ring-[#D4AF37]/30 dark:bg-[#1C2029] dark:text-[#F5F3EF] dark:ring-amber-400/25'
                      : 'text-[#57534E] hover:text-[#1C1917] dark:text-[#9CA3AF] dark:hover:text-[#F5F3EF]'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Results Count Metadata */}
      <div className="mt-5 flex items-center justify-between text-xs text-[#57534E] dark:text-[#9CA3AF]">
        <p className="tabular-nums">
          {t.showingOf(visibleTerms.length, totalInSheet)}
        </p>
        {(searchQuery || masteryFilter !== 'all') && (
          <button
            type="button"
            onClick={() => {
              setSearchQuery('');
              setMasteryFilter('all');
            }}
            className="font-medium text-[#7F1D1D] underline underline-offset-4 transition-colors duration-200 hover:text-[#9A6B1E] dark:text-[#D4AF37]"
          >
            {t.resetFilters}
          </button>
        )}
      </div>

      {/* Empty Search / Filter State */}
      {visibleTerms.length === 0 ? (
        <div className="mt-6 rounded-2xl border border-[#E6DEC8] bg-[#FFFDF9] px-6 py-14 text-center dark:border-amber-500/15 dark:bg-[#15181E]">
          <p className="text-base font-medium text-[#1C1917] dark:text-[#F5F3EF]">
            {t.noMatchesTitle}
          </p>
          <p className="mt-1.5 text-sm text-[#57534E] dark:text-[#9CA3AF]">
            {t.noMatchesHint}
          </p>
        </div>
      ) : (
        <>
          {/* Desktop Editorial Table View */}
          <div className="manuscript-folio mt-4 hidden overflow-hidden rounded-2xl border border-[#D8C59B]/75 bg-[#FFFDF9]/82 backdrop-blur-xl dark:border-amber-400/20 dark:bg-[#15181E]/78 md:block">
            <table className="w-full border-collapse text-start">
              <thead>
                <tr className="border-b border-[#E6DEC8] bg-[#F4EEE1]/85 text-xs font-semibold text-[#57534E] dark:border-amber-500/15 dark:bg-[#101318] dark:text-[#9CA3AF]">
                  <th scope="col" className="w-14 py-3.5 ps-5 pe-2 text-start">
                    {t.colDone}
                  </th>
                  <th scope="col" className="w-20 px-3 py-3.5 text-start">
                    {t.colRef}
                  </th>
                  <th scope="col" className="px-4 py-3.5 text-start">
                    {t.colEnglish}
                  </th>
                  <th scope="col" className="px-4 py-3.5 text-right">
                    {t.colArabic}
                  </th>
                  <th scope="col" className="w-52 py-3.5 ps-4 pe-5 text-end">
                    {t.colAudio}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E6DEC8]/80 dark:divide-amber-500/10">
                {visibleTerms.map((term) => {
                  const isMastered = masteredIds.has(term.id);
                  const normalSpeaking = speakingKey === `${term.id}-1`;
                  const slowSpeaking = speakingKey === `${term.id}-0.7`;
                  const hasExample = Boolean(term.exampleEn || term.exampleAr);
                  const isExpanded = expandedTermId === term.id;

                  return (
                    <Fragment key={term.id}>
                      <tr
                        className={`transition-colors duration-200 hover:bg-[#F7F3EA]/75 dark:hover:bg-[#1B1F27]/75 ${
                          isMastered
                            ? 'bg-[#FEF3C7]/35 dark:bg-[#D4AF37]/[0.06]'
                            : ''
                        }`}
                      >
                        <td className="py-4 ps-5 pe-2 align-top">
                          <input
                            type="checkbox"
                            checked={isMastered}
                            onChange={() => onToggleMastered(term.id)}
                            aria-label={`Mark ${term.english} as mastered`}
                            className="mt-1 h-4 w-4 cursor-pointer rounded border-[#D8CCB0] accent-[#9A6B1E] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#9A6B1E] dark:border-amber-500/30 dark:accent-[#D4AF37]"
                          />
                        </td>

                        <td className="whitespace-nowrap px-3 py-4 align-top text-xs text-[#78716C] dark:text-[#9CA3AF]">
                          <span className="tabular-nums font-medium">
                            {getLocalizedSheetShortLabel(term.sheet, lang)} · {String(term.sheetIndex).padStart(2, '0')}
                          </span>
                        </td>

                        <td className="px-4 py-4 align-top">
                          <div
                            dir="ltr"
                            lang="en"
                            className="font-display text-left text-base font-semibold text-[#1C1917] dark:text-[#F5F3EF]"
                          >
                            {term.english}
                          </div>
                          <div
                            dir="rtl"
                            lang="ar"
                            className="font-arabic mt-1 text-left text-xs leading-relaxed text-[#78716C] dark:text-[#9CA3AF]"
                          >
                            {term.arabicPhonetic}
                          </div>
                          {hasExample && (
                            <button
                              type="button"
                              aria-expanded={isExpanded}
                              data-example-toggle={term.id}
                              onClick={() =>
                                setExpandedTermId((prev) =>
                                  prev === term.id ? null : term.id
                                )
                              }
                              className="mt-2 inline-flex items-center gap-1 rounded-md border border-[#E6DEC8] bg-[#F7F3EA]/90 px-2 py-0.5 text-[11px] font-medium text-[#7F1D1D] transition-colors hover:border-[#9A6B1E]/55 hover:bg-[#FBF4E2] dark:border-amber-500/20 dark:bg-[#101318] dark:text-[#D4AF37] dark:hover:border-[#D4AF37]/45"
                            >
                              <Quote className="h-3 w-3" aria-hidden="true" />
                              <span>{isExpanded ? t.hideExample : t.viewExample}</span>
                              {isExpanded ? (
                                <ChevronUp className="h-3 w-3" aria-hidden="true" />
                              ) : (
                                <ChevronDown className="h-3 w-3" aria-hidden="true" />
                              )}
                            </button>
                          )}
                        </td>

                        <td className="px-4 py-4 align-top text-right">
                          <p
                            dir="rtl"
                            lang="ar"
                            className={`font-arabic ml-auto max-w-md leading-relaxed text-[#1C1917] dark:text-[#F5F3EF] ${
                              term.arabic.length > 130
                                ? 'text-sm font-normal'
                                : 'text-base font-medium'
                            }`}
                          >
                            {term.arabic}
                          </p>
                        </td>

                        <td className="whitespace-nowrap py-4 ps-4 pe-5 align-top text-end">
                          <div className="inline-flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleSpeakRow(term, 1.0)}
                              aria-label={`Pronounce ${term.english} at normal speed`}
                              className={`inline-flex min-h-9 items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-all duration-200 ${
                                normalSpeaking
                                  ? 'border-[#9A6B1E] bg-[#FBF4E2] text-[#7F1D1D] ring-2 ring-[#9A6B1E]/20 dark:border-[#D4AF37] dark:bg-[#D4AF37]/18 dark:text-[#FDE68A] dark:ring-[#D4AF37]/25'
                                  : 'border-[#E6DEC8] bg-[#FFFDF9] text-[#1C1917] hover:border-[#9A6B1E]/55 hover:bg-[#F4EEE1] dark:border-amber-500/15 dark:bg-[#101318] dark:text-[#F5F3EF] dark:hover:border-amber-400/35 dark:hover:bg-[#1C2029]'
                              }`}
                            >
                              {normalSpeaking ? (
                                <AudioWaveform tone="gold" size="sm" />
                              ) : (
                                <Volume2
                                  className="h-3.5 w-3.5 text-[#9A6B1E] dark:text-[#D4AF37]"
                                  aria-hidden="true"
                                />
                              )}
                              <span className="tabular-nums">1.0×</span>
                            </button>

                            <button
                              type="button"
                              onClick={() => handleSpeakRow(term, 0.7)}
                              aria-label={`Pronounce ${term.english} slowly`}
                              className={`inline-flex min-h-9 items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-all duration-200 ${
                                slowSpeaking
                                  ? 'border-[#9A6B1E] bg-[#FBF4E2] text-[#7F1D1D] ring-2 ring-[#9A6B1E]/20 dark:border-[#D4AF37] dark:bg-[#D4AF37]/18 dark:text-[#FDE68A] dark:ring-[#D4AF37]/25'
                                  : 'border-[#E6DEC8] bg-[#FFFDF9] text-[#57534E] hover:border-[#9A6B1E]/55 hover:bg-[#F4EEE1] dark:border-amber-500/15 dark:bg-[#101318] dark:text-[#D6D3CD] dark:hover:border-amber-400/35 dark:hover:bg-[#1C2029]'
                              }`}
                            >
                              {slowSpeaking ? (
                                <AudioWaveform tone="gold" size="sm" />
                              ) : (
                                <Turtle
                                  className="h-3.5 w-3.5 text-[#7F1D1D] dark:text-[#D4AF37]/80"
                                  aria-hidden="true"
                                />
                              )}
                              <span className="tabular-nums">0.7×</span>
                            </button>

                            <button
                              type="button"
                              onClick={() => onInspectTerm(term.id)}
                              aria-label={`Open ${term.english} in flashcards`}
                              title={t.openInFlashcards}
                              className="inline-flex min-h-9 items-center justify-center rounded-lg border border-transparent px-2 py-1.5 text-[#57534E] transition-all duration-200 hover:border-[#E6DEC8] hover:bg-[#F4EEE1] hover:text-[#9A6B1E] dark:text-[#9CA3AF] dark:hover:border-amber-500/20 dark:hover:bg-[#1C2029] dark:hover:text-[#D4AF37]"
                            >
                              <BookOpen className="h-4 w-4" aria-hidden="true" />
                            </button>
                          </div>
                        </td>
                      </tr>

                      {hasExample && isExpanded && (
                        <tr
                          data-example-drawer={term.id}
                          className="bg-[#FBF4E2]/55 dark:bg-[#101318]/90"
                        >
                          <td colSpan={5} className="px-6 py-3.5">
                            <div className="rounded-xl border border-[#E6DEC8] bg-[#FFFDF9] px-4 py-3 dark:border-amber-500/20 dark:bg-[#15181E]">
                              <p className="mb-1.5 inline-flex items-center gap-1.5 text-[11px] font-semibold tracking-wide text-[#9A6B1E] uppercase dark:text-[#D4AF37]">
                                <Quote className="h-3 w-3" aria-hidden="true" />
                                <span>{t.exampleDrawerTitle}</span>
                              </p>
                              <div className="grid grid-cols-1 gap-2 md:grid-cols-2 md:gap-6">
                                {term.exampleEn && (
                                  <p
                                    dir="ltr"
                                    lang="en"
                                    className="text-left text-sm leading-relaxed text-[#1C1917] dark:text-[#F5F3EF]"
                                  >
                                    “{term.exampleEn}”
                                  </p>
                                )}
                                {term.exampleAr && (
                                  <p
                                    dir="rtl"
                                    lang="ar"
                                    className="font-arabic text-right text-sm leading-relaxed text-[#44403C] dark:text-[#D6D3CD]"
                                  >
                                    «{term.exampleAr}»
                                  </p>
                                )}
                              </div>
                            </div>
                          </td>
                        </tr>
                      )}
                    </Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Mobile Stacked Editorial List (Zero Horizontal Overflow) */}
          <ul className="manuscript-folio mt-4 divide-y divide-[#E6DEC8]/80 overflow-hidden rounded-2xl border border-[#D8C59B]/75 bg-[#FFFDF9]/82 backdrop-blur-xl dark:divide-amber-500/10 dark:border-amber-400/20 dark:bg-[#15181E]/78 md:hidden">
            {visibleTerms.map((term) => {
              const isMastered = masteredIds.has(term.id);
              const normalSpeaking = speakingKey === `${term.id}-1`;
              const slowSpeaking = speakingKey === `${term.id}-0.7`;
              const hasExample = Boolean(term.exampleEn || term.exampleAr);
              const isExpanded = expandedTermId === term.id;

              return (
                <li
                  key={term.id}
                  className={`p-4 ${
                    isMastered ? 'bg-[#FEF3C7]/35 dark:bg-[#D4AF37]/[0.06]' : ''
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <p className="tabular-nums text-xs text-[#78716C] dark:text-[#9CA3AF]">
                        {getLocalizedSheetLabel(term.sheet, lang)} · {String(term.sheetIndex).padStart(2, '0')}
                      </p>
                      <h3
                        dir="ltr"
                        lang="en"
                        className="font-display mt-1 text-left text-lg font-semibold text-[#1C1917] dark:text-[#F5F3EF]"
                      >
                        {term.english}
                      </h3>
                    </div>

                    <label className="inline-flex min-h-10 cursor-pointer items-center gap-2 text-xs font-medium text-[#57534E] dark:text-[#D6D3CD]">
                      <input
                        type="checkbox"
                        checked={isMastered}
                        onChange={() => onToggleMastered(term.id)}
                        aria-label={`Mark ${term.english} as mastered`}
                        className="h-4 w-4 rounded border-[#D8CCB0] accent-[#9A6B1E] dark:accent-[#D4AF37]"
                      />
                      <span>{t.masteredLabel}</span>
                    </label>
                  </div>

                  <p
                    dir="rtl"
                    lang="ar"
                    className="font-arabic mt-3 border-t border-[#E6DEC8]/75 pt-3 text-base font-medium leading-relaxed text-[#1C1917] dark:border-amber-500/15 dark:text-[#F5F3EF]"
                  >
                    {term.arabic}
                  </p>

                  {hasExample && (
                    <div className="mt-2.5">
                      <button
                        type="button"
                        aria-expanded={isExpanded}
                        data-example-toggle-mobile={term.id}
                        onClick={() =>
                          setExpandedTermId((prev) =>
                            prev === term.id ? null : term.id
                          )
                        }
                        className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-[#E6DEC8] bg-[#F7F3EA]/90 px-2.5 py-1 text-xs font-medium text-[#7F1D1D] dark:border-amber-500/20 dark:bg-[#101318] dark:text-[#D4AF37]"
                      >
                        <Quote className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>{isExpanded ? t.hideExample : t.viewExample}</span>
                        {isExpanded ? (
                          <ChevronUp className="h-3.5 w-3.5" aria-hidden="true" />
                        ) : (
                          <ChevronDown className="h-3.5 w-3.5" aria-hidden="true" />
                        )}
                      </button>

                      {isExpanded && (
                        <div
                          role="dialog"
                          aria-modal="true"
                          data-example-drawer-mobile={term.id}
                          data-bottom-sheet="true"
                          onClick={(e) => {
                            if (e.target === e.currentTarget) setExpandedTermId(null);
                          }}
                          className="fixed inset-0 z-50 flex items-end justify-center bg-[#0D0F12]/55 backdrop-blur-sm md:hidden"
                        >
                          <div className="manuscript-folio animate-bottom-sheet pb-safe w-full rounded-t-3xl border border-b-0 border-[#D8C59B]/85 bg-[#FFFDF9]/92 px-5 pt-2.5 pb-6 shadow-2xl backdrop-blur-xl dark:border-amber-400/25 dark:bg-[#15181E]/90">
                            <div className="mb-3 flex justify-center" aria-hidden="true">
                              <span className="h-1.5 w-11 rounded-full bg-[#D8C59B]/80 dark:bg-amber-400/30" />
                            </div>
                            <div className="mb-3 flex items-center justify-between gap-2">
                              <p className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#9A6B1E] dark:text-[#D4AF37]">
                                <Quote className="h-3.5 w-3.5" aria-hidden="true" />
                                <span>{t.exampleDrawerTitle}</span>
                              </p>
                              <button
                                type="button"
                                onClick={() => setExpandedTermId(null)}
                                aria-label={dict.pwa.close}
                                className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[#E6DEC8] bg-[#F7F3EA] text-[#57534E] active:scale-[0.96] dark:border-amber-500/20 dark:bg-[#101318] dark:text-[#9CA3AF]"
                              >
                                <X className="h-4 w-4" aria-hidden="true" />
                              </button>
                            </div>
                            <p
                              dir="ltr"
                              lang="en"
                              className="font-display mb-2 text-left text-base font-semibold text-[#1C1917] dark:text-[#F5F3EF]"
                            >
                              {term.english}
                            </p>
                            <div className="space-y-2.5 rounded-2xl border border-[#E6DEC8] bg-[#FBF4E2]/65 p-4 dark:border-amber-500/20 dark:bg-[#101318]">
                              {term.exampleEn && (
                                <p
                                  dir="ltr"
                                  lang="en"
                                  className="text-left text-sm leading-relaxed text-[#1C1917] dark:text-[#F5F3EF]"
                                >
                                  “{term.exampleEn}”
                                </p>
                              )}
                              {term.exampleAr && (
                                <p
                                  dir="rtl"
                                  lang="ar"
                                  className="font-arabic text-right text-sm leading-relaxed text-[#44403C] dark:text-[#D6D3CD]"
                                >
                                  «{term.exampleAr}»
                                </p>
                              )}
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  )}

                  <div className="mt-3.5 flex flex-wrap items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => handleSpeakRow(term, 1.0)}
                      aria-label={`Pronounce ${term.english} at normal speed`}
                      className={`inline-flex min-h-[48px] items-center gap-2 rounded-xl border px-4 py-2 text-sm font-medium transition-all duration-150 active:scale-[0.96] ${
                        normalSpeaking
                          ? 'border-[#9A6B1E] bg-[#FBF4E2] text-[#7F1D1D] ring-2 ring-[#9A6B1E]/25 dark:border-[#D4AF37] dark:bg-[#D4AF37]/18 dark:text-[#FDE68A] dark:ring-[#D4AF37]/25'
                          : 'border-[#E6DEC8] bg-[#F7F3EA]/80 text-[#1C1917] dark:border-amber-500/15 dark:bg-[#101318] dark:text-[#F5F3EF]'
                      }`}
                    >
                      {normalSpeaking ? (
                        <AudioWaveform tone="gold" size="md" />
                      ) : (
                        <Volume2
                          className="h-4 w-4 text-[#9A6B1E] dark:text-[#D4AF37]"
                          aria-hidden="true"
                        />
                      )}
                      <span>1.0×</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleSpeakRow(term, 0.7)}
                      aria-label={`Pronounce ${term.english} slowly`}
                      className={`inline-flex min-h-[48px] items-center gap-2 rounded-xl border px-4 py-2 text-sm font-medium transition-all duration-150 active:scale-[0.96] ${
                        slowSpeaking
                          ? 'border-[#9A6B1E] bg-[#FBF4E2] text-[#7F1D1D] ring-2 ring-[#9A6B1E]/25 dark:border-[#D4AF37] dark:bg-[#D4AF37]/18 dark:text-[#FDE68A] dark:ring-[#D4AF37]/25'
                          : 'border-[#E6DEC8] bg-[#F7F3EA]/80 text-[#57534E] dark:border-amber-500/15 dark:bg-[#101318] dark:text-[#D6D3CD]'
                      }`}
                    >
                      {slowSpeaking ? (
                        <AudioWaveform tone="gold" size="md" />
                      ) : (
                        <Turtle
                          className="h-4 w-4 text-[#7F1D1D] dark:text-[#D4AF37]/80"
                          aria-hidden="true"
                        />
                      )}
                      <span>0.7×</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => onInspectTerm(term.id)}
                      className="ms-auto inline-flex min-h-[48px] items-center gap-1.5 rounded-xl px-3.5 py-2 text-sm font-medium text-[#7F1D1D] transition-all duration-150 hover:bg-[#F4EEE1] active:scale-[0.96] dark:text-[#D4AF37] dark:hover:bg-[#1C2029]"
                    >
                      <BookOpen className="h-4 w-4" aria-hidden="true" />
                      <span>{t.focusCard}</span>
                    </button>
                  </div>
                </li>
              );
            })}
          </ul>
        </>
      )}
    </div>
  );
}
