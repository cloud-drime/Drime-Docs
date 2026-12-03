import {useEffect} from 'react';
import {message, type MessageDescriptor} from '../../../i18n';
import {toast} from '../../../ui';
import {type EngineHandle, useEngine} from '../../../engine/engine-context';
import {reopeningAfterDrop} from '../../../engine/engine-frame';
import type {EditorMode} from '../../../commands/command-context';
import {lazyModule} from '../../../shell/deferred';
import {openEngineDialog} from '../../../shell/engine-dialog';
import {fileSession} from '../../../shell/file/engine-io';
import {brandedLabel} from '../../../shell/file/brand';
import {attachFileLifecycle, type FileEvent} from '../../../shell/file/lifecycle';
import {downloadAs, printDocument} from './actions';
import {CRITICAL_ERROR_TITLE, ERROR_TABLE, ERROR_TITLE, UNKNOWN_ERROR} from './error-table';
import {applyPreferences, loadPreferences} from './preferences';
import type {AlertAction} from './dialogs/shared';

const alertDialog = lazyModule(() => import('./dialogs/shared').then(module => module.AlertDialog));
const encodingDialog = lazyModule(() => import('./dialogs/encoding-dialog').then(module => module.EncodingDialog));

export function preloadRuntimeDialogs() {
  [alertDialog, encodingDialog].forEach(dialog => dialog.preload());
}

const LICENSE_BLOCKING = new Set(['Error', 'Expired', 'ExpiredTrial', 'ExpiredLimited', 'NotBefore']);

const LICENSE_NOTICES: Record<string, MessageDescriptor> = {
  Error: message('The document service has a license problem. Documents can be read, not edited.'),
  Expired: message('The license of the document service has expired. Documents can be read, not edited.'),
  ExpiredTrial: message('The trial of the document service has ended. Documents can be read, not edited.'),
  ExpiredLimited: message('The license of the document service has expired. Documents can be read, not edited.'),
  NotBefore: message('The license of the document service is not active yet. Documents can be read, not edited.'),
  Connections: message('The document service has reached its limit of connections. This document is read-only for now.'),
  ConnectionsOS: message('The document service has reached its limit of connections. This document is read-only for now.'),
  ConnectionsLive: message('The document service has reached its limit of viewers. Live updates are off.'),
  ConnectionsLiveOS: message('The document service has reached its limit of viewers. Live updates are off.'),
  UsersCount: message('The document service has reached its limit of users. This document is read-only for now.'),
  UsersCountOS: message('The document service has reached its limit of users. This document is read-only for now.'),
  UsersViewCount: message('The document service has reached its limit of viewers. Live updates are off.'),
  UsersViewCountOS: message('The document service has reached its limit of viewers. Live updates are off.'),
  NotEnoughResources: message('The document service is short of resources. This document is read-only for now.'),
};

const BACK_TO_STORAGE: AlertAction = {value: 'leave', label: brandedLabel(message('Back to :storage'))};
const CLOSE: AlertAction = {value: 'close', label: message('Close'), primary: true};

function leave(engine: EngineHandle) {
  const {navigation} = engine.host;
  if (navigation.openHome) navigation.openHome();
  else window.history.back();
}

const DISCONNECTED_TOAST = 'docs-disconnected';
const DISCONNECT_GRACE_MS = 1500;

function setReadOnly(engine: EngineHandle) {
  engine.store.set('docs:mode', 'view' satisfies EditorMode);
}

let alerts = new Set<string>();

async function showAlert(engine: EngineHandle, key: string, title: MessageDescriptor, text: MessageDescriptor, actions: AlertAction[]) {
  if (alerts.has(key)) return undefined;
  alerts.add(key);
  try {
    return await openEngineDialog<{title: MessageDescriptor; text: MessageDescriptor; actions: AlertAction[]}, string>(engine, await alertDialog(), {title, text, actions});
  } finally {
    alerts.delete(key);
  }
}

async function presentError(engine: EngineHandle, error: FileEvent) {
  const name = String(error.name);
  const entry = ERROR_TABLE[name];
  if (entry?.surface === 'silent') return;
  const value = error.value === undefined ? name : String(error.value);
  if (entry?.readOnly) setReadOnly(engine);
  if (entry?.saveFailure) engine.store.set('docs:save-failed', true);
  if (entry?.disconnect) void engine.client.host('fileDisconnect').catch(() => {});

  const text = entry?.text ? {...entry.text, values: {value}} : {...UNKNOWN_ERROR, values: {value}};

  if (entry?.surface === 'toast') {
    toast.danger(text, {duration: entry.duration ?? 7000});
    return;
  }

  const critical = !!error.critical;
  if (name === 'Warning') {
    const canDownload = await fileSession(engine)
      .then(session => session.permissions.download !== false)
      .catch(() => false);
    const choice = await showAlert(engine, name, ERROR_TITLE, text, canDownload ? [BACK_TO_STORAGE, {value: 'download', label: message('Download a copy'), primary: true}] : [BACK_TO_STORAGE]);
    if (choice === 'download') void downloadAs(engine, 'DOCX');
    if (choice === 'leave') leave(engine);
    return;
  }
  if (critical) {
    const choice = await showAlert(engine, name, CRITICAL_ERROR_TITLE, text, [{...BACK_TO_STORAGE, primary: true}]);
    if (choice === 'leave') leave(engine);
    return;
  }
  await showAlert(engine, name, ERROR_TITLE, text, [CLOSE]);
  if (name === 'EditingError') setReadOnly(engine);
}

async function askEncoding(engine: EngineHandle, codePage: number) {
  const chosen = await openEngineDialog<{mode: 'open'; recommended: number}, number>(engine, await encodingDialog(), {mode: 'open', recommended: codePage});
  void engine.client.host('fileOpenWithEncoding', chosen ?? codePage);
}

const macroRunner = lazyModule(() => import('../extensions/run'));

async function askMacros(engine: EngineHandle, mode: string) {
  if (alerts.has('macros')) return;
  alerts.add('macros');
  try {
    await (await macroRunner()).offerAutostart(engine, mode);
  } finally {
    alerts.delete('macros');
  }
}

const PROTECTED_BY_OTHER: Record<string, MessageDescriptor> = {
  ReadOnly: message('Someone restricted this document. You can only read it now.'),
  TrackedChanges: message('Someone restricted this document. Your changes are now tracked.'),
  Comments: message('Someone restricted this document. You can only add comments now.'),
  Forms: message('Someone restricted this document. You can only fill in forms now.'),
  None: message('The restriction on this document was removed.'),
};

const PROTECTED: Record<string, MessageDescriptor> = {
  ReadOnly: message('This document is restricted. You can only read it.'),
  TrackedChanges: message('This document is restricted. Your changes are tracked.'),
  Comments: message('This document is restricted. You can only add comments.'),
  Forms: message('This document is restricted. You can only fill in forms.'),
};

function applyProtection(engine: EngineHandle, mode: string, hasPassword: boolean, fromOther: boolean, initial: boolean) {
  engine.store.set('docs:protection', {mode, hasPassword});
  void fileSession(engine)
    .then(session => {
      if (session.disconnected) return;
      const base: EditorMode = session.mode !== 'view' && session.permissions.edit !== false ? 'edit' : 'view';
      engine.store.set('docs:mode', mode === 'ReadOnly' || mode === 'Comments' || mode === 'Forms' ? 'view' : base);
    })
    .catch(() => {});
  if (fromOther) toast.info(PROTECTED_BY_OTHER[mode] ?? PROTECTED_BY_OTHER.None);
  else if (initial && PROTECTED[mode]) toast.info(PROTECTED[mode], {duration: 8000});
}

function attachFileRuntime(engine: EngineHandle) {
  let protectionSeen = false;

  const detach = attachFileLifecycle(engine, {
    ready: session => {
      toast.dismiss(DISCONNECTED_TOAST);
      void session
        .then(async found => {
          await engine.client.host('fileEnableForcesaveToggle', found.canForcesave);
          await applyPreferences(engine, loadPreferences());
        })
        .catch(error => console.error(error));
    },
    error: event => void presentError(engine, event),
    saveState: state => {
      if (state.disconnected) setReadOnly(engine);
    },
    print: () =>
      void fileSession(engine).then(session => {
        if (session.permissions.print !== false) void printDocument(engine);
      }),
    other: event => {
      switch (event.type) {
        case 'file:text-options':
          void askEncoding(engine, Number(event.codePage));
          break;
        case 'file:protection':
          applyProtection(engine, String(event.mode), !!event.hasPassword, !!event.fromOther, !protectionSeen);
          protectionSeen = true;
          break;
        case 'file:macros-request':
          void askMacros(engine, String(event.mode ?? 'warn'));
          break;
        case 'file:license': {
          const name = String(event.name);
          const notice = LICENSE_NOTICES[name];
          if (!notice) break;
          if (LICENSE_BLOCKING.has(name)) {
            setReadOnly(engine);
            void showAlert(engine, 'license', message('Document service license'), notice, [{...BACK_TO_STORAGE, primary: true}]).then(choice => {
              if (choice === 'leave') leave(engine);
            });
          } else {
            if (!/Live|UsersView/.test(name)) setReadOnly(engine);
            toast.info(notice, {duration: 15000});
          }
          break;
        }
      }
    },
  });

  const offDisconnect = engine.store.subscribe('asc_onCoAuthoringDisconnect', () => {
    window.setTimeout(() => {
      if (reopeningAfterDrop(engine.store)) return;
      setReadOnly(engine);
      toast.info(message('The connection to the document was lost. The document is open in read-only mode.'), {duration: 0, id: DISCONNECTED_TOAST});
    }, DISCONNECT_GRACE_MS);
  });

  return () => {
    detach();
    offDisconnect();
    alerts = new Set();
  };
}

export function FileRuntime() {
  const engine = useEngine();
  useEffect(() => attachFileRuntime(engine), [engine]);
  return null;
}
