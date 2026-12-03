# @drime-docs/editor

React editors for the ONLYOFFICE Document Server: `DocsEditor` for documents, `SheetsEditor` for spreadsheets,
`SlidesEditor` for presentations, and `OfficeViewer` for read-only previews. The engine runs unmodified in a
cross-origin iframe; this package draws everything around it: toolbar, menus, dialogs, side panels, comments.

Licensed under AGPL-3.0-only.

## Layout

| Folder | Contents |
| --- | --- |
| `src/engine` | The bridge client, the engine store, focus handling and the iframe. |
| `src/commands` | The command registry: menus, toolbar and context menus are data referencing command ids. |
| `src/shell` | Chrome the editors share: header, menubar, toolbar kit, side panels, color picker, fonts, file dialogs. |
| `src/documents` | The word processor: its menus, toolbar, dialogs and panels, one folder per domain. |
| `src/sheets` | The spreadsheet editor: formula bar, sheet tabs, menus, toolbar, dialogs and panels, one folder per domain. |
| `src/slides` | The presentation editor: slide panes, menus, toolbar, dialogs and panels, one folder per domain. |
| `src/media`, `src/charts`, `src/comments` | Images, shapes and text art; charts; comments and presence. Shared by the editors through small adapters. |
| `src/ui` | The editor's own UI kit: buttons, fields, dialogs, menus, popovers, tooltips, toasts, tabs, slider, avatar. |
| `src/i18n` | `message()`, `<Trans>`, `useTrans()` and an `I18nProvider` fed by the host. |
| `src/host` | `DocsHost`, the single interface through which the editor reaches the application around it. |
| `src/styles` | Default design tokens and the kit's motion. |

The package imports nothing from the application that hosts it, and the editors import nothing from each other;
`../tools/lint/boundary.mjs` enforces the first rule. Dialogs, side panels and galleries load on demand and are
preloaded once the document is ready and the page idle, so no editor's first load carries them.

## Plugging in a host

Implement `DocsHost`, wrap the editor in `DocsHostProvider` and give it the file to open. The smallest host has the
required members only:

```tsx
import {DocsEditor, DocsHostProvider, type DocsHost} from '@drime-docs/editor';
import '@drime-docs/editor/styles.css';

const json = (path: string, init?: RequestInit) => fetch(`/api/${path}`, init).then(response => response.json());
const send = (method: string, body: unknown) => ({method, headers: {'content-type': 'application/json'}, body: JSON.stringify(body)});

const host: DocsHost = {
  user: {id: 7, name: 'Ada Lovelace', avatarUrl: null},
  locale: 'en',
  isDarkMode: false,
  engine: {
    url: 'https://docs.example.com',
    signConfig: request => json(`files/${request.fileId}/editor-config`, send('POST', request)),
  },
  files: {
    get: id => json(`files/${id}`),
    details: id => json(`files/${id}/details`),
    rename: (id, name) => json(`files/${id}`, send('PATCH', {name})),
    saveCopy: (source, file) => json(`folders/${source.folderId}/files`, {method: 'POST', body: file}),
    create: (nextTo, name, documentType) => json(`folders/${nextTo.folderId}/files`, send('POST', {name, documentType})),
  },
  users: {
    find: ids => json(`users?ids=${ids.join(',')}`),
    mentionable: fileId => json(`files/${fileId}/collaborators`),
  },
  navigation: {
    openFolder: file => location.assign(`/folders/${file.folderId}`),
    openFile: (id, options) => (options?.newTab ? window.open(`/edit/${id}`, '_blank', 'noopener') : location.assign(`/edit/${id}`)),
  },
};

<DocsHostProvider host={host}>
  <DocsEditor fileId={42} />
</DocsHostProvider>;
```

`SheetsEditor` and `SlidesEditor` take the same props. Import only the editor a page shows: a bundler then leaves the others out.

`engine.url` is the origin of the Document Server that serves `engine-host/public` under `/drime-engine/`.
`engine.signConfig` returns the server's signed editor configuration for a file (`purpose: 'compare'` for a document
opened beside the current one, `mode: 'view'` for a read-only copy). For `purpose: 'compare'` it may add
`compareToken`, a JWT over `{fileType, url}` that the engine checks when it fetches that file for a comparison or an
import; without it the editor sends `token`. A rejection that carries `status` 401, 403, 404 or 410 (`DocsHttpError`) tells the
user they lost access to the file.

Optional members let the host take over more of the experience:

| Member | What it does |
| --- | --- |
| `brand` | Names the product and the host's storage where the interface mentions them (`{name: 'Acme Docs', storageName: 'Acme Drive'}` gives "Upload from Acme Drive"). |
| `translate(descriptor)` | Returns the translated template for an English key; the package fills `:name` placeholders. Without it, English is shown. |
| `toast` | Receives every notification instead of the built-in toaster. |
| `themeMode`, `setThemeMode` | Add the interface theme choice to the View menu. |
| `helpUrl` | Enables Help center. |
| `legal` | `{sourceUrl, modifications}` shown in About: the Corresponding Source link and the list of modifications, rows of `{year, what, where}`, shown as plain text. Each one left out or empty uses the package's own, which `@drime-docs/editor/legal` exports as `SOURCE_URL` and `MODIFICATIONS`. |
| `files.pick(request)` | Opens the host's file picker for `{kind: 'image' \| 'document', multiple, title, confirmLabel, excludeFileId, maxBytes}` and resolves with `{files, urls, token}`, image URLs the engine can fetch with that token. Without it the storage rows do nothing. |
| `files.finishExport(file, extension)` | Post-processes every file the editor exports, before it is downloaded or saved as a copy. |
| `files.blankStyles(documentType)` | The styles part (`word/styles.xml`) of the blank document `files.create` starts from. Reset styles goes back to it; without it the engine's default styles are used. |
| `versions` | Enables version history: `list`, `restore`, `remove`, `download`. |
| `videos` | Enables videos: `providers`, `detect`, `player` and `resolve` for the services the editor embeds, `pick()` and `renderPlayer` for videos in the host's storage. |
| `links.preview(url, fileId)` | Title, site name, favicon and picture for the link card. Without it the card shows the address. |
| `diagnostics.report(diagnostic)` | Receives boot, engine and save failures. |
| `preferences.get(key)`, `preferences.set(key, value)` | Per-account storage for settings that should follow the user across devices, such as the default paragraph styles. Without it they stay in the browser's `localStorage`. |
| `extensions` | `EditorExtension` objects (types in `src/host/editor-extension.ts`), one contribution per document type (`word`, `cell`, `slide`): commands, side panels, menu entries at the start or end of a menu, a runtime, a header action, a selection-toolbar action, context-menu entries, a `preload` hook, and `useBusy`, which holds back panels that open on their own. |
| `engine.adoptPalette(fileId, adopted)` | Spreadsheets: the workbook was switched to (or away from) the editor's color palette. The engine does not write a custom color scheme into the saved file, so the host writes the palette into the theme of the next save it receives. |
| `navigation.openHome()` | Turns the header logo into a way back to the host's home. |
| `ui.openShareDialog(file)` | The host's sharing dialog, behind the Share button. It may resolve with `{renamedTo}` when the file was renamed there. |
| `ui.openMoveDialog(file, mode)` | The host's folder picker, for File > Move (`'move'`) and Make a copy (`'copy'`). |
| `ui.openTemplateGallery(type)` | The host's template gallery, for File > New > From a template. |
| `ui.renderUserMenu()`, `ui.renderLoader(size)`, `ui.renderLogo()` | The host's account menu, loading indicator and header logo. |
| `ui.Tooltip`, `ui.avatarPaint` | The host's tooltip component and the color rule for avatars without a picture. |
| `ui.headerArtwork`, `ui.emptyCommentsArtwork`, `ui.favicons` | Pictures: header art and favicon per document type (`word`, `cell`, `slide`), the empty comments panel. |
| `ui.preload()` | Called once the document is ready and the page idle: load there what the host's own chrome opens later (a dialog, a menu), so it stays off the first load and still opens without waiting. |

Keep the host object stable (`useMemo`): a new object re-renders the editor.

## Styling

The kit is written with Tailwind utilities named after design tokens (`bg-paper`, `text-main`, `text-muted`,
`border-divider`, `bg-hover`, `bg-selected`, `bg-primary`, `bg-fg-base/6`…). Add the preset and the package
sources to the host's Tailwind configuration:

```js
module.exports = {
  presets: [require('@drime-docs/editor/tailwind-preset')],
  content: ['./node_modules/@drime-docs/editor/src/**/*.{ts,tsx}'],
};
```

Every token is a CSS variable (`--docs-paper`, `--docs-primary`, `--docs-fg-base`, `--docs-canvas`…) with defaults
for light and dark in `src/styles/tokens.css`. A host restyles the editor by setting those variables; dark mode
follows a `dark` class on the root element. Every editor takes a `className` for the page behind the bubbles.

Icons come from the `@drime-docs/icons` package (`icons/`). A host can alias that module to its own icon set as long
as it exports the same names.
