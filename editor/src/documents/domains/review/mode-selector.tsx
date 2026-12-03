import {useEffect, useRef} from 'react';
import {EditIcon, ReviewIcon, ShowIcon} from '@drime-docs/icons';
import {toast} from '../../../ui';
import {message} from '../../../i18n';
import {useEngine, useEngineValue} from '../../../engine/engine-context';
import {type ModeOption, ModePicker, notifyViewMode} from '../../../shell/mode-picker';
import {DocsReviewMode, ReviewState, useReviewHost, useReviewState} from './review-store';
import {ReviewRuntime} from './review-runtime';

const MODES: ModeOption<DocsReviewMode>[] = [
  {id: 'edit', label: message('Edit'), description: message('Change the document directly'), icon: <EditIcon size="sm" />},
  {id: 'review', label: message('Review'), description: message('Your edits become suggestions'), icon: <ReviewIcon size="sm" />},
  {id: 'view', label: message('View'), description: message('Read without changing anything'), icon: <ShowIcon size="sm" />},
];

export type ChromeMode = 'full' | 'view' | 'reader';

export function useChromeMode(): ChromeMode {
  return useEngineValue<ChromeMode>(
    'docs:review:state',
    args => {
      const state = args[0] as ReviewState;
      if (!state.ready || state.mode !== 'view') return 'full';
      return state.capabilities.isEdit ? 'view' : 'reader';
    },
    'full',
  );
}

const VIEW_TOAST = 'docs-view-mode';

function useViewModeNotice(state: ReviewState) {
  const engine = useEngine();
  const host = useReviewHost();
  const previous = useRef<DocsReviewMode | null>(null);
  const {ready, mode, disconnected} = state;
  const canEdit = state.capabilities.isEdit;
  const back: DocsReviewMode = state.protection.isReviewOnly ? 'review' : 'edit';

  useEffect(() => {
    if (!ready) return;
    const was = previous.current;
    previous.current = mode;
    if (was === mode) return;
    if (mode !== 'view') {
      if (was === 'view') toast.dismiss(VIEW_TOAST);
      return;
    }
    if (disconnected) return;
    notifyViewMode(
      VIEW_TOAST,
      canEdit
        ? () => {
            void host('reviewApplyMode', back);
            engine.focus();
          }
        : undefined,
    );
  }, [ready, mode, disconnected, canEdit, back, host, engine]);
}

export function ModeSelector() {
  const engine = useEngine();
  const state = useReviewState();
  const host = useReviewHost();
  useViewModeNotice(state);
  const options = MODES.filter(mode => {
    if (mode.id === 'view') return true;
    if (mode.id === 'edit') return state.capabilities.isEdit && !state.protection.isReviewOnly;
    return state.capabilities.canReview;
  });

  return (
    <>
      <ReviewRuntime />
      <ModePicker
        current={MODES.find(mode => mode.id === state.mode) ?? MODES[2]}
        options={options}
        fixed={state.ready && options.length < 2}
        disabled={!state.ready || options.length < 2 || state.disconnected}
        onSelect={mode => {
          engine.focus();
          void host('reviewApplyMode', mode);
        }}
      />
    </>
  );
}
