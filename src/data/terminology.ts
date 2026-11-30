import type {
  BuiltInSheetNumber,
  SheetFilter,
  SheetInfo,
  SheetNumber,
  TermEntry,
} from './terminologyTypes';
import { SHEETS_1_TO_4 } from './sheets1to4';
import { SHEETS_7_TO_10 } from './sheets7to10';
import { SHEETS_11_TO_12 } from './sheets11to12';

export type {
  BuiltInSheetNumber,
  SheetFilter,
  SheetInfo,
  SheetNumber,
  TermEntry,
} from './terminologyTypes';

/**
 * 100% complete dataset across all 10 uploaded ST250 Terminology Sheets:
 * Sheets 1, 2, 3, 4, 7, 8, 9, 10, 11, and 12 (282 terms total).
 */
export const TERMINOLOGY_DATA: readonly TermEntry[] = [
  ...SHEETS_1_TO_4,
  ...SHEETS_7_TO_10,
  ...SHEETS_11_TO_12,
];

export const SHEET_NUMBERS: readonly BuiltInSheetNumber[] = [1, 2, 3, 4, 7, 8, 9, 10, 11, 12];

export const SHEET_TOPICS: Record<BuiltInSheetNumber, string> = {
  1: 'Trinity, Christ & Salvation',
  2: 'Liturgy, Sacraments & Nature',
  3: 'Incarnation, Grace & Redemption',
  4: 'Divine Attributes & Holiness',
  7: 'Biblical & Liturgical Terms',
  8: 'Soteriology & Christology',
  9: 'Councils, Patristics & Exegesis',
  10: 'Church Fathers & Patrologia',
  11: 'Atonement Theories & Ecclesiology',
  12: 'Cyrillian Christology & Sacraments',
};

export const SHEET_LIST: readonly SheetInfo[] = [
  {
    id: 'all',
    sheetNumber: null,
    shortLabel: 'All',
    label: 'All Sheets',
    topic: 'Complete ST250 Collection (10 Sheets)',
    count: TERMINOLOGY_DATA.length,
  },
  ...SHEET_NUMBERS.map((num) => ({
    id: `sheet${num}` as SheetFilter,
    sheetNumber: num,
    shortLabel: `S${num}`,
    label: `Sheet ${num}`,
    topic: SHEET_TOPICS[num],
    count: TERMINOLOGY_DATA.filter((term) => term.sheet === num).length,
  })),
];

export function getSheetInfo(
  filter: SheetFilter,
  sheetList: readonly SheetInfo[] = SHEET_LIST
): SheetInfo {
  return sheetList.find((item) => item.id === filter) ?? sheetList[0];
}

