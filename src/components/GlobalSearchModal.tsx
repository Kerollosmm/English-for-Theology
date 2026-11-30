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
      className="fixed inset-0 z-50 flex items-end justify-center bg-[#0D0F12]/55 p-0 backdrop-blur-sm sm:items-start sm:px-4 sm:pt-20"
    >
      <div className="manuscript-folio animate-bottom-sheet pb-safe flex max-h-[84vh] w-full max-w-2xl flex-col overflow-hidden rounded-t-3xl border border-b-0 border-[#D8C59B]/85 bg-[#FFFDF9]/90 shadow-2xl backdrop-blur-xl dark:border-amber-400/25 dark:bg-[#15181E]/88 sm:max-h-[78vh] sm:rounded-2xl sm:border-b sm:pb-0">
        {/* Mobile Native Bottom-Sheet Drag Handle */}
        <div className="flex justify-center pt-2.5 pb-1 sm:hidden" aria-hidden="true">
          <span className="h-1.5 w-11 rounded-full bg-[#D8C59B]/80 dark:bg-amber-400/30" />
        </div>

        {/* Top Search Bar */}
        <div className="flex items-center gap-2.5 border-b border-[#E6DEC8]/85 px-4 py-3 dark:border-amber-500/15 sm:px-5">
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
              className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-[#78716C] transition-all duration-150 hover:bg-[#EFE8D8] hover:text-[#1C1917] active:scale-[0.94] dark:text-[#9CA3AF] dark:hover:bg-[#232833] dark:hover:text-[#F5F3EF]"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          )}

          <button
            type="button"
            onClick={onClose}
            aria-label={dict.pwa.close}
            className="inline-flex min-h-[40px] min-w-[40px] shrink-0 items-center justify-center gap-1 rounded-xl border border-[#E6DEC8] bg-[#F7F3EA]/90 px-2.5 py-1 text-xs font-medium text-[#57534E] transition-all duration-150 hover:border-[#D4AF37]/60 hover:text-[#1C1917] active:scale-[0.96] dark:border-amber-500/20 dark:bg-[#101318]/85 dark:text-[#9CA3AF] dark:hover:text-[#F5F3EF] sm:min-h-[34px] sm:min-w-0 sm:rounded-lg"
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
                    className="rounded-lg border border-[#E6DEC8] bg-[#F7F3EA] px-3 py-1.5 text-xs font-medium text-[#57534E] transition-colors hover:border-[#9A6B1E]/55 hover:bg-[#FBF4E2] hover:text-[#1C1917] dark:border-amber-500/15 dark:bg-[#101318] dark:text-[#D6D3CD] dark:hover:border-amber-400/40 dark:hover:bg-[#1C2029]"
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
                    className="flex items-center justify-between gap-2.5 rounded-xl border border-transparent bg-[#F7F3EA]/70 px-3 py-2.5 transition-colors hover:border-[#D8C59B] hover:bg-[#FBF4E2]/70 dark:bg-[#101318]/80 dark:hover:border-amber-500/25 dark:hover:bg-[#1A1F28]"
                  >
                    <button
                      type="button"
                      onClick={() => handleJumpToTerm(term.id)}
                      className="min-w-0 flex-1 text-start focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#9A6B1E] dark:focus-visible:outline-[#D4AF37]"
                    >
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="inline-flex shrink-0 items-center rounded-md bg-[#EFE8D8] px-1.5 py-0.5 text-[11px] font-bold text-[#7F1D1D] dark:bg-[#1E222B] dark:text-[#D4AF37]">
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
                        className={`inline-flex h-10 w-10 items-center justify-center rounded-lg border transition-all duration-200 active:scale-95 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#9A6B1E] dark:focus-visible:outline-[#D4AF37] ${
                          isSpeaking
                            ? 'border-[#9A6B1E] bg-[#FBF4E2] text-[#7F1D1D] ring-2 ring-[#9A6B1E]/20 dark:border-[#D4AF37] dark:bg-[#D4AF37]/18 dark:text-[#FDE68A] dark:ring-[#D4AF37]/25'
                            : 'border-[#E6DEC8] bg-[#FFFDF9] text-[#9A6B1E] hover:border-[#9A6B1E]/60 hover:bg-[#FBF4E2] dark:border-amber-500/20 dark:bg-[#15181E] dark:text-[#D4AF37] dark:hover:border-amber-400/45 dark:hover:bg-[#1C2029]'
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
                        className="hidden h-10 w-10 items-center justify-center rounded-lg border border-[#E6DEC8] bg-[#FFFDF9] text-[#57534E] transition-colors hover:border-[#D4AF37]/60 hover:text-[#1C1917] dark:border-amber-500/15 dark:bg-[#15181E] dark:text-[#9CA3AF] dark:hover:text-[#F5F3EF] sm:inline-flex"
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
