import {message, type MessageDescriptor} from '../../../i18n';

const PAGE_NUM = {top: 1, bottom: 2, right: 0, left: 1, center: 2} as const;

export const SECTION_BREAK = {nextPage: 0, oddPage: 1, evenPage: 2, continuous: 3} as const;

export const LINE_RESTART = {continuous: 1, newPage: 2, newSection: 3} as const;

export const APPLY_TYPE = {current: 0, toEnd: 1, all: 2} as const;

export const MAX_START_PAGE = 2147483646;

export const PAGE_NUM_POSITIONS: {
  id: string;
  label: MessageDescriptor;
  where: number;
  align: number;
}[] = [
  {id: 'top-left', label: message('Top left'), where: PAGE_NUM.top, align: PAGE_NUM.left},
  {id: 'top-center', label: message('Top center'), where: PAGE_NUM.top, align: PAGE_NUM.center},
  {id: 'top-right', label: message('Top right'), where: PAGE_NUM.top, align: PAGE_NUM.right},
  {id: 'bottom-left', label: message('Bottom left'), where: PAGE_NUM.bottom, align: PAGE_NUM.left},
  {id: 'bottom-center', label: message('Bottom center'), where: PAGE_NUM.bottom, align: PAGE_NUM.center},
  {id: 'bottom-right', label: message('Bottom right'), where: PAGE_NUM.bottom, align: PAGE_NUM.right},
];

interface PageSizePreset {
  id: string;
  label: MessageDescriptor;
  size: [number, number];
  dialogOnly?: boolean;
}

export const PAGE_SIZES: PageSizePreset[] = [
  {id: 'us-letter', label: message('US Letter'), size: [215.9, 279.4]},
  {id: 'us-legal', label: message('US Legal'), size: [215.9, 355.6]},
  {id: 'a4', label: message('A4'), size: [210, 297]},
  {id: 'a5', label: message('A5'), size: [148, 210]},
  {id: 'b5', label: message('B5'), size: [176, 250]},
  {id: 'envelope-10', label: message('Envelope #10'), size: [104.8, 241.3]},
  {id: 'envelope-dl', label: message('Envelope DL'), size: [110, 220]},
  {id: 'tabloid', label: message('Tabloid'), size: [279.4, 431.8]},
  {id: 'a3', label: message('A3'), size: [297, 420]},
  {id: 'tabloid-oversize', label: message('Tabloid Oversize'), size: [296.9, 457.2]},
  {id: 'roc-16k', label: message('ROC 16K'), size: [196.8, 273]},
  {id: 'envelope-choukei-3', label: message('Envelope Choukei 3'), size: [120, 235]},
  {id: 'super-b-a3', label: message('Super B/A3'), size: [305, 487]},
  {id: 'a0', label: message('A0'), size: [841, 1189], dialogOnly: true},
  {id: 'a1', label: message('A1'), size: [594, 841], dialogOnly: true},
  {id: 'a2', label: message('A2'), size: [420, 594], dialogOnly: true},
  {id: 'a6', label: message('A6'), size: [105, 148], dialogOnly: true},
];

export type MarginValues = [number, number, number, number];

export const MARGIN_PRESETS: {id: string; label: MessageDescriptor; value: MarginValues}[] = [
  {id: 'normal', label: message('Normal'), value: [20, 30, 20, 15]},
  {id: 'narrow', label: message('Narrow'), value: [12.7, 12.7, 12.7, 12.7]},
  {id: 'moderate', label: message('Moderate'), value: [25.4, 19.1, 25.4, 19.1]},
  {id: 'wide', label: message('Wide'), value: [25.4, 50.8, 25.4, 50.8]},
];
