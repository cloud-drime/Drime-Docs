import {createRoot} from 'react-dom/client';
import {DocsEditor, DocsHostProvider, SheetsEditor, SlidesEditor, type DocsHost, type EngineConfigRequest} from '@drime-docs/editor';
import '@drime-docs/editor/styles.css';

declare const ENGINE_URL: string;
declare const HARNESS_URL: string;
const SPREADSHEETS = /^(xlsx|xlsm|xls|ods)$/;
const PRESENTATIONS = /^(pptx|ppt|odp|ppsx|potx)$/;

const params = new URLSearchParams(location.search);
const name = params.get('doc') || 'new.docx';
const extension = name.split('.').pop()?.toLowerCase() ?? 'docx';
const file = {id: 1, name, extension, canEdit: true};
const dark = params.has('dark') ? params.get('dark') === '1' : matchMedia('(prefers-color-scheme: dark)').matches;
document.documentElement.classList.toggle('dark', dark);

async function signConfig(request: EngineConfigRequest) {
  const other = typeof request.fileId === 'string' ? request.fileId : null;
  const query = other ? `?mode=${request.mode}` : '';
  return (await fetch(`${HARNESS_URL}/config/${encodeURIComponent(other ?? name)}${query}`)).json();
}

const host: DocsHost = {
  brand: {name: 'Drime Docs', storageName: 'Storage'},
  user: {id: 1, name: 'Demo User', email: 'demo@example.com', avatarUrl: null},
  locale: 'en',
  isDarkMode: dark,
  engine: {url: ENGINE_URL, signConfig},
  files: {
    get: async () => file,
    details: async () => ({...file, location: null}),
    rename: async (_, next) => ({...file, name: next}),
    saveCopy: async () => file,
    create: async () => file,
  },
  users: {find: async () => [], mentionable: async () => []},
  navigation: {openFolder() {}, openFile() {}, openHome() {}},
};

const Editor = SPREADSHEETS.test(extension) ? SheetsEditor : PRESENTATIONS.test(extension) ? SlidesEditor : DocsEditor;

createRoot(document.getElementById('root')!).render(
  <DocsHostProvider host={host}>
    <Editor fileId={file.id} />
  </DocsHostProvider>,
);
