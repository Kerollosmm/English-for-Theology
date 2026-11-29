import { useMemo, useState } from 'react';
import {
  BookOpen,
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
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-10">
      {/* Section Heading + Search & Mastery Controls */}
      <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-[#111827] dark:text-[#F3F4F6] sm:text-3xl">
            {t.title}
          </h1>
          <p className="mt-1 text-sm text-[#4B5563] dark:text-[#9CA3AF]">
            {t.subtitle}
          </p>
        </div>

        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          {/* Bilingual Instant Search */}
          <div className="relative min-w-[260px] flex-1 sm:w-80">
            <label htmlFor="term-search-input" className="sr-only">
              {t.searchAria}
            </label>
            <Search
              className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#6B7280]"
              aria-hidden="true"
            />
            <input
              id="term-search-input"
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={t.searchPlaceholder}
              className="min-h-[48px] w-full rounded-xl border border-[#E2E6EC] bg-white py-2.5 ps-10 pe-11 text-base text-[#111827] placeholder:text-[#6B7280] focus:border-[#1E3A8A] focus:outline-none focus:ring-2 focus:ring-[#1E3A8A]/20 dark:border-[#232D3F] dark:bg-[#131A26] dark:text-[#F3F4F6] dark:placeholder:text-[#6B7280] dark:focus:border-[#60A5FA] dark:focus:ring-[#60A5FA]/20 sm:min-h-10 sm:rounded-lg sm:py-2 sm:ps-9 sm:pe-9"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label={t.clearSearch}
                className="absolute end-1.5 top-1/2 inline-flex min-h-[40px] min-w-[40px] -translate-y-1/2 items-center justify-center rounded-lg text-[#6B7280] hover:text-[#111827] dark:hover:text-[#F3F4F6]"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            )}
          </div>

          {/* Mastery Filter Segmented Buttons */}
          <div
            role="group"
            aria-label="Filter by mastery"
            className="inline-flex items-center rounded-lg border border-[#E2E6EC] bg-[#F1F5F9] p-1 dark:border-[#232D3F] dark:bg-[#0B0F17]"
          >
            {masteryTabs.map((tab) => {
              const active = masteryFilter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setMasteryFilter(tab.id)}
                  className={`min-h-8 shrink-0 whitespace-nowrap rounded-md px-3 py-1 text-xs font-medium transition-colors ${
                    active
                      ? 'bg-white text-[#111827] shadow-xs dark:bg-[#1C2536] dark:text-[#F3F4F6]'
                      : 'text-[#4B5563] hover:text-[#111827] dark:text-[#9CA3AF] dark:hover:text-[#F3F4F6]'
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
      <div className="mt-5 flex items-center justify-between text-xs text-[#4B5563] dark:text-[#9CA3AF]">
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
            className="font-medium text-[#1E3A8A] underline underline-offset-4 hover:text-[#1E40AF] dark:text-[#60A5FA]"
          >
            {t.resetFilters}
          </button>
        )}
      </div>

      {/* Empty Search / Filter State */}
      {visibleTerms.length === 0 ? (
        <div className="mt-6 rounded-2xl border border-[#E2E6EC] bg-white px-6 py-14 text-center dark:border-[#232D3F] dark:bg-[#131A26]">
          <p className="text-base font-medium text-[#111827] dark:text-[#F3F4F6]">
            {t.noMatchesTitle}
          </p>
          <p className="mt-1.5 text-sm text-[#4B5563] dark:text-[#9CA3AF]">
            {t.noMatchesHint}
          </p>
        </div>
      ) : (
        <>
          {/* Desktop Editorial Table View */}
          <div className="mt-4 hidden overflow-hidden rounded-2xl border border-[#E2E6EC] bg-white dark:border-[#232D3F] dark:bg-[#131A26] md:block">
            <table className="w-full border-collapse text-start">
              <thead>
                <tr className="border-b border-[#E2E6EC] bg-[#F8FAFC] text-xs font-semibold text-[#4B5563] dark:border-[#232D3F] dark:bg-[#0F172A] dark:text-[#9CA3AF]">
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
              <tbody className="divide-y divide-[#E2E6EC] dark:divide-[#232D3F]">
                {visibleTerms.map((term) => {
                  const isMastered = masteredIds.has(term.id);
                  const normalSpeaking = speakingKey === `${term.id}-1`;
                  const slowSpeaking = speakingKey === `${term.id}-0.7`;

                  return (
                    <tr
                      key={term.id}
                      className={`transition-colors hover:bg-[#F8FAFC] dark:hover:bg-[#182234]/70 ${
                        isMastered
                          ? 'bg-[#FFFBEB]/40 dark:bg-[#78350F]/10'
                          : ''
                      }`}
                    >
                      <td className="py-4 ps-5 pe-2 align-top">
                        <input
                          type="checkbox"
                          checked={isMastered}
                          onChange={() => onToggleMastered(term.id)}
                          aria-label={`Mark ${term.english} as mastered`}
                          className="mt-1 h-4 w-4 cursor-pointer rounded border-[#CBD5E1] accent-[#1E3A8A] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E3A8A] dark:border-[#475569] dark:accent-[#60A5FA]"
                        />
                      </td>

                      <td className="whitespace-nowrap px-3 py-4 align-top text-xs text-[#6B7280] dark:text-[#9CA3AF]">
                        <span className="tabular-nums font-medium">
                          {getLocalizedSheetShortLabel(term.sheet, lang)} · {String(term.sheetIndex).padStart(2, '0')}
                        </span>
                      </td>

                      <td className="px-4 py-4 align-top">
                        <div
                          dir="ltr"
                          lang="en"
                          className="font-display text-left text-base font-semibold text-[#111827] dark:text-[#F3F4F6]"
                        >
                          {term.english}
                        </div>
                        <div
                          dir="rtl"
                          lang="ar"
                          className="font-arabic mt-1 text-left text-xs text-[#6B7280] dark:text-[#9CA3AF]"
                        >
                          {term.arabicPhonetic}
                        </div>
                      </td>

                      <td className="px-4 py-4 align-top text-right">
                        <p
                          dir="rtl"
                          lang="ar"
                          className={`font-arabic ml-auto max-w-md leading-relaxed text-[#111827] dark:text-[#F3F4F6] ${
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
                            className={`inline-flex min-h-9 items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors ${
                              normalSpeaking
                                ? 'border-[#1E3A8A] bg-[#1E3A8A] text-white dark:border-[#3B82F6] dark:bg-[#3B82F6]'
                                : 'border-[#E2E6EC] bg-white text-[#111827] hover:bg-[#EFF6FF] dark:border-[#232D3F] dark:bg-[#0F172A] dark:text-[#F3F4F6] dark:hover:bg-[#1E293B]'
                            }`}
                          >
                            <Volume2
                              className={`h-3.5 w-3.5 ${normalSpeaking ? 'animate-speaker-pulse' : ''}`}
                              aria-hidden="true"
                            />
                            <span className="tabular-nums">1.0×</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => handleSpeakRow(term, 0.7)}
                            aria-label={`Pronounce ${term.english} slowly`}
                            className={`inline-flex min-h-9 items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-colors ${
                              slowSpeaking
                                ? 'border-[#1E3A8A] bg-[#1E3A8A] text-white dark:border-[#3B82F6] dark:bg-[#3B82F6]'
                                : 'border-[#E2E6EC] bg-white text-[#374151] hover:bg-[#EFF6FF] dark:border-[#232D3F] dark:bg-[#0F172A] dark:text-[#D1D5DB] dark:hover:bg-[#1E293B]'
                            }`}
                          >
                            <Turtle
                              className={`h-3.5 w-3.5 ${slowSpeaking ? 'animate-speaker-pulse' : ''}`}
                              aria-hidden="true"
                            />
                            <span className="tabular-nums">0.7×</span>
                          </button>

                          <button
                            type="button"
                            onClick={() => onInspectTerm(term.id)}
                            aria-label={`Open ${term.english} in flashcards`}
                            title={t.openInFlashcards}
                            className="inline-flex min-h-9 items-center justify-center rounded-lg border border-transparent px-2 py-1.5 text-[#4B5563] transition-colors hover:border-[#E2E6EC] hover:bg-[#F1F5F9] hover:text-[#111827] dark:text-[#9CA3AF] dark:hover:border-[#232D3F] dark:hover:bg-[#1C2536] dark:hover:text-[#F3F4F6]"
                          >
                            <BookOpen className="h-4 w-4" aria-hidden="true" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Mobile Stacked Editorial List (Zero Horizontal Overflow) */}
          <ul className="mt-4 divide-y divide-[#E2E6EC] overflow-hidden rounded-2xl border border-[#E2E6EC] bg-white dark:divide-[#232D3F] dark:border-[#232D3F] dark:bg-[#131A26] md:hidden">
            {visibleTerms.map((term) => {
              const isMastered = masteredIds.has(term.id);
              const normalSpeaking = speakingKey === `${term.id}-1`;
              const slowSpeaking = speakingKey === `${term.id}-0.7`;

              return (
                <li
                  key={term.id}
                  className={`p-4 ${
                    isMastered ? 'bg-[#FFFBEB]/40 dark:bg-[#78350F]/10' : ''
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0 flex-1">
                      <p className="tabular-nums text-xs text-[#6B7280] dark:text-[#9CA3AF]">
                        {getLocalizedSheetLabel(term.sheet, lang)} · {String(term.sheetIndex).padStart(2, '0')}
                      </p>
                      <h3
                        dir="ltr"
                        lang="en"
                        className="font-display mt-1 text-left text-lg font-semibold text-[#111827] dark:text-[#F3F4F6]"
                      >
                        {term.english}
                      </h3>
                    </div>

                    <label className="inline-flex min-h-10 cursor-pointer items-center gap-2 text-xs font-medium text-[#374151] dark:text-[#D1D5DB]">
                      <input
                        type="checkbox"
                        checked={isMastered}
                        onChange={() => onToggleMastered(term.id)}
                        aria-label={`Mark ${term.english} as mastered`}
                        className="h-4 w-4 rounded border-[#CBD5E1] accent-[#1E3A8A] dark:accent-[#60A5FA]"
                      />
                      <span>{t.masteredLabel}</span>
                    </label>
                  </div>

                  <p
                    dir="rtl"
                    lang="ar"
                    className="font-arabic mt-3 border-t border-[#E2E6EC]/70 pt-3 text-base font-medium leading-relaxed text-[#111827] dark:border-[#232D3F]/70 dark:text-[#F3F4F6]"
                  >
                    {term.arabic}
                  </p>

                  <div className="mt-3.5 flex flex-wrap items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => handleSpeakRow(term, 1.0)}
                      aria-label={`Pronounce ${term.english} at normal speed`}
                      className={`inline-flex min-h-[48px] items-center gap-1.5 rounded-xl border px-4 py-2 text-sm font-medium transition-colors ${
                        normalSpeaking
                          ? 'border-[#1E3A8A] bg-[#1E3A8A] text-white ring-4 ring-[#1E3A8A]/20 dark:border-[#3B82F6] dark:bg-[#3B82F6] dark:ring-[#60A5FA]/25'
                          : 'border-[#E2E6EC] bg-[#F8F9FA] text-[#111827] dark:border-[#232D3F] dark:bg-[#0F172A] dark:text-[#F3F4F6]'
                      }`}
                    >
                      <Volume2
                        className={`h-4 w-4 ${normalSpeaking ? 'animate-speaker-pulse' : ''}`}
                        aria-hidden="true"
                      />
                      <span>1.0×</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => handleSpeakRow(term, 0.7)}
                      aria-label={`Pronounce ${term.english} slowly`}
                      className={`inline-flex min-h-[48px] items-center gap-1.5 rounded-xl border px-4 py-2 text-sm font-medium transition-colors ${
                        slowSpeaking
                          ? 'border-[#1E3A8A] bg-[#1E3A8A] text-white ring-4 ring-[#1E3A8A]/20 dark:border-[#3B82F6] dark:bg-[#3B82F6] dark:ring-[#60A5FA]/25'
                          : 'border-[#E2E6EC] bg-[#F8F9FA] text-[#374151] dark:border-[#232D3F] dark:bg-[#0F172A] dark:text-[#D1D5DB]'
                      }`}
                    >
                      <Turtle
                        className={`h-4 w-4 ${slowSpeaking ? 'animate-speaker-pulse' : ''}`}
                        aria-hidden="true"
                      />
                      <span>0.7×</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => onInspectTerm(term.id)}
                      className="ms-auto inline-flex min-h-[48px] items-center gap-1.5 rounded-xl px-3.5 py-2 text-sm font-medium text-[#1E3A8A] hover:bg-[#EFF6FF] dark:text-[#60A5FA] dark:hover:bg-[#1E293B]"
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
