import {message, type MessageDescriptor} from '../../../i18n';

type ErrorSurface = 'toast' | 'dialog' | 'silent';

interface ErrorEntry {
  text?: MessageDescriptor;
  surface?: ErrorSurface;
  readOnly?: boolean;
  saveFailure?: boolean;
  disconnect?: boolean;
  duration?: number;
}

export const ERROR_TABLE: Record<string, ErrorEntry> = {
  LoadingScriptError: {text: message('A part of the editor could not be loaded. Check your connection, then reload the page.'), surface: 'toast', duration: 10000},
  CanNotPasteImage: {text: message('This image cannot be pasted. Save it to your device and insert it from there.'), surface: 'toast', duration: 7000},
  DocumentAndChangeMismatch: {surface: 'silent'},
  UpdateVersion: {surface: 'silent'},
  SessionIdle: {text: message('You were inactive for a while. Your connection to the document was paused.'), surface: 'toast', duration: 15000},
  SessionToken: {surface: 'silent'},
  UserDrop: {text: message('Your access to this document has changed. It is now open in read-only mode.'), surface: 'toast', duration: 15000, readOnly: true},
  Unknown: {text: message('Something went wrong in the editor. Reload the page if it keeps happening.')},
  ConvertationTimeout: {text: message('The conversion took too long and was stopped. Try again.')},
  ConvertationOpenError: {text: message('This file could not be opened. It may be damaged.')},
  ConvertationSaveError: {text: message('The file could not be saved. Check your connection and try again.'), saveFailure: true},
  DownloadError: {text: message('The download failed. Try again.')},
  UplImageSize: {text: message('This image is too large.')},
  UplImageExt: {text: message('This image format is not supported.')},
  UplImageFileCount: {text: message('No image was selected.')},
  UplDocumentSize: {text: message('This document is too large.')},
  UplDocumentExt: {text: message('This document format is not supported.')},
  UplDocumentFileCount: {text: message('No document was selected.')},
  SplitCellMaxRows: {text: message('This cell cannot be split into more than :value rows.')},
  SplitCellMaxCols: {text: message('This cell cannot be split into more than :value columns.')},
  SplitCellRowsDivider: {text: message('The number of rows must be a divisor of :value.')},
  VKeyEncrypt: {text: message('The editor key is not valid. Reload the page.')},
  KeyExpire: {text: message('The editor key has expired. Reload the page.')},
  UserCountExceed: {text: message('Too many people are using the editor right now. Try again in a moment.')},
  CoAuthoringDisconnect: {surface: 'silent'},
  ConvertationPassword: {text: message('This file is password-protected and could not be opened.')},
  StockChartError: {text: message('A stock chart needs the data in this order: opening price, maximum price, minimum price, closing price.')},
  DataRangeError: {text: message('The selected data range is not valid.')},
  Database: {text: message('The document service cannot reach its database. Try again later.')},
  MailMergeLoadFile: {text: message('The merge file could not be loaded.')},
  MailMergeSaveFile: {text: message('The merge failed.')},
  Warning: {text: message('The connection to the server was lost. You can no longer edit this document. Download a copy to keep your work.'), readOnly: true, saveFailure: true},
  SessionAbsolute: {surface: 'silent'},
  AccessDeny: {text: message('You do not have access to this action.')},
  UplImageUrl: {text: message('The image at this address could not be loaded.')},
  ForceSaveButton: {text: message('The document could not be saved right now. Your changes are kept and will be saved automatically.'), saveFailure: true},
  ForceSaveTimeout: {text: message('The document could not be saved right now. Your changes are kept and will be saved automatically.'), saveFailure: true},
  DataEncrypted: {text: message('Encrypted changes were received and cannot be read.'), disconnect: true},
  EditingError: {text: message('An error occurred while editing. Download a copy to keep your work, then reload the page.'), readOnly: true, saveFailure: true},
  MailToClientMissing: {text: message('No email application is available on this device.')},
  ConvertationOpenLimitError: {text: message('This file is too large for the editor.'), disconnect: true},
  DirectUrl: {text: message('This document could not be reached at its address.')},
  CannotCompareInCoEditing: {text: message('Documents cannot be compared while several people are editing.')},
  ComboSeriesError: {text: message('This combination of chart types is not possible.')},
  Password: {text: message('The password could not be set.')},
  Submit: {text: message('The form could not be submitted.')},
  LoadingFontError: {text: message('A font could not be loaded. Check your connection and reload the page.')},
  ComplexFieldEmptyTOC: {surface: 'silent'},
  ComplexFieldNoTOC: {text: message('There is no table of contents to update.')},
  TextFormWrongFormat: {text: message('The value does not match the format of this field.')},
  PasswordIsNotCorrect: {text: message('That password is not correct.')},
  CannotSaveWatermark: {text: message('This watermark could not be saved. It can only be used in this document.')},
  EditProtectedRange: {text: message('This part of the document is protected. You cannot change it.')},
  ConvertationOpenFormat: {text: message('The content of this file does not match its extension.')},
  CopyDisabled: {text: message('Copying is not allowed in this document.'), surface: 'toast'},
  FileNotAssembled: {text: message('The document is still being assembled. Try again in a moment.')},
  ForcedViewMode: {text: message('This document is open in read-only mode.'), surface: 'toast', readOnly: true},
  MaxChangesSize: {text: message('This change was undone: the document holds too many unsaved changes. Close it and open it again to keep editing.'), surface: 'toast', duration: 15000},
};

export const UNKNOWN_ERROR = message('The editor reported an error (:value). Reload the page if it keeps happening.');
export const CRITICAL_ERROR_TITLE = message('The document cannot continue');
export const ERROR_TITLE = message('Something went wrong');
