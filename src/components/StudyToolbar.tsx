import { useEffect, useState } from 'react';
import { Repeat, Volume2 } from 'lucide-react';
import { getSheetInfo, type SheetInfo, type TermEntry } from '../data/terminology';
import type { SheetFilter } from '../utils/studyLogic';
import { speechEngine, type VoiceAccent } from '../utils/speechEngine';
import {
  getLocalizedSheetLabel,
  getLocalizedSheetShortLabel,
  getLocalizedSheetTopic,
  type UiDictionary,
  type UiLanguage,
} from '../utils/i18n';
import { MasteryRingPopover } from './MasteryRingPopover';

interface StudyToolbarProps {
  allTerms: readonly TermEntry[];
  sheetList: readonly SheetInfo[];
  masteredIds: ReadonlySet<string>;
  sheetFilter: SheetFilter;
  onSheetFilterChange: (filter: SheetFilter) => void;
  accent: VoiceAccent;
  onAccentChange: (accent: VoiceAccent) => void;
  selectedVoiceURI: string | null;
  onSelectedVoiceURIChange: (uri: string | null) => void;
  repeatTwice: boolean;
  onToggleRepeat: () => void;
  masteredCount: number;
  totalCount: number;
  lang: UiLanguage;
  dict: UiDictionary;
}

export function StudyToolbar({
  allTerms,
  sheetList,
  masteredIds,
  sheetFilter,
  onSheetFilterChange,
  accent,
  onAccentChange,
  selectedVoiceURI,
  onSelectedVoiceURIChange,
  repeatTwice,
  onToggleRepeat,
  masteredCount,
  totalCount,
  lang,
  dict,
}: StudyToolbarProps) {
  const [maleVoices, setMaleVoices] = useState<SpeechSynthesisVoice[]>(() =>
    speechEngine.getAvailableMaleVoices()
  );

  useEffect(() => {
    setMaleVoices(speechEngine.getAvailableMaleVoices());
    return speechEngine.subscribeVoices(() => {
      setMaleVoices(speechEngine.getAvailableMaleVoices());
    });
  }, []);

  const activeInfo = getSheetInfo(sheetFilter, sheetList);
  const totalSheetCount = Math.max(1, sheetList.length - 1);
  const masteryPct = totalCount > 0 ? Math.round((masteredCount / totalCount) * 100) : 0;

  const selectValue = selectedVoiceURI ? `voice:${selectedVoiceURI}` : `accent:${accent}`;

  const handleVoiceSelectChange = (raw: string) => {
    if (raw.startsWith('voice:')) {
      onSelectedVoiceURIChange(raw.slice(6));
    } else if (raw.startsWith('accent:')) {
      onSelectedVoiceURIChange(null);
      onAccentChange(raw.slice(7) as VoiceAccent);
    }
  };

  return (
    <section
      aria-label={dict.toolbar.regionAria}
      className="border-b border-[#D8C59B]/60 bg-[#FFFDF9]/72 backdrop-blur-xl transition-colors duration-200 dark:border-amber-400/15 dark:bg-[#12151B]/72"
    >
      <div className="mx-auto max-w-6xl space-y-2 px-3 py-2.5 sm:space-y-2.5 sm:px-6 sm:py-3">
        {/* Row 1: Horizontally Scrollable Snap-X Sheet Pills + Compact Audio Controls */}
        <div className="flex flex-col gap-2 lg:flex-row lg:items-center lg:justify-between lg:gap-3">
          <div
            role="tablist"
            aria-label={dict.toolbar.sheetFilterAria}
            className="no-scrollbar flex min-w-0 snap-x snap-mandatory flex-nowrap items-center gap-1 overflow-x-auto overscroll-x-contain rounded-xl border border-[#D8C59B]/70 bg-[#EFE8D8]/75 p-1 backdrop-blur-md dark:border-amber-400/20 dark:bg-[#0D0F12]/75 sm:gap-0.5 sm:rounded-lg"
          >
            {sheetList.map((sheet) => {
              const active = sheetFilter === sheet.id;
              const shortLbl = getLocalizedSheetShortLabel(sheet.sheetNumber, lang);
              const fullLbl = getLocalizedSheetLabel(
                sheet.sheetNumber,
                lang,
                sheet.customLabel
              );
              const topicLbl = getLocalizedSheetTopic(
                sheet.sheetNumber,
                sheet.topic,
                lang,
                totalSheetCount
              );
              return (
                <button
                  key={sheet.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  aria-label={`${fullLbl} (${sheet.count} ${dict.toolbar.termsWord})`}
                  title={`${fullLbl} — ${topicLbl} (${sheet.count} ${dict.toolbar.termsWord})`}
                  data-sheet-pill={sheet.id}
                  onClick={() => onSheetFilterChange(sheet.id)}
                  className={`inline-flex min-h-[44px] shrink-0 snap-start items-center gap-1 whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-medium transition-all duration-150 active:scale-[0.96] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#9A6B1E] dark:focus-visible:outline-[#D4AF37] sm:min-h-8 sm:rounded-md sm:px-2.5 sm:py-1 ${
                    active
                      ? 'bg-[#FFFDF9] text-[#1C1917] shadow-xs ring-1 ring-[#D4AF37]/40 dark:bg-[#1C2029] dark:text-[#F5F3EF] dark:ring-amber-400/30'
                      : 'text-[#57534E] hover:text-[#1C1917] dark:text-[#9CA3AF] dark:hover:text-[#F5F3EF]'
                  }`}
                >
                  <span>{shortLbl}</span>
                  {sheet.id === 'all' && (
                    <span
                      className={`tabular-nums text-[11px] font-semibold ${
                        active
                          ? 'text-[#9A6B1E] dark:text-[#D4AF37]'
                          : 'text-[#78716C] dark:text-[#9CA3AF]'
                      }`}
                    >
                      {sheet.count}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {/* Right: Male Voice Selector + Repeat 2x */}
          <div className="flex items-center gap-2 sm:gap-3 lg:shrink-0">
            <div className="inline-flex min-w-0 flex-1 items-center gap-2 sm:flex-initial">
              <label
                htmlFor="voice-accent-select"
                className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap text-xs font-medium text-[#57534E] dark:text-[#9CA3AF]"
              >
                <Volume2 className="h-3.5 w-3.5 text-[#9A6B1E] dark:text-[#D4AF37]" aria-hidden="true" />
                <span className="hidden sm:inline">{dict.toolbar.maleVoice}</span>
              </label>
              <select
                id="voice-accent-select"
                value={selectValue}
                onChange={(e) => handleVoiceSelectChange(e.target.value)}
                className="min-h-[44px] w-full min-w-0 truncate rounded-xl border border-[#D8C59B]/75 bg-[#FFFDF9]/80 px-2.5 py-1.5 text-base font-medium text-[#1C1917] backdrop-blur-md transition-all duration-150 hover:border-[#D4AF37]/60 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#9A6B1E] dark:border-amber-400/20 dark:bg-[#15181E]/75 dark:text-[#F5F3EF] dark:hover:border-amber-400/35 dark:focus-visible:outline-[#D4AF37] sm:min-h-9 sm:w-auto sm:max-w-[205px] sm:rounded-lg sm:text-xs"
              >
                <optgroup label={dict.toolbar.autoMaleAccent}>
                  <option value="accent:en-US">{dict.toolbar.maleEnglishUS}</option>
                  <option value="accent:en-GB">{dict.toolbar.maleEnglishUK}</option>
                </optgroup>
                {maleVoices.length > 0 && (
                  <optgroup label={dict.toolbar.detectedMaleVoices}>
                    {maleVoices.slice(0, 10).map((voice) => (
                      <option
                        key={voice.voiceURI || voice.name}
                        value={`voice:${voice.voiceURI || voice.name}`}
                      >
                        {voice.name.replace(/Microsoft |Google |Apple /gi, '')} ({voice.lang})
                      </option>
                    ))}
                  </optgroup>
                )}
              </select>
            </div>

            <button
              type="button"
              aria-pressed={repeatTwice}
              onClick={onToggleRepeat}
              className={`inline-flex min-h-[44px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl border px-3 py-1.5 text-xs font-medium backdrop-blur-md transition-all duration-150 active:scale-[0.96] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#9A6B1E] dark:focus-visible:outline-[#D4AF37] sm:min-h-9 sm:rounded-lg ${
                repeatTwice
                  ? 'border-[#9A6B1E] bg-[#9A6B1E] text-[#FFFDF9] dark:border-[#D4AF37] dark:bg-[#D4AF37] dark:text-[#0D0F12]'
                  : 'border-[#D8C59B]/75 bg-[#FFFDF9]/80 text-[#57534E] hover:border-[#D4AF37]/60 hover:bg-[#F4EEE1] hover:text-[#1C1917] dark:border-amber-400/20 dark:bg-[#15181E]/75 dark:text-[#D6D3CD] dark:hover:border-amber-400/35 dark:hover:bg-[#1C2029]'
              }`}
            >
              <Repeat className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{dict.toolbar.repeatTwice}</span>
            </button>
          </div>
        </div>

        {/* Row 2: Unboxed Active Sheet Topic & Mastery Progress Metadata */}
        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-xs text-[#57534E] dark:text-[#9CA3AF]">
          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
            <span className="font-semibold text-[#1C1917] dark:text-[#F5F3EF]">
              {getLocalizedSheetLabel(
                activeInfo.sheetNumber,
                lang,
                activeInfo.customLabel
              )}
            </span>
            <span aria-hidden="true" className="hidden text-[#C7B899] dark:text-amber-500/35 sm:inline">·</span>
            <span className="hidden sm:inline">
              {getLocalizedSheetTopic(
                activeInfo.sheetNumber,
                activeInfo.topic,
                lang,
                totalSheetCount
              )}
            </span>
            <span aria-hidden="true" className="text-[#C7B899] dark:text-amber-500/35">·</span>
            <span className="tabular-nums">
              {activeInfo.count} {dict.toolbar.termsWord}
            </span>
          </div>

          <div className="flex items-center gap-2.5">
            <span className="tabular-nums font-medium text-[#1C1917] dark:text-[#F5F3EF]">
              {dict.toolbar.masteredProgress(masteredCount, totalCount)}
            </span>
            {/* Desktop Mastery Ring (Mobile shows this directly in the compact top Header) */}
            <div className="hidden md:flex">
              <MasteryRingPopover
                allTerms={allTerms}
                sheetList={sheetList}
                masteredIds={masteredIds}
                activePercentage={masteryPct}
                activeSheetFilter={sheetFilter}
                onSelectSheet={onSheetFilterChange}
                lang={lang}
                dict={dict}
              />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
