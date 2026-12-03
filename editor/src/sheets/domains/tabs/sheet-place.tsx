import {useEffect} from 'react';
import {CopyLineIcon} from '@drime-docs/icons';
import {message} from '../../../i18n';
import type {CommandContext, OfficeCommand} from '../../../commands/command';
import {type EngineHandle, useEngine, useEngineValue} from '../../../engine/engine-context';
import {shallowEqual} from '../../../engine/engine-store';
import {copyPendingLink, nameHash, type Place, readPlace, showPlace, usePlaceTarget} from '../../../shell/place-url';
import {parseSelection} from '../cells/selection';
import {type SheetList, type SheetTab, useSheetList} from './sheet-state';

const RANGE = /^[A-Za-z0-9$:]{1,40}$/;
const SHEET_IDS = 'cell:sheet-ids';
const NO_IDS: (number | null)[] = [];

type SheetIds = (number | null)[];

function gidOf(sheet: SheetTab, ids: SheetIds): string {
  return String(ids[sheet.index] ?? nameHash(sheet.name));
}

function sheetMatches(sheet: SheetTab, ids: SheetIds, gid: string): boolean {
  return String(ids[sheet.index] ?? '') === gid || String(nameHash(sheet.name)) === gid;
}

function storedIds(engine: EngineHandle): SheetIds {
  return (engine.store.get(SHEET_IDS)?.[0] as SheetIds | undefined) ?? NO_IDS;
}

async function goToPlace(engine: EngineHandle, place: Place) {
  if (!place.gid) return;
  const [list, ids] = await Promise.all([engine.client.host<SheetList>('cellSheets'), engine.client.host<SheetIds>('cellSheetIds')]);
  engine.store.set(SHEET_IDS, ids);
  const visible = list.sheets.filter(item => !item.hidden);
  const sheet = visible.find(item => String(ids[item.index] ?? '') === place.gid) ?? visible.find(item => String(nameHash(item.name)) === place.gid);
  if (!sheet) return;
  if (sheet.index !== list.active) await engine.client.host('cellShowSheet', sheet.index);
  if (place.range && RANGE.test(place.range) && parseSelection(place.range)) await engine.client.host('cellsSelect', place.range);
  engine.store.set('cell:sheets', await engine.client.host<SheetList>('cellSheets'));
}

function useSheetIds(): SheetIds {
  return useEngineValue(SHEET_IDS, args => (Array.isArray(args[0]) ? (args[0] as SheetIds) : NO_IDS), NO_IDS, shallowEqual);
}

export function SheetPlace() {
  const engine = useEngine();
  const list = useSheetList();
  const ids = useSheetIds();
  const settled = usePlaceTarget(place => goToPlace(engine, place));
  const active = list.sheets.find(item => item.index === list.active);
  const gid = active ? gidOf(active, ids) : null;

  useEffect(() => {
    if (!settled || !active || !gid) return;
    const place = readPlace();
    const keep = !!place.range && !!place.gid && sheetMatches(active, ids, place.gid);
    showPlace({gid}, keep ? {gid, range: place.range} : {gid});
  }, [settled, gid]);

  return null;
}

async function rangeLink(engine: EngineHandle): Promise<[Place, Place]> {
  const list = (engine.store.get('cell:sheets')?.[0] as SheetList | undefined) ?? {active: 0, sheets: [], locked: false};
  const sheet = list.sheets.find(item => item.index === list.active);
  if (!sheet) return [{}, {}];
  const ids = await engine.client.host<SheetIds>('cellTagSheets').catch(() => null);
  if (ids) engine.store.set(SHEET_IDS, ids);
  const gid = gidOf(sheet, ids ?? storedIds(engine));
  const range = String((await engine.client.host<string>('cellActiveRange')) ?? '').replace(/\$/g, '');
  return [{gid}, range ? {gid, range} : {gid}];
}

const copyRangeLink = (context: CommandContext) => copyPendingLink(rangeLink(context.engine));

export const PLACE_COMMANDS: OfficeCommand[] = [
  {
    id: 'tabs.copy-range-link',
    label: message('Copy link to this range'),
    icon: <CopyLineIcon size="sm" />,
    run: copyRangeLink,
  },
];
