export type BuiltInSheetNumber = 1 | 2 | 3 | 4 | 7 | 8 | 9 | 10 | 11 | 12;

export type SheetNumber = number;

export type SheetFilter = 'all' | `sheet${number}`;

export interface TermEntry {
  id: string;
  sheet: SheetNumber;
  sheetIndex: number;
  english: string;
  arabic: string;
  ipa: string;
  phonetic: string;
  arabicPhonetic: string;
  spokenText: string;
  exampleEn?: string;
  exampleAr?: string;
}

export interface SheetInfo {
  id: SheetFilter;
  sheetNumber: SheetNumber | null;
  shortLabel: string;
  label: string;
  topic: string;
  count: number;
  isCustom?: boolean;
  customLabel?: string;
}
