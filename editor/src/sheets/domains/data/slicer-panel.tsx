import {ReactNode, useCallback, useEffect, useState} from 'react';
import clsx from 'clsx';
import {LockIcon, UnlockIcon} from '@drime-docs/icons';
import {message, Trans, useTrans} from '../../../i18n';
import {Checkbox, Radio, RadioGroup, TextField, Tooltip} from '../../../ui';
import {useEngine} from '../../../engine/engine-context';
import {useEditorMode} from '../../../commands/command-context';
import {PanelHeader} from '../../../shell/panels/panel-header';
import {NumberField} from '../../../shell/number-field';
import {MM_PER_CM, mmToCm} from '../../../media/wire';

interface SlicerProps {
  name: string | null;
  caption: string;
  showCaption: boolean | null;
  sourceName: string;
  nameInFormulas: string;
  descending: boolean;
  hideNoData: boolean | null;
  indicateNoData: boolean | null;
  showNoDataLast: boolean | null;
  columns: number;
  buttonWidth: number;
  buttonHeight: number;
  style: string;
  lockedPosition: boolean;
  width: number;
  height: number;
  lockAspect: boolean;
  x: number | null;
  y: number | null;
  anchor: number;
  locked: boolean;
}

type SlicerChanges = Partial<Omit<SlicerProps, 'sourceName' | 'nameInFormulas' | 'locked'>>;

const MAX_CM = 5963.9;
const ANCHOR = {absolute: 0, oneCell: 1, twoCell: 2};

function Group({title, children}: {title: ReactNode; children: ReactNode}) {
  return (
    <section className="flex flex-col gap-10 border-t border-divider px-18 py-14 first:border-t-0">
      <h3 className="text-[13px] font-semibold text-main">{title}</h3>
      {children}
    </section>
  );
}

function DraftField({label, ariaLabel, value, disabled, required, onCommit}: {label?: ReactNode; ariaLabel?: string; value: string; disabled?: boolean; required?: boolean; onCommit: (value: string) => void}) {
  const [draft, setDraft] = useState(value);
  useEffect(() => setDraft(value), [value]);
  const commit = () => {
    if (draft === value) return;
    if (required && !draft.trim()) return setDraft(value);
    onCommit(draft);
  };
  return (
    <TextField
      size="sm"
      label={label}
      aria-label={ariaLabel}
      value={draft}
      disabled={disabled}
      onChange={event => setDraft(event.target.value)}
      onBlur={commit}
      onKeyDown={event => {
        event.stopPropagation();
        if (event.key === 'Enter') event.currentTarget.blur();
        if (event.key === 'Escape') setDraft(value);
      }}
    />
  );
}

function ReadOnly({label, value}: {label: ReactNode; value: string}) {
  return (
    <div className="flex min-w-0 flex-col gap-2 text-sm">
      <span className="text-xs text-muted">{label}</span>
      <span className="truncate text-main">{value || '—'}</span>
    </div>
  );
}

export function SlicerPanel() {
  const engine = useEngine();
  const {trans} = useTrans();
  const editable = useEditorMode() !== 'view';
  const [props, setProps] = useState<SlicerProps | null>(null);
  const [styles, setStyles] = useState<{name: string; image: string}[]>([]);

  const reload = useCallback(() => {
    void engine.client.host<SlicerProps | null>('cellSlicerProps').then(setProps);
  }, [engine]);

  useEffect(() => {
    engine.store.set('cell:slicer:panel', true);
    reload();
    const offSelection = engine.store.subscribe('asc_onSelectionChanged', reload);
    const offDrawing = engine.store.subscribe('cell:drawing', reload);
    return () => {
      offSelection();
      offDrawing();
      engine.store.set('cell:slicer:panel', false);
    };
  }, [engine, reload]);

  const present = !!props;
  useEffect(() => {
    if (!present || styles.length) return;
    void engine.client.host<{name: string; image: string}[]>('cellSlicerStyles').then(list => setStyles(list ?? []));
  }, [engine, present, styles.length]);

  const apply = (changes: SlicerChanges) => {
    void engine.client.host<SlicerProps | null>('cellSetSlicerProps', changes).then(next => next && setProps(next));
  };

  if (!props) {
    return (
      <>
        <PanelHeader title={<Trans message="Slicer" />} />
        <p className="px-18 py-20 text-sm text-muted">
          <Trans message="Select a slicer to see its settings." />
        </p>
      </>
    );
  }

  const disabled = !editable || props.locked;
  const sizeDisabled = disabled || props.lockedPosition;
  const ratio = props.width / (props.height || 1);
  const hide = !!props.hideNoData;

  return (
    <>
      <PanelHeader title={<Trans message="Slicer" />} meta={props.caption || props.name || undefined} />
      <fieldset disabled={disabled} className="flex flex-col">
        <Group title={<Trans message="Header" />}>
          <DraftField ariaLabel={trans(message('Header'))} value={props.caption} disabled={disabled} onCommit={caption => apply({caption})} />
          <Checkbox size="sm" checked={!!props.showCaption} onChange={event => apply({showCaption: event.target.checked})}>
            <Trans message="Display header" />
          </Checkbox>
        </Group>
        <Group title={<Trans message="Buttons" />}>
          <div className="grid grid-cols-3 gap-8">
            <NumberField size="sm" label={<Trans message="Columns" />} value={props.columns} min={1} max={20000} disabled={disabled} onChange={columns => apply({columns})} />
            <NumberField size="sm" label={<Trans message="Width" />} value={mmToCm(props.buttonWidth)} suffix="cm" min={0} max={MAX_CM} step={0.1} decimals={2} disabled={disabled} onChange={value => apply({buttonWidth: value * MM_PER_CM})} />
            <NumberField size="sm" label={<Trans message="Height" />} value={mmToCm(props.buttonHeight)} suffix="cm" min={0} max={MAX_CM} step={0.1} decimals={2} disabled={disabled} onChange={value => apply({buttonHeight: value * MM_PER_CM})} />
          </div>
        </Group>
        {styles.length > 0 && (
          <Group title={<Trans message="Style" />}>
            <div className="grid grid-cols-7 gap-6">
              {styles.map((style, index) => (
                <Tooltip key={style.name} label={trans(message('Style :n', {values: {n: String(index + 1)}}))}>
                  <button
                    type="button"
                    disabled={disabled}
                    aria-label={trans(message('Style :n', {values: {n: String(index + 1)}}))}
                    aria-pressed={style.name === props.style}
                    className={clsx('docs-press overflow-hidden rounded-lg border p-2 outline-none', style.name === props.style ? 'border-primary ring-2 ring-primary/30' : 'border-divider hover:border-muted')}
                    onClick={() => apply({style: style.name})}
                  >
                    <img src={style.image} alt="" className="block aspect-[3/4] w-full" draggable={false} />
                  </button>
                </Tooltip>
              ))}
            </div>
          </Group>
        )}
        <Group title={<Trans message="Sorting and filtering" />}>
          <RadioGroup orientation="vertical" size="sm" disabled={disabled}>
            <Radio name="slicer-sort" checked={!props.descending} onChange={() => apply({descending: false})}>
              <Trans message="Ascending (A to Z)" />
            </Radio>
            <Radio name="slicer-sort" checked={props.descending} onChange={() => apply({descending: true})}>
              <Trans message="Descending (Z to A)" />
            </Radio>
          </RadioGroup>
          <div className="flex flex-col gap-6">
            <Checkbox size="sm" checked={hide} onChange={event => apply({hideNoData: event.target.checked})}>
              <Trans message="Hide items with no data" />
            </Checkbox>
            <Checkbox size="sm" className="ml-24" checked={!!props.indicateNoData} disabled={disabled || hide} onChange={event => apply({indicateNoData: event.target.checked})}>
              <Trans message="Visually indicate items with no data" />
            </Checkbox>
            <Checkbox size="sm" className="ml-48" checked={!!props.showNoDataLast} disabled={disabled || hide || !props.indicateNoData} onChange={event => apply({showNoDataLast: event.target.checked})}>
              <Trans message="Show items with no data last" />
            </Checkbox>
          </div>
        </Group>
        <Group title={<Trans message="Size" />}>
          <div className="flex items-end gap-6">
            <NumberField
              size="sm"
              label={<Trans message="Width" />}
              value={mmToCm(props.width)}
              suffix="cm"
              min={0}
              max={MAX_CM}
              step={0.1}
              decimals={2}
              disabled={sizeDisabled}
              className="w-[104px]"
              onChange={value => apply({width: value * MM_PER_CM, height: props.lockAspect ? (value * MM_PER_CM) / ratio : props.height})}
            />
            <NumberField
              size="sm"
              label={<Trans message="Height" />}
              value={mmToCm(props.height)}
              suffix="cm"
              min={0}
              max={MAX_CM}
              step={0.1}
              decimals={2}
              disabled={sizeDisabled}
              className="w-[104px]"
              onChange={value => apply({height: value * MM_PER_CM, width: props.lockAspect ? value * MM_PER_CM * ratio : props.width})}
            />
            <Tooltip label={<Trans message="Constant proportions" />} placement="bottom">
              <button
                type="button"
                disabled={sizeDisabled}
                aria-label={trans(message('Constant proportions'))}
                aria-pressed={props.lockAspect}
                className={clsx('docs-press flex h-34 w-34 items-center justify-center rounded-lg outline-none disabled:opacity-50', props.lockAspect ? 'bg-selected' : 'hover:bg-hover')}
                onClick={() => apply({lockAspect: !props.lockAspect})}
              >
                {props.lockAspect ? <LockIcon size="sm" /> : <UnlockIcon size="sm" />}
              </button>
            </Tooltip>
          </div>
        </Group>
        <Group title={<Trans message="Position" />}>
          <div className="flex items-end gap-6">
            <NumberField size="sm" label={<Trans message="Horizontal" />} value={mmToCm(props.x)} suffix="cm" min={0} max={MAX_CM} step={0.1} decimals={2} disabled={sizeDisabled} className="w-[104px]" onChange={value => apply({x: value * MM_PER_CM})} />
            <NumberField size="sm" label={<Trans message="Vertical" />} value={mmToCm(props.y)} suffix="cm" min={0} max={MAX_CM} step={0.1} decimals={2} disabled={sizeDisabled} className="w-[104px]" onChange={value => apply({y: value * MM_PER_CM})} />
          </div>
          <Checkbox size="sm" checked={props.lockedPosition} onChange={event => apply({lockedPosition: event.target.checked})}>
            <Trans message="Disable resizing or moving" />
          </Checkbox>
        </Group>
        <Group title={<Trans message="Cell snapping" />}>
          <RadioGroup orientation="vertical" size="sm" disabled={disabled}>
            <Radio name="slicer-anchor" checked={props.anchor === ANCHOR.twoCell} onChange={() => apply({anchor: ANCHOR.twoCell})}>
              <Trans message="Move and size with cells" />
            </Radio>
            <Radio name="slicer-anchor" checked={props.anchor === ANCHOR.oneCell} onChange={() => apply({anchor: ANCHOR.oneCell})}>
              <Trans message="Move but don't size with cells" />
            </Radio>
            <Radio name="slicer-anchor" checked={props.anchor === ANCHOR.absolute} onChange={() => apply({anchor: ANCHOR.absolute})}>
              <Trans message="Don't move or size with cells" />
            </Radio>
          </RadioGroup>
        </Group>
        <Group title={<Trans message="References" />}>
          <DraftField label={<Trans message="Name" />} value={props.name ?? ''} disabled={disabled || props.name === null} required onCommit={name => apply({name})} />
          <div className="grid grid-cols-2 gap-8">
            <ReadOnly label={<Trans message="Source name" />} value={props.sourceName} />
            <ReadOnly label={<Trans message="Name to use in formulas" />} value={props.nameInFormulas} />
          </div>
        </Group>
      </fieldset>
    </>
  );
}
