import {useEffect} from 'react';
import {CopyLineIcon} from '@drime-docs/icons';
import {message} from '../../../i18n';
import type {OfficeCommand} from '../../../commands/command';
import {type EngineHandle, useEngine, useEngineValue} from '../../../engine/engine-context';
import {shallowEqual} from '../../../engine/engine-store';
import {copyPendingLink, type Place, showPlace, usePlaceTarget} from '../../../shell/place-url';
import {useSlideState} from '../slide-state';

interface DeckPosition {
  count: number;
  current: number;
}

type SlideIds = (string | null)[];

const SLIDE_IDS = 'slide:ids';
const NO_IDS: SlideIds = [];
const POSITION = /^id\.p(\d{1,5})$/;
const STORED = /^id\.([0-9a-f]{8})$/;

const slideAnchor = (index: number, ids: SlideIds) => (ids[index] ? `id.${ids[index]}` : `id.p${index + 1}`);

async function goToPlace(engine: EngineHandle, place: Place) {
  const slide = place.slide ?? '';
  const deck = await engine.client.host<DeckPosition>('slideState');
  let index = -1;
  const position = POSITION.exec(slide);
  const stored = STORED.exec(slide);
  if (position) index = Number(position[1]) - 1;
  else if (stored) {
    const ids = await engine.client.host<SlideIds>('slideIds');
    engine.store.set(SLIDE_IDS, ids);
    index = ids.indexOf(stored[1]);
  }
  if (index < 0 || index >= deck.count) return;
  if (index !== deck.current) await engine.client.host('slideGoTo', index);
  engine.store.set('slide:state', await engine.client.host('slideState'));
}

function useSlideIds(): SlideIds {
  return useEngineValue(SLIDE_IDS, args => (Array.isArray(args[0]) ? (args[0] as SlideIds) : NO_IDS), NO_IDS, shallowEqual);
}

export function SlidePlace() {
  const engine = useEngine();
  const current = useSlideState(state => (state.count > 0 ? state.current : -1));
  const ids = useSlideIds();
  const settled = usePlaceTarget(place => goToPlace(engine, place));

  useEffect(() => {
    if (settled) void engine.client.host<SlideIds>('slideIds').then(next => engine.store.set(SLIDE_IDS, next)).catch(() => {});
  }, [engine, settled]);

  useEffect(() => {
    if (settled && current >= 0) showPlace({}, {slide: slideAnchor(current, ids)});
  }, [settled, current, ids]);

  return null;
}

export const PLACE_COMMANDS: OfficeCommand[] = [
  {
    id: 'slides.copy-link',
    label: message('Copy link to slide'),
    icon: <CopyLineIcon size="sm" />,
    useCommandState: () => ({enabled: useSlideState(state => state.count > 0)}),
    run: ({engine}) =>
      copyPendingLink(
        Promise.all([engine.client.host<DeckPosition>('slideState'), engine.client.host<SlideIds>('slideTagIds')]).then(([deck, ids]): [Place, Place] => {
          engine.store.set(SLIDE_IDS, ids);
          return [{}, {slide: slideAnchor(deck.current, ids)}];
        }),
      ),
  },
];
