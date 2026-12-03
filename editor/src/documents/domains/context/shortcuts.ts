export const SHORTCUT_MAP: Record<string, string> = {
  find: 'view.find',
  replace: 'view.replace',
  'comments-panel': 'review.comments-panel',
  'add-comment': 'review.add-comment',
  chat: 'review.chat-panel',
  help: 'file.help',
  'save-as': 'file.download',
  hyperlink: 'references.hyperlink',
  print: 'file.print',
  save: 'file.save',
  'zoom-in': 'view.zoom-in',
  'zoom-out': 'view.zoom-out',
  'zoom-100': 'view.zoom-reset',
  'word-count': 'view.word-count',
  'search-menus': 'help.search-menus',
};

export const SHORTCUT_FALLBACK: Record<string, string> = {
  save: 'save',
  'zoom-in': 'zoomIn',
  'zoom-out': 'zoomOut',
  'zoom-100': 'zoom100',
};

interface ShellKey {
  key: string;
  id: string;
  mod?: boolean;
  shift?: boolean;
  alt?: boolean;
}

export const SHELL_KEYS: ShellKey[] = [
  {key: 'f', mod: true, id: 'find'},
  {key: 'h', mod: true, id: 'replace'},
  {key: 'h', mod: true, shift: true, id: 'comments-panel'},
  {key: 'm', mod: true, alt: true, id: 'add-comment'},
  {key: 'k', mod: true, id: 'hyperlink'},
  {key: 'p', mod: true, id: 'print'},
  {key: 's', mod: true, id: 'save'},
  {key: 's', mod: true, shift: true, id: 'save-as'},
  {key: '=', mod: true, id: 'zoom-in'},
  {key: '+', mod: true, id: 'zoom-in'},
  {key: '-', mod: true, id: 'zoom-out'},
  {key: '0', mod: true, id: 'zoom-100'},
  {key: 'c', mod: true, shift: true, id: 'word-count'},
  {key: 'F1', id: 'help'},
  {key: '/', alt: true, id: 'search-menus'},
];
