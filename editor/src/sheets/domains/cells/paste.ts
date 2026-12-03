export const PASTE_KIND = {
  all: 0,
  formulas: 1,
  formulaNumberFormat: 2,
  formulaFormatting: 3,
  allButBorders: 4,
  formulaColumnWidth: 5,
  values: 7,
  valueNumberFormat: 8,
  valueFormatting: 9,
  formatting: 10,
  comments: 26,
  columnWidth: 27,
} as const;

export interface SpecialPasteSpec {
  props: number;
  operation?: number;
  transpose?: boolean;
  skipBlanks?: boolean;
}
