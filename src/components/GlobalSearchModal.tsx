import { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowUpRight, Check, Search, Volume2, X } from 'lucide-react';
import type { TermEntry } from '../data/terminology';
import { filterTerms } from '../utils/studyLogic';
import { speechEngine, type VoiceAccent } from '../utils/speechEngine';
import {
  getLocalizedSheetShortLabel,
  type UiDictionary,
  type UiLanguage,
} from '../utils/i18n';
import { AudioWaveform } from './AudioWaveform';

interface GlobalSearchModalProps {
  isOpen: boolean;
  onClose: () => void;
  allTerms: readonly TermEntry[];
  masteredIds: ReadonlySet<string>;
  accent: VoiceAccent;
  voiceURI: string | null;
  repeatTwice: boolean;
  onSelectTerm: (termId: string) => void;
  lang: UiLanguage;
  dict: UiDictionary;
}

const MAX_DISPLAY_RESULTS = 28;

export function GlobalSearchModal({
  isOpen,
  onClose,
  allTerms,
  masteredIds,
  accent,
  voiceURI,
  repeatTwice,
  onSelectTerm,
  lang,
  dict,
}: GlobalSearchModalProps) {
  const [query, setQuery] = useState('');
  const [speakingTermId, setSpeakingTermId] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!isOpen) {
      setQuery('');
      setSpeakingTermId(null);
      return;
    }

    const focusTimer = window.setTimeout(() => {
      inputRef.current?.focus();
    }, 30);

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => {
      window.clearTimeout(focusTimer);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [isOpen, onClose]);

  const matchingTerms = useMemo(() => {
    const trimmed = query.trim();
    if (!trimmed) return [];
    return filterTerms(allTerms, {
      sheetFilter: 'all',
      searchQuery: trimmed,
    });
  }, [allTerms, query]);

  const visibleResults = useMemo(
    () => matchingTerms.slice(0, MAX_DISPLAY_RESULTS),
    [matchingTerms]
  );

  if (!isOpen) return null;

  const handleSpeakTerm = (term: TermEntry) => {
    speechEngine.speak({
      text: term.spokenText,
      accent,
      voiceURI,
      rate: 1.0,
      repeatTwice,
      onStart: () => setSpeakingTermId(term.id),
      onEnd: () => setSpeakingTermId(null),
    });
  };

  const handleJumpToTerm = (termId: string) => {
    speechEngine.cancel();
    setSpeakingTermId(null);
    onClose();
    onSelectTerm(termId);
  };

  const hasQuery = query.trim().length > 0;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="global-search-heading"
      data-global-search-modal="true"
      data-bottom-sheet="true"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/60 p-0 sm:items-start sm:px-4 sm:pt-20"
    >
      <div className="pb-safe flex max-h-[84vh] w-full max-w-2xl flex-col overflow-hidden rounded-t-2xl border border-b-0 border-[#E5DEC9] bg-[#FFFFFF] dark:border-[#262B36] dark:bg-[#161920] sm:max-h-[78vh] sm:rounded-xl sm:border-b sm:pb-0">
        {/* Top Search Bar */}
        <div className="flex items-center gap-2.5 border-b border-[#E5DEC9] px-4 py-3 dark:border-[#262B36] sm:px-5">
          <Search
            className="h-5 w-5 shrink-0 text-[#9A6B1E] dark:text-[#D4AF37]"
            aria-hidden="true"
          />
          <h2 id="global-search-heading" className="sr-only">
            {dict.searchModal.title}
          </h2>
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={dict.searchModal.placeholder}
            aria-label={dict.searchModal.placeholder}
            className="min-h-[44px] flex-1 bg-transparent text-base text-[#1C1917] placeholder:text-[#78716C] focus:outline-none dark:text-[#F5F3EF] dark:placeholder:text-[#9CA3AF] sm:min-h-[40px]"
          />

          {hasQuery && (
            <button
              type="button"
              onClick={() => {
                setQuery('');
                inputRef.current?.focus();
              }}
              aria-label={dict.termList.clearSearch}
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-[#78716C] hover:bg-[#F7F4ED] hover:text-[#1C1917] dark:text-[#9CA3AF] dark:hover:bg-[#212631] dark:hover:text-[#F5F3EF]"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          )}

          <button
            type="button"
            onClick={onClose}
            aria-label={dict.pwa.close}
            className="inline-flex min-h-[40px] min-w-[40px] shrink-0 items-center justify-center gap-1 rounded-lg border border-[#E5DEC9] bg-[#F7F4ED] px-2.5 py-1 text-xs font-medium text-[#57534E] hover:text-[#1C1917] dark:border-[#262B36] dark:bg-[#0D0F12] dark:text-[#9CA3AF] dark:hover:text-[#F5F3EF] sm:min-h-[34px] sm:min-w-0"
          >
            <span className="hidden sm:inline">{dict.searchModal.escClose}</span>
            <X className="h-4 w-4 sm:hidden" aria-hidden="true" />
          </button>
        </div>

        {/* Results Body */}
        <div className="flex-1 overflow-y-auto px-3 py-3 sm:px-4">
          {!hasQuery ? (
            <div className="px-4 py-10 text-center">
              <p className="text-sm text-[#57534E] dark:text-[#9CA3AF]">
                {dict.searchModal.emptyPrompt}
              </p>
              <div
                dir="ltr"
                className="mt-4 flex flex-wrap items-center justify-center gap-2"
              >
                {['Theotokos', 'Hypostasis', 'Eucharist', 'الثالوث'].map((sample) => (
                  <button
                    key={sample}
                    type="button"
                    onClick={() => {
                      setQuery(sample);
                      inputRef.current?.focus();
                    }}
                    className="rounded-lg border border-[#E5DEC9] bg-[#F7F4ED] px-3 py-1.5 text-xs font-medium text-[#57534E] hover:border-[#9A6B1E]/55 hover:text-[#1C1917] dark:border-[#262B36] dark:bg-[#0D0F12] dark:text-[#D6D3CD] dark:hover:border-[#D4AF37]/45"
                  >
                    {sample}
                  </button>
                ))}
              </div>
            </div>
          ) : matchingTerms.length === 0 ? (
            <div className="px-4 py-10 text-center">
              <p className="text-sm font-medium text-[#1C1917] dark:text-[#F5F3EF]">
                {dict.searchModal.noResults}
              </p>
            </div>
          ) : (
            <div className="space-y-1.5">
              <p className="px-2 pb-1 text-xs font-medium text-[#78716C] dark:text-[#9CA3AF]">
                {dict.searchModal.resultsCount(
                  visibleResults.length,
                  matchingTerms.length
                )}
              </p>

              {visibleResults.map((term) => {
                const isSpeaking = speakingTermId === term.id;
                const isMastered = masteredIds.has(term.id);

                return (
                  <div
                    key={term.id}
                    className="flex items-center justify-between gap-2.5 rounded-lg border border-[#E5DEC9] bg-[#F7F4ED] px-3 py-2.5 dark:border-[#262B36] dark:bg-[#0D0F12]"
                  >
                    <button
                      type="button"
                      onClick={() => handleJumpToTerm(term.id)}
                      className="min-w-0 flex-1 text-start focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#9A6B1E] dark:focus-visible:outline-[#D4AF37]"
                    >
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="inline-flex shrink-0 items-center rounded bg-[#FFFFFF] px-1.5 py-0.5 text-[11px] font-bold text-[#7F1D1D] dark:bg-[#161920] dark:text-[#D4AF37]">
                          {getLocalizedSheetShortLabel(term.sheet, lang)}
                        </span>
                        <span
                          dir="ltr"
                          lang="en"
                          className="font-display text-sm font-semibold text-[#1C1917] dark:text-[#F5F3EF] sm:text-base"
                        >
                          {term.english}
                        </span>
                        {isMastered && (
                          <span
                            title={dict.flashcards.mastered}
                            className="inline-flex items-center text-[#9A6B1E] dark:text-[#D4AF37]"
                          >
                            <Check className="h-3.5 w-3.5" aria-hidden="true" />
                          </span>
                        )}
                      </div>

                      <p
                        dir="rtl"
                        lang="ar"
                        className={`font-arabic mt-1 line-clamp-2 text-sm text-[#57534E] dark:text-[#D6D3CD] ${
                          lang === 'ar' ? 'text-right' : 'text-left'
                        }`}
                      >
                        {term.arabic}
                      </p>
                    </button>

                    <div className="flex shrink-0 items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleSpeakTerm(term)}
                        aria-label={`Pronounce ${term.english}`}
                        className={`inline-flex h-10 w-10 items-center justify-center rounded-lg border focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#9A6B1E] dark:focus-visible:outline-[#D4AF37] ${
                          isSpeaking
                            ? 'border-[#9A6B1E] bg-[#FBF4E2] text-[#7F1D1D] dark:border-[#D4AF37] dark:bg-[#232016] dark:text-[#FDE68A]'
                            : 'border-[#E5DEC9] bg-[#FFFFFF] text-[#9A6B1E] hover:border-[#9A6B1E]/60 dark:border-[#262B36] dark:bg-[#161920] dark:text-[#D4AF37] dark:hover:border-[#D4AF37]/50'
                        }`}
                      >
                        {isSpeaking ? (
                          <AudioWaveform tone="gold" size="sm" />
                        ) : (
                          <Volume2 className="h-4 w-4" aria-hidden="true" />
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={() => handleJumpToTerm(term.id)}
                        aria-label={`${dict.searchModal.openCard}: ${term.english}`}
                        title={dict.searchModal.openCard}
                        className="hidden h-10 w-10 items-center justify-center rounded-lg border border-[#E5DEC9] bg-[#FFFFFF] text-[#57534E] hover:border-[#9A6B1E]/60 hover:text-[#1C1917] dark:border-[#262B36] dark:bg-[#161920] dark:text-[#9CA3AF] dark:hover:text-[#F5F3EF] sm:inline-flex"
                      >
                        <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
