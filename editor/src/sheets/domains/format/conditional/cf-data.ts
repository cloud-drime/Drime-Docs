import {useEffect, useState} from 'react';
import {useEngine, type EngineHandle} from '../../../../engine/engine-context';
import type {ValuePoint} from './model';

export interface CfIcons {
  images: string[];
  sets: number[][];
  presets: ValuePoint[][];
}

interface CfHighlight {
  fontColor: string | null;
  fillColor: string | null;
  borderColor: string | null;
}

interface CfPalette {
  highlight: CfHighlight[];
  bars: {color: string; border: string | null; gradient: boolean}[];
  scales: string[][];
  scale: {low: string; mid: string; high: string};
  bar: string;
  negative: string;
}

const icons = new WeakMap<EngineHandle, Promise<CfIcons | null>>();
const palettes = new WeakMap<EngineHandle, Promise<CfPalette | null>>();

function once<T>(cache: WeakMap<EngineHandle, Promise<T>>, engine: EngineHandle, load: () => Promise<T>) {
  let job = cache.get(engine);
  if (!job) {
    job = load();
    cache.set(engine, job);
  }
  return job;
}

function useLoaded<T>(cache: WeakMap<EngineHandle, Promise<T | null>>, load: (engine: EngineHandle) => Promise<T | null>) {
  const engine = useEngine();
  const [value, setValue] = useState<T | null>(null);
  useEffect(() => {
    let live = true;
    once(cache, engine, () => load(engine)).then(
      result => live && setValue(result),
      () => undefined,
    );
    return () => {
      live = false;
    };
  }, [engine, cache, load]);
  return value;
}

function loadIcons(engine: EngineHandle) {
  return engine.client.host<CfIcons>('cellCfIcons').then(result => result ?? null);
}

async function loadPalette(engine: EngineHandle): Promise<CfPalette | null> {
  const [highlight, presets] = await Promise.all([
    engine.client.host<CfHighlight[]>('cellCfFormatPresets'),
    engine.client.host<{bars: CfPalette['bars']; scales: string[][]}>('cellCfBarPresets'),
  ]);
  if (!presets) return null;
  const first = presets.scales[0] ?? ['#D96E92', '#FFDE59', '#50C48A'];
  return {
    highlight: highlight ?? [],
    bars: presets.bars,
    scales: presets.scales,
    scale: {low: first[0], mid: first[1], high: first[2]},
    bar: presets.bars[1]?.color ?? '#05AB58',
    negative: '#C83063',
  };
}

export function useCfIcons() {
  return useLoaded(icons, loadIcons);
}

export function useCfPalette() {
  return useLoaded(palettes, loadPalette);
}
