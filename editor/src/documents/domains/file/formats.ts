import {message, type MessageDescriptor} from '../../../i18n';

export type ExportFormatId =
  | 'DOCX'
  | 'PDF'
  | 'ODT'
  | 'DOTX'
  | 'DOCM'
  | 'PDFA'
  | 'OTT'
  | 'MD'
  | 'RTF'
  | 'TXT'
  | 'FB2'
  | 'EPUB'
  | 'HTML'
  | 'JPG'
  | 'PNG';

export interface ExportFormat {
  id: ExportFormatId;
  label: MessageDescriptor;
  extension: string;
  onlyFor?: string;
  group: 'documents' | 'templates' | 'text' | 'images';
}

export const EXPORT_FORMATS: ExportFormat[] = [
  {id: 'DOCX', label: message('Word document (.docx)'), extension: '.docx', group: 'documents'},
  {id: 'PDF', label: message('PDF (.pdf)'), extension: '.pdf', group: 'documents'},
  {id: 'ODT', label: message('OpenDocument text (.odt)'), extension: '.odt', group: 'documents'},
  {id: 'DOCM', label: message('Word document with macros (.docm)'), extension: '.docm', onlyFor: 'docm', group: 'documents'},
  {id: 'PDFA', label: message('PDF for long-term archiving (PDF/A)'), extension: '.pdf', group: 'documents'},
  {id: 'DOTX', label: message('Word template (.dotx)'), extension: '.dotx', group: 'templates'},
  {id: 'OTT', label: message('OpenDocument template (.ott)'), extension: '.ott', group: 'templates'},
  {id: 'RTF', label: message('Rich text (.rtf)'), extension: '.rtf', group: 'text'},
  {id: 'TXT', label: message('Plain text (.txt)'), extension: '.txt', group: 'text'},
  {id: 'MD', label: message('Markdown (.md)'), extension: '.md', group: 'text'},
  {id: 'HTML', label: message('Web page (.html)'), extension: '.html', group: 'text'},
  {id: 'EPUB', label: message('EPUB e-book (.epub)'), extension: '.epub', group: 'text'},
  {id: 'FB2', label: message('FictionBook (.fb2)'), extension: '.fb2', group: 'text'},
  {id: 'JPG', label: message('JPEG images (.jpg)'), extension: '.zip', group: 'images'},
  {id: 'PNG', label: message('PNG images (.png)'), extension: '.zip', group: 'images'},
];

export function exportFormat(id: string) {
  return EXPORT_FORMATS.find(format => format.id === id);
}
