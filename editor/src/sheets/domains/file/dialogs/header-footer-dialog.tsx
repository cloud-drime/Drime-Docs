import {ReactNode, useEffect, useState} from 'react';
import {message, Trans} from '../../../../i18n';
import {Button, Checkbox, Dialog, DialogBody, DialogFooter, DialogHeader, Option, type PrimitiveValue, Select, toast, useDialogContext} from '../../../../ui';
import {useEngine} from '../../../../engine/engine-context';

interface HeaderFooterState {
  presets: string[];
  differentFirst: boolean;
  differentOddEven: boolean;
  scaleWithDoc: boolean;
  alignWithMargins: boolean;
}

type PageType = 'odd' | 'even' | 'first';

const KEEP = -1;

export function HeaderFooterDialog({sheet}: {sheet: number}) {
  const {close} = useDialogContext();
  const engine = useEngine();
  const [state, setState] = useState<HeaderFooterState | null>(null);
  const [choices, setChoices] = useState<Record<PageType, {header: number; footer: number}>>({
    odd: {header: KEEP, footer: KEEP},
    even: {header: KEEP, footer: KEEP},
    first: {header: KEEP, footer: KEEP},
  });

  useEffect(() => {
    void engine.client.host<HeaderFooterState>('cellHeaderFooterOpen', sheet).then(setState);
  }, [engine, sheet]);

  const cancel = () => {
    void engine.client.host('cellHeaderFooterClose');
    close();
  };

  const apply = async () => {
    if (!state) return;
    const types: PageType[] = ['odd', ...(state.differentOddEven ? (['even'] as PageType[]) : []), ...(state.differentFirst ? (['first'] as PageType[]) : [])];
    const result = await engine.client.host<string>(
      'cellHeaderFooterApply',
      {
        differentFirst: state.differentFirst,
        differentOddEven: state.differentOddEven,
        scaleWithDoc: state.scaleWithDoc,
        alignWithMargins: state.alignWithMargins,
        pages: types.map(type => ({type, ...choices[type]})),
      },
      sheet,
    );
    if (result !== 'No') {
      toast.danger(message('The header or footer text is too long.'));
      return;
    }
    close();
  };

  const presetSelect = (type: PageType, part: 'header' | 'footer', label: ReactNode) => (
    <Select
      label={label}
      selectedValue={choices[type][part]}
      onSelectionChange={(next: PrimitiveValue) => setChoices(current => ({...current, [type]: {...current[type], [part]: Number(next)}}))}
    >
      {[
        <Option key="keep" value={KEEP}>
          <Trans message="Keep the current one" />
        </Option>,
        ...(state?.presets ?? []).map((preset, index) => (
          <Option key={index} value={index}>
            {preset}
          </Option>
        )),
      ]}
    </Select>
  );

  const page = (type: PageType, title: ReactNode) => (
    <div className="flex flex-col gap-10">
      <h3 className="text-xs font-semibold uppercase text-muted">{title}</h3>
      <div className="grid grid-cols-2 gap-10">
        {presetSelect(type, 'header', <Trans message="Header" />)}
        {presetSelect(type, 'footer', <Trans message="Footer" />)}
      </div>
    </div>
  );

  const flag = (key: keyof Omit<HeaderFooterState, 'presets'>, label: ReactNode) => (
    <Checkbox checked={!!state?.[key]} disabled={!state} onChange={event => setState(current => (current ? {...current, [key]: event.target.checked} : current))}>
      {label}
    </Checkbox>
  );

  return (
    <Dialog size="w-[600px]">
      <DialogHeader>
        <Trans message="Header and footer" />
      </DialogHeader>
      <DialogBody className="flex min-h-[420px] flex-col gap-20">
        <div className="grid grid-cols-2 gap-x-16 gap-y-8">
          {flag('differentFirst', <Trans message="Different first page" />)}
          {flag('differentOddEven', <Trans message="Different odd and even pages" />)}
          {flag('scaleWithDoc', <Trans message="Scale with the sheet" />)}
          {flag('alignWithMargins', <Trans message="Align with page margins" />)}
        </div>
        {page('odd', state?.differentOddEven ? <Trans message="Odd pages" /> : <Trans message="All pages" />)}
        {state?.differentOddEven && page('even', <Trans message="Even pages" />)}
        {state?.differentFirst && page('first', <Trans message="First page" />)}
      </DialogBody>
      <DialogFooter>
        <Button variant="outline" onClick={cancel}>
          <Trans message="Cancel" />
        </Button>
        <Button variant="flat" color="primary" disabled={!state} onClick={() => void apply()}>
          <Trans message="Apply" />
        </Button>
      </DialogFooter>
    </Dialog>
  );
}
