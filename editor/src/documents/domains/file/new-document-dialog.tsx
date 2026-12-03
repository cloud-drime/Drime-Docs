import {message} from '../../../i18n';
import {NewFileDialog} from '../../../shell/file/new-file-dialog';

const TITLE = message('New document');
const DEFAULT_NAME = message('Untitled document');

export function NewDocumentDialog() {
  return <NewFileDialog title={TITLE} defaultName={DEFAULT_NAME} />;
}
