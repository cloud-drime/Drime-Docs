import {message, type MessageDescriptor} from '../../../i18n';

export type SheetFormatId = 'XLSX' | 'XLS' | 'ODS' | 'CSV' | 'PDF' | 'XLTX' | 'OTS' | 'XLSB' | 'XLSM' | 'PDFA' | 'JPG' | 'PNG';

export interface SheetFormat {
  id: SheetFormatId;
  label: MessageDescriptor;
  extension: string;
  group: 'main' | 'more' | 'images';
  onlyFor?: string;
}

export const SHEET_FORMATS: SheetFormat[] = [
  {id: 'XLSX', label: message('Excel workbook (.xlsx)'), extension: '.xlsx', group: 'main'},
  {id: 'ODS', label: message('OpenDocument spreadsheet (.ods)'), extension: '.ods', group: 'main'},
  {id: 'PDF', label: message('PDF (.pdf)'), extension: '.pdf', group: 'main'},
  {id: 'CSV', label: message('Comma-separated values (.csv, current sheet)'), extension: '.csv', group: 'main'},
  {id: 'XLS', label: message('Excel 97-2003 workbook (.xls)'), extension: '.xls', group: 'more'},
  {id: 'XLSB', label: message('Excel binary workbook (.xlsb)'), extension: '.xlsb', group: 'more'},
  {id: 'XLSM', label: message('Excel workbook with macros (.xlsm)'), extension: '.xlsm', group: 'more', onlyFor: 'xlsm'},
  {id: 'XLTX', label: message('Excel template (.xltx)'), extension: '.xltx', group: 'more'},
  {id: 'OTS', label: message('OpenDocument template (.ots)'), extension: '.ots', group: 'more'},
  {id: 'PDFA', label: message('PDF for long-term archiving (PDF/A)'), extension: '.pdf', group: 'more'},
  {id: 'JPG', label: message('JPEG images (.jpg)'), extension: '.zip', group: 'images'},
  {id: 'PNG', label: message('PNG images (.png)'), extension: '.zip', group: 'images'},
];

export function sheetFormat(id: string) {
  return SHEET_FORMATS.find(format => format.id === id);
}
