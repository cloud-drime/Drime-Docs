import {useEffect, useRef} from 'react';
import {toast} from '../../../ui';
import {message, MessageDescriptor} from '../../../i18n';
import type {DocsHttpError} from '../../../host';
import {useEngine, useEngineEvent} from '../../../engine/engine-context';
import {reviewDialogs} from './review-commands';
import {ReviewOverlays} from './review-overlays';
import {DISPLAY_MODE, usePeopleRefresh, useReviewHost, useReviewState} from './review-store';

const RIGHTS_POLL_MS = 30_000;

function useModeSync() {
  const engine = useEngine();
  const state = useReviewState();
  const preview = state.displayMode === DISPLAY_MODE.final || state.displayMode === DISPLAY_MODE.original;
  const {isReadOnly, isCommentsOnly, isFormsOnly} = state.protection;
  const effective = preview || isReadOnly || isCommentsOnly || isFormsOnly ? 'view' : state.mode;

  useEffect(() => {
    if (!state.ready) return;
    const assert = () => {
      if (engine.store.get('docs:mode')?.[0] !== effective) engine.store.set('docs:mode', effective);
    };
    assert();
    return engine.store.subscribe('docs:mode', assert);
  }, [engine, state.ready, effective]);
}

const NOTICES: Record<string, MessageDescriptor> = {
  'track-on-everyone': message('Someone turned on track changes for everyone.'),
  'track-off-everyone': message('Someone turned off track changes for everyone.'),
};

function useReviewEvents() {
  const engine = useEngine();
  const host = useReviewHost();

  useEngineEvent('docs:review:notice', (notice: {kind: string}) => {
    const text = NOTICES[notice.kind];
    if (text) toast(text);
  });

  useEngineEvent('docs:review:accept-before-compare', () => {
    void reviewDialogs()
      .then(dialogs => dialogs.askAcceptBeforeCompare(engine))
      .then(accepted => host('reviewCompareAnswer', accepted));
  });
}

function useRightsWatch() {
  const engine = useEngine();
  const host = useReviewHost();
  const state = useReviewState();
  const {ready, rightsLost, disconnected} = state;
  const isEdit = state.capabilities.isEdit;
  const offered = useRef(false);

  useEffect(() => {
    if (!ready || rightsLost || disconnected) return;

    const lose = () => {
      void host('reviewRightsLost');
      toast.danger(message('You can no longer edit this document.'));
    };

    const check = async () => {
      if (document.visibilityState !== 'visible') return;
      try {
        const {canEdit} = await engine.host.files.get(engine.fileId);
        if (isEdit && canEdit === false) lose();
        else if (!isEdit && canEdit === true && !offered.current) {
          offered.current = true;
          toast(message('You can now edit this document.'), {
            duration: 15000,
            action: {label: message('Reload'), action: () => window.location.reload()},
          });
        }
      } catch (error) {
        const status = (error as DocsHttpError | undefined)?.status;
        if (isEdit && (status === 403 || status === 404)) lose();
      }
    };

    const timer = window.setInterval(check, RIGHTS_POLL_MS);
    window.addEventListener('focus', check);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener('focus', check);
    };
  }, [engine, ready, rightsLost, disconnected, isEdit, host]);
}

export function ReviewRuntime() {
  useModeSync();
  useReviewEvents();
  useRightsWatch();
  usePeopleRefresh();
  return <ReviewOverlays />;
}
