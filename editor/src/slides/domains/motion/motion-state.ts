import {useEffect} from 'react';
import {type EngineHandle, useEngine, useEngineValue} from '../../../engine/engine-context';

export interface MotionEffect {
  id: string;
  target: string | null;
  name: string;
  text: string;
  presetClass: number;
  preset: number;
  subtype: number | null;
  start: number;
  duration: number | null;
  delay: number | null;
  repeat: number | null;
  rewind: boolean;
  trigger: string | null;
  color: string | null;
  selected: boolean;
  index: number | null;
}

export interface MotionTransition {
  type: number | null;
  option: number | null;
  duration: number | null;
  onClick: boolean | null;
  after: boolean | null;
  delay: number | null;
}

export interface MotionState {
  slide: number;
  transition: MotionTransition | null;
  locked: {transition: boolean; timing: boolean};
  effects: MotionEffect[];
  objects: string[];
  hasSelection: boolean;
}

export interface MotionConstants {
  format: Record<string, number>;
  transitions: Record<string, number>;
  options: Record<string, number>;
}

const EMPTY: MotionState = {slide: 0, transition: null, locked: {transition: false, timing: false}, effects: [], objects: [], hasSelection: false};
const CONSTANTS = 'slide:motion-constants';

export function useMotionState(): MotionState {
  return useEngineValue('slide:motion', args => (args[0] as MotionState | undefined) ?? EMPTY, EMPTY);
}

export function useMotionPreviewing(): boolean {
  return useEngineValue('slide:motion-preview', args => !!args[0], false);
}

function loadConstants(engine: EngineHandle): Promise<MotionConstants> {
  const cached = engine.store.get(CONSTANTS)?.[0] as MotionConstants | undefined;
  if (cached) return Promise.resolve(cached);
  return engine.client.host<MotionConstants>('motionConstants').then(constants => {
    engine.store.set(CONSTANTS, constants);
    return constants;
  });
}

export function useMotionConstants(): MotionConstants | null {
  const engine = useEngine();
  const cached = useEngineValue('slide:motion-constants', args => (args[0] as MotionConstants | undefined) ?? null, null);
  useEffect(() => {
    if (!cached) void loadConstants(engine).catch(() => {});
  }, [engine, cached]);
  return cached;
}
