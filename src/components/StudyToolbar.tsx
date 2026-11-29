import { useEffect, useState } from 'react';
import { Repeat, Volume2 } from 'lucide-react';
import { getSheetInfo, SHEET_LIST } from '../data/terminology';
import type { SheetFilter } from '../utils/studyLogic';
import { speechEngine, type VoiceAccent } from '../utils/speechEngine';
import {
  getLocalizedSheetLabel,
  getLocalizedSheetShortLabel,
  getLocalizedSheetTopic,
  type UiDictionary,
  type UiLanguage,
} from '../utils/i18n';

interface StudyToolbarProps {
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

  const activeInfo = getSheetInfo(sheetFilter);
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
      className="border-b border-[#E2E6EC] bg-white/75 dark:border-[#232D3F] dark:bg-[#101622]/75"
    >
      <div className="mx-auto max-w-6xl space-y-2 px-4 py-2.5 sm:space-y-2.5 sm:px-6 sm:py-3">
        {/* Row 1: Horizontally Scrollable Sheet Pills + Audio Controls */}
        <div className="flex flex-col gap-2 lg:flex-row lg:items-center lg:justify-between lg:gap-3">
          <div
            role="tablist"
            aria-label={dict.toolbar.sheetFilterAria}
            className="no-scrollbar flex max-w-full flex-nowrap items-center gap-1 overflow-x-auto overscroll-x-contain rounded-xl border border-[#E2E6EC] bg-[#F1F5F9] p-1 dark:border-[#232D3F] dark:bg-[#0B0F17] sm:gap-0.5 sm:rounded-lg"
          >
            {SHEET_LIST.map((sheet) => {
              const active = sheetFilter === sheet.id;
              const shortLbl = getLocalizedSheetShortLabel(sheet.sheetNumber, lang);
              const fullLbl = getLocalizedSheetLabel(sheet.sheetNumber, lang);
              const topicLbl = getLocalizedSheetTopic(sheet.sheetNumber, sheet.topic, lang);
              return (
                <button
                  key={sheet.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  aria-label={`${fullLbl} (${sheet.count} ${dict.toolbar.termsWord})`}
                  title={`${fullLbl} — ${topicLbl} (${sheet.count} ${dict.toolbar.termsWord})`}
                  onClick={() => onSheetFilterChange(sheet.id)}
                  className={`inline-flex min-h-[40px] shrink-0 items-center gap-1 whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#1E3A8A] sm:min-h-8 sm:rounded-md sm:px-2.5 sm:py-1 ${
                    active
                      ? 'bg-white text-[#111827] shadow-xs dark:bg-[#1C2536] dark:text-[#F3F4F6]'
                      : 'text-[#4B5563] hover:text-[#111827] dark:text-[#9CA3AF] dark:hover:text-[#F3F4F6]'
                  }`}
                >
                  <span>{shortLbl}</span>
                  {sheet.id === 'all' && (
                    <span
                      className={`tabular-nums text-[11px] ${
                        active
                          ? 'text-[#1E3A8A] dark:text-[#60A5FA]'
                          : 'text-[#6B7280]'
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
          <div className="flex flex-wrap items-center gap-2 sm:gap-3 lg:shrink-0">
            <div className="inline-flex min-w-0 flex-1 items-center gap-2 sm:flex-initial">
              <label
                htmlFor="voice-accent-select"
                className="inline-flex shrink-0 items-center gap-1.5 whitespace-nowrap text-xs font-medium text-[#4B5563] dark:text-[#9CA3AF]"
              >
                <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span className="hidden sm:inline">{dict.toolbar.maleVoice}</span>
              </label>
              <select
                id="voice-accent-select"
                value={selectValue}
                onChange={(e) => handleVoiceSelectChange(e.target.value)}
                className="min-h-[44px] w-full min-w-0 max-w-[220px] truncate rounded-lg border border-[#E2E6EC] bg-white px-2.5 py-1.5 text-base font-medium text-[#111827] transition-colors hover:border-[#CBD5E1] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#1E3A8A] dark:border-[#232D3F] dark:bg-[#131A26] dark:text-[#F3F4F6] dark:hover:border-[#334155] sm:min-h-9 sm:w-auto sm:max-w-[205px] sm:text-xs"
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
              className={`inline-flex min-h-[44px] shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#1E3A8A] sm:min-h-9 ${
                repeatTwice
                  ? 'border-[#1E3A8A] bg-[#1E3A8A] text-white dark:border-[#3B82F6] dark:bg-[#3B82F6] dark:text-white'
                  : 'border-[#E2E6EC] bg-white text-[#374151] hover:bg-[#F1F5F9] dark:border-[#232D3F] dark:bg-[#131A26] dark:text-[#D1D5DB] dark:hover:bg-[#1C2536]'
              }`}
            >
              <Repeat className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{dict.toolbar.repeatTwice}</span>
            </button>
          </div>
        </div>

        {/* Row 2: Unboxed Active Sheet Topic & Mastery Progress Metadata */}
        <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-xs text-[#4B5563] dark:text-[#9CA3AF]">
          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
            <span className="font-semibold text-[#111827] dark:text-[#F3F4F6]">
              {getLocalizedSheetLabel(activeInfo.sheetNumber, lang)}
            </span>
            <span aria-hidden="true" className="hidden sm:inline">·</span>
            <span className="hidden sm:inline">
              {getLocalizedSheetTopic(activeInfo.sheetNumber, activeInfo.topic, lang)}
            </span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">
              {activeInfo.count} {dict.toolbar.termsWord}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <span className="tabular-nums font-medium text-[#111827] dark:text-[#F3F4F6]">
              {dict.toolbar.masteredProgress(masteredCount, totalCount)}
            </span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">{masteryPct}%</span>
          </div>
        </div>
      </div>
    </section>
  );
}
