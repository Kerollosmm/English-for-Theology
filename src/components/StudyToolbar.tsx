import { useEffect, useState } from 'react';
import { Repeat, Volume2 } from 'lucide-react';
import { getSheetInfo, SHEET_LIST } from '../data/terminology';
import type { SheetFilter } from '../utils/studyLogic';
import { speechEngine, type VoiceAccent } from '../utils/speechEngine';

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
      aria-label="Study controls and audio settings"
      className="border-b border-[#E2E6EC] bg-white/75 dark:border-[#232D3F] dark:bg-[#101622]/75"
    >
      <div className="mx-auto max-w-6xl space-y-2.5 px-4 py-3 sm:px-6">
        {/* Row 1: All 10 Sheet Tabs + Audio Controls */}
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div
            role="tablist"
            aria-label="Terminology sheet filter"
            className="flex max-w-full items-center gap-0.5 overflow-x-auto rounded-lg border border-[#E2E6EC] bg-[#F1F5F9] p-1 dark:border-[#232D3F] dark:bg-[#0B0F17]"
          >
            {SHEET_LIST.map((sheet) => {
              const active = sheetFilter === sheet.id;
              return (
                <button
                  key={sheet.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  aria-label={`${sheet.label} (${sheet.count} terms)`}
                  title={`${sheet.label} — ${sheet.topic} (${sheet.count} terms)`}
                  onClick={() => onSheetFilterChange(sheet.id)}
                  className={`inline-flex min-h-8 shrink-0 items-center gap-1 whitespace-nowrap rounded-md px-2.5 py-1 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#1E3A8A] ${
                    active
                      ? 'bg-white text-[#111827] shadow-xs dark:bg-[#1C2536] dark:text-[#F3F4F6]'
                      : 'text-[#4B5563] hover:text-[#111827] dark:text-[#9CA3AF] dark:hover:text-[#F3F4F6]'
                  }`}
                >
                  <span>{sheet.shortLabel}</span>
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
          <div className="flex flex-wrap items-center gap-2.5 sm:gap-3 lg:shrink-0">
            <div className="inline-flex items-center gap-2">
              <label
                htmlFor="voice-accent-select"
                className="inline-flex items-center gap-1.5 whitespace-nowrap text-xs font-medium text-[#4B5563] dark:text-[#9CA3AF]"
              >
                <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Male Voice</span>
              </label>
              <select
                id="voice-accent-select"
                value={selectValue}
                onChange={(e) => handleVoiceSelectChange(e.target.value)}
                className="min-h-9 max-w-[205px] truncate rounded-lg border border-[#E2E6EC] bg-white px-2.5 py-1.5 text-xs font-medium text-[#111827] transition-colors hover:border-[#CBD5E1] focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#1E3A8A] dark:border-[#232D3F] dark:bg-[#131A26] dark:text-[#F3F4F6] dark:hover:border-[#334155]"
              >
                <optgroup label="Auto Male Accent">
                  <option value="accent:en-US">Male · English (US)</option>
                  <option value="accent:en-GB">Male · English (UK)</option>
                </optgroup>
                {maleVoices.length > 0 && (
                  <optgroup label="Detected Male Voices">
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
              className={`inline-flex min-h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[#1E3A8A] ${
                repeatTwice
                  ? 'border-[#1E3A8A] bg-[#1E3A8A] text-white dark:border-[#3B82F6] dark:bg-[#3B82F6] dark:text-white'
                  : 'border-[#E2E6EC] bg-white text-[#374151] hover:bg-[#F1F5F9] dark:border-[#232D3F] dark:bg-[#131A26] dark:text-[#D1D5DB] dark:hover:bg-[#1C2536]'
              }`}
            >
              <Repeat className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Repeat 2×</span>
            </button>
          </div>
        </div>

        {/* Row 2: Unboxed Active Sheet Topic & Mastery Progress Metadata */}
        <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 text-xs text-[#4B5563] dark:text-[#9CA3AF]">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-semibold text-[#111827] dark:text-[#F3F4F6]">
              {activeInfo.label}
            </span>
            <span aria-hidden="true">·</span>
            <span>{activeInfo.topic}</span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">{activeInfo.count} terms</span>
          </div>

          <div className="flex items-center gap-2">
            <span className="tabular-nums font-medium text-[#111827] dark:text-[#F3F4F6]">
              {masteredCount} of {totalCount} mastered
            </span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">{masteryPct}%</span>
          </div>
        </div>
      </div>
    </section>
  );
}
