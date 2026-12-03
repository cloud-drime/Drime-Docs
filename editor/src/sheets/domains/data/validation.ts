export interface ValidationValues {
  type: number;
  operator: number;
  allowBlank: boolean;
  showDropDown: boolean;
  formula1: string;
  formula2: string;
  showInput: boolean;
  promptTitle: string;
  prompt: string;
  showError: boolean;
  errorStyle: number;
  errorTitle: string;
  error: string;
}

export const V_TYPE = {none: 0, custom: 1, date: 2, decimal: 3, list: 4, textLength: 5, time: 6, whole: 7};
