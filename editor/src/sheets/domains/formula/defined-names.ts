import {useEffect, useState} from 'react';
import {useEngine} from '../../../engine/engine-context';

export interface DefinedName {
  name: string;
  scope: number | null;
  ref: string;
  type: number;
  locked: boolean;
}

export function useDefinedNames(kind: 'all' | 'sheet' = 'all'): DefinedName[] {
  const engine = useEngine();
  const [names, setNames] = useState<DefinedName[]>([]);
  useEffect(() => {
    const load = () =>
      void engine.client
        .host<DefinedName[]>('cellDefinedNames', kind)
        .then(list => setNames(list ?? []))
        .catch(() => {});
    load();
    return engine.store.subscribe('cell:formula-names', load);
  }, [engine, kind]);
  return names;
}
