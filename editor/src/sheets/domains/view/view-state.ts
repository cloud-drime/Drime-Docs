import {useEffect, useState} from 'react';
import {useEngineValue} from '../../../engine/engine-context';
import {shallowEqual} from '../../../engine/engine-store';

export interface ViewState {
  gridlines: boolean;
  headings: boolean;
  formulas: boolean;
  zeros: boolean;
  frozen: {row: number; col: number} | null;
  selection: {c1: number; c2: number; r1: number; r2: number} | null;
}

const INITIAL: ViewState = {
  gridlines: true,
  headings: true,
  formulas: false,
  zeros: true,
  frozen: {row: 0, col: 0},
  selection: null,
};

export const FORMULA_BAR_HIDDEN = 'sheets:formula-bar-hidden';

export function useViewState<T>(select: (state: ViewState) => T): T {
  return useEngineValue('cell:view', args => select((args[0] as ViewState) ?? INITIAL), select(INITIAL), shallowEqual);
}

export function useFullscreen() {
  const [on, setOn] = useState(() => !!document.fullscreenElement);
  useEffect(() => {
    const update = () => setOn(!!document.fullscreenElement);
    document.addEventListener('fullscreenchange', update);
    return () => document.removeEventListener('fullscreenchange', update);
  }, []);
  return on;
}
