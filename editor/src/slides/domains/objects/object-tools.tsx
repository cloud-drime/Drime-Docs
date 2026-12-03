import {ReactNode, useState} from 'react';
import clsx from 'clsx';
import {CheckIcon, CropIcon, FillColorIcon, ImageIcon, LayersIcon, PenIcon, TuneIcon} from '@drime-docs/icons';
import {message, type MessageDescriptor, Trans, useTrans} from '../../../i18n';
import {PillTabs, Tooltip} from '../../../ui';
import {cmd, type MenuNode, sep} from '../../../commands/command';
import {useCommand, useCommandRunner} from '../../../commands/command-context';
import {ToolDropdown, ToolMenu} from '../../../shell/toolbar/toolbar-kit';
import {ColorBar} from '../../../shell/color/color-swatch';
import {HAIRLINE, SWATCH_GAP, SWATCH_SIZE} from '../../../shell/color/palettes';
import {MENU_ROW} from '../../../shell/menus/menu-rows';
import {FILL, LINE_BEGIN, STROKE} from '../../../media/constants';
import {hexFromWire, mmToPt} from '../../../media/wire';
import {LinePreview} from '../../../media/parts';
import {TextToolButton} from '../text-tool-button';
import type {Gradient} from './commands';
import {ArrowheadGlyph, LineDashIcon, LineWeightIcon} from './icons';
import {fillHex, fillOf, lineHex, type SlideObject, strokeOf, useSlideObject} from './selection';
import {ARRANGE_NODES} from './object-menus';
import {LazyColorPicker as ColorPicker} from './lazy';

const GRADIENTS: Gradient[] = [
  ['#5e17eb', '#38b6ff'],
  ['#8c52ff', '#ff66c4'],
  ['#ff3131', '#ffbd59'],
  ['#ff751f', '#ffde59'],
  ['#00bf63', '#c1ff72'],
  ['#0097b2', '#7ed957'],
  ['#004aad', '#5ce1e6'],
  ['#1800ad', '#0cc0df'],
  ['#cb6ce6', '#5271ff'],
  ['#ff5757', '#8c52ff'],
  ['#ff66c4', '#ffde59'],
  ['#000000', '#737373'],
  ['#545454', '#f2f2f2'],
  ['#d9d9d9', '#ffffff'],
].map(colors => ({colors, angle: 90}));

const css = (gradient: Gradient) => `linear-gradient(${gradient.angle + 90}deg, ${gradient.colors.join(', ')})`;

const WEIGHTS = [0.5, 1, 1.5, 2.25, 3, 4.5, 6];

const DASHES: {value: number; label: MessageDescriptor; pattern?: string; round?: boolean}[] = [
  {value: 6, label: message('Solid')},
  {value: 10, label: message('Round dot'), pattern: '0.01 4', round: true},
  {value: 7, label: message('Square dot'), pattern: '2 2'},
  {value: 0, label: message('Dash'), pattern: '6 4'},
  {value: 1, label: message('Dash dot'), pattern: '6 3 1.5 3'},
  {value: 3, label: message('Long dash'), pattern: '12 4'},
  {value: 4, label: message('Long dash dot'), pattern: '12 3 1.5 3'},
  {value: 5, label: message('Long dash dot dot'), pattern: '12 3 1.5 3 1.5 3'},
];

export const ARROWHEADS: {value: number; label: MessageDescriptor}[] = [
  {value: LINE_BEGIN.None, label: message('None')},
  {value: LINE_BEGIN.Arrow, label: message('Open arrow')},
  {value: LINE_BEGIN.Triangle, label: message('Arrow')},
  {value: LINE_BEGIN.Stealth, label: message('Stealth arrow')},
  {value: LINE_BEGIN.Diamond, label: message('Diamond')},
  {value: LINE_BEGIN.Oval, label: message('Round')},
];

function PickRow({checked, label, preview, onPick}: {checked: boolean; label?: ReactNode; preview: ReactNode; onPick: () => void}) {
  return (
    <button type="button" role="menuitemradio" aria-checked={checked} className={clsx(MENU_ROW, checked && 'bg-selected')} onClick={onPick}>
      {preview}
      {label && <span className="min-w-0 flex-auto">{label}</span>}
      {checked && <CheckIcon size="sm" className="ml-auto flex-shrink-0" />}
    </button>
  );
}

function useTool(id: string) {
  const {enabled} = useCommand(id);
  const run = useCommandRunner();
  return {enabled, apply: (value: unknown) => run(id, value)};
}

type FillTab = 'color' | 'gradient';

function GradientGrid({active, onPick}: {active: string | null; onPick: (gradient: Gradient) => void}) {
  const {trans} = useTrans();
  return (
    <div role="group" aria-label={trans(message('Gradient'))} className="grid" style={{gridTemplateColumns: `repeat(7, ${SWATCH_SIZE}px)`, gap: SWATCH_GAP}}>
      {GRADIENTS.map(gradient => {
        const key = gradient.colors.join('-');
        return (
          <Tooltip key={key} label={gradient.colors.join(' → ')} placement="bottom">
            <button
              type="button"
              aria-label={gradient.colors.join(' → ')}
              aria-pressed={active === key}
              data-gradient={key}
              className={clsx('docs-press rounded-full outline-none transition-transform hover:scale-110 focus-visible:ring-2 focus-visible:ring-primary/40', active === key && 'ring-2 ring-primary ring-offset-2 ring-offset-paper')}
              style={{width: SWATCH_SIZE, height: SWATCH_SIZE, background: css(gradient), boxShadow: HAIRLINE}}
              onMouseDown={event => event.preventDefault()}
              onClick={() => onPick(gradient)}
            />
          </Tooltip>
        );
      })}
    </div>
  );
}

function gradientKey(object: SlideObject | null): string | null {
  const fill = fillOf(object);
  if (!fill || fill.Type !== FILL.Grad) return null;
  return ((fill.Fill?.Colors ?? []) as unknown[]).map(color => hexFromWire(color as never)).join('-');
}

function FillTool() {
  const {enabled, apply} = useTool('object.fill');
  const run = useCommandRunner();
  const shape = useSlideObject(object => (object?.kind === 'shape' && !object.line && object.value.CanFill !== false ? object : null));
  const [tab, setTab] = useState<FillTab>('color');
  const {trans} = useTrans();
  if (!shape) return null;
  const fill = fillOf(shape);
  const none = !fill || fill.Type === FILL.NoFill;
  const gradient = gradientKey(shape);
  const bar = gradient ? null : fillHex(shape);
  return (
    <ToolDropdown
      label={<Trans message="Fill color" />}
      name="object-fill"
      disabled={!enabled}
      caret={false}
      triggerClassName="flex-col !gap-[2px]"
      trigger={
        <>
          <FillColorIcon size="xs" />
          {gradient ? <span aria-hidden className="h-[3px] w-16 rounded-full" style={{background: `linear-gradient(90deg, ${gradient.split('-').join(', ')})`}} /> : <ColorBar color={bar} />}
        </>
      }
    >
      {close => (
        <div className="flex flex-col" data-object-fill="">
          <div className="px-10 pt-10">
            <PillTabs
              size="sm"
              fullWidth
              aria-label={trans(message('Fill'))}
              value={tab}
              onChange={setTab}
              items={[
                {key: 'color', label: <Trans message="Color" />},
                {key: 'gradient', label: <Trans message="Gradient" />},
              ]}
            />
          </div>
          {tab === 'color' ? (
            <ColorPicker
              value={none || gradient ? null : bar}
              empty={[{kind: 'none', label: <Trans message="No fill" />, active: none, onPick: () => apply(null)}]}
              onChange={hex => apply(hex)}
              onDone={close}
            />
          ) : (
            <div className="flex flex-col gap-12 p-10">
              <GradientGrid
                active={gradient}
                onPick={value => {
                  apply(value);
                  close();
                }}
              />
              <button
                type="button"
                className="docs-press flex h-34 items-center gap-8 rounded-[10px] px-8 text-left text-sm text-main hover:bg-hover"
                onClick={() => {
                  close();
                  run('object.format-options');
                }}
              >
                <TuneIcon size="sm" />
                <Trans message="More fill options" />
              </button>
            </div>
          )}
        </div>
      )}
    </ToolDropdown>
  );
}

function LineColorTool() {
  const {enabled, apply} = useTool('object.line-color');
  const object = useSlideObject(value => (value?.kind === 'shape' || value?.kind === 'image' ? value : null));
  if (!object) return null;
  const color = lineHex(object);
  return (
    <ToolDropdown
      label={<Trans message="Border color" />}
      name="object-line-color"
      disabled={!enabled}
      caret={false}
      triggerClassName="flex-col !gap-[2px]"
      trigger={
        <>
          <PenIcon size="xs" />
          <ColorBar color={color} />
        </>
      }
    >
      {close => (
        <ColorPicker
          value={color}
          empty={object.line ? undefined : [{kind: 'none', label: <Trans message="No border" />, active: color === null, onPick: () => apply(null)}]}
          onChange={hex => apply(hex)}
          onDone={close}
        />
      )}
    </ToolDropdown>
  );
}

function LineWeightTool() {
  const {enabled, apply} = useTool('object.line-weight');
  const stroke = useSlideObject(object => (object?.kind === 'shape' || object?.kind === 'image' ? (strokeOf(object) ?? {}) : null));
  if (!stroke) return null;
  const pt = stroke.Type === STROKE.None ? 0 : mmToPt(stroke.Width ?? 0);
  return (
    <ToolDropdown label={<Trans message="Border weight" />} name="object-line-weight" disabled={!enabled} caret={false} width={220} trigger={<LineWeightIcon size="sm" />}>
      {close => (
        <div role="group" className="p-6">
          {WEIGHTS.map(weight => (
            <PickRow
              key={weight}
              checked={Math.abs(pt - weight) < 0.05}
              label={<Trans message=":size pt" values={{size: weight}} />}
              preview={<LinePreview width={Math.min(weight * 1.33, 8)} />}
              onPick={() => {
                close();
                apply(weight);
              }}
            />
          ))}
        </div>
      )}
    </ToolDropdown>
  );
}

function LineDashTool() {
  const {enabled, apply} = useTool('object.line-dash');
  const stroke = useSlideObject(object => (object?.kind === 'shape' || object?.kind === 'image' ? (strokeOf(object) ?? {}) : null));
  if (!stroke) return null;
  const visible = stroke.Type !== undefined && stroke.Type !== STROKE.None;
  return (
    <ToolDropdown label={<Trans message="Border dash" />} name="object-line-dash" disabled={!enabled} caret={false} width={248} trigger={<LineDashIcon size="sm" />}>
      {close => (
        <div role="group" className="p-6">
          {DASHES.map(dash => (
            <PickRow
              key={dash.value}
              checked={visible && (stroke.PrstDash ?? 6) === dash.value}
              label={<Trans {...dash.label} />}
              preview={<LinePreview width={2} pattern={dash.pattern} round={dash.round} />}
              onPick={() => {
                close();
                apply(dash.value);
              }}
            />
          ))}
        </div>
      )}
    </ToolDropdown>
  );
}

function ArrowTool({side}: {side: 'start' | 'end'}) {
  const id = side === 'start' ? 'object.arrow-start' : 'object.arrow-end';
  const {enabled, apply} = useTool(id);
  const {trans} = useTrans();
  const current = useSlideObject(object => {
    if (!object?.line) return null;
    const stroke = strokeOf(object);
    return (side === 'start' ? stroke?.Linebeginstyle : stroke?.Lineendstyle) ?? LINE_BEGIN.None;
  });
  if (current === null) return null;
  return (
    <ToolDropdown
      label={side === 'start' ? <Trans message="Line start" /> : <Trans message="Line end" />}
      name={`object-arrow-${side}`}
      disabled={!enabled}
      caret={false}
      width={92}
      trigger={<ArrowheadGlyph style={current} side={side} width={24} />}
    >
      {close => (
        <div role="group" className="flex flex-col p-6" data-arrowheads={side}>
          {ARROWHEADS.map(head => (
            <Tooltip key={head.value} label={<Trans {...head.label} />} placement={side === 'start' ? 'left' : 'right'}>
              <button
                type="button"
                role="menuitemradio"
                aria-checked={current === head.value}
                aria-label={trans(head.label)}
                data-value={head.value}
                className={clsx('docs-press flex h-36 items-center justify-center rounded-[10px] text-main outline-none focus-visible:bg-hover', current === head.value ? 'bg-selected' : 'hover:bg-hover')}
                onClick={() => {
                  close();
                  apply(head.value);
                }}
              >
                <ArrowheadGlyph style={head.value} side={side} width={48} />
              </button>
            </Tooltip>
          ))}
        </div>
      )}
    </ToolDropdown>
  );
}

const REPLACE_NODES: MenuNode[] = [cmd('media.replace-from-device'), cmd('media.replace-from-url'), cmd('media.replace-from-storage')];

const CROP_NODES: MenuNode[] = [cmd('media.crop'), cmd('media.crop-fill'), cmd('media.crop-fit'), sep, cmd('media.reset-crop'), cmd('media.actual-size')];

function PictureOnly({children}: {children: ReactNode}) {
  return useSlideObject(object => object?.kind === 'image') ? <>{children}</> : null;
}

function CropTool() {
  const {enabled, checked} = useCommand('media.crop');
  return (
    <PictureOnly>
      <ToolMenu label={<Trans message="Crop" />} name="object-crop" disabled={!enabled && !checked} width={232} trigger={<CropIcon size="sm" />} nodes={CROP_NODES} triggerClassName={checked ? '!bg-selected' : undefined} />
    </PictureOnly>
  );
}

function ReplaceTool() {
  const enabled = useSlideObject(object => object?.kind === 'image' && !object.locked);
  return (
    <PictureOnly>
      <ToolMenu label={<Trans message="Replace image" />} name="object-replace" disabled={!enabled} width={260} trigger={<ImageIcon size="sm" />} nodes={REPLACE_NODES} />
    </PictureOnly>
  );
}

function ArrangeTool() {
  const enabled = useSlideObject(object => !!object && !object.locked);
  return <ToolMenu label={<Trans message="Arrange" />} name="object-arrange" disabled={!enabled} width={248} trigger={<LayersIcon size="sm" />} nodes={ARRANGE_NODES} />;
}

export const OBJECT_TOOLS = {
  'object.fill': FillTool,
  'object.line-color': LineColorTool,
  'object.line-weight': LineWeightTool,
  'object.line-dash': LineDashTool,
  'object.arrow-start': () => <ArrowTool side="start" />,
  'object.arrow-end': () => <ArrowTool side="end" />,
  'object.crop': CropTool,
  'object.replace-image': ReplaceTool,
  'object.arrange': ArrangeTool,
  'object.format-options': () => <TextToolButton id="object.format-options" panel="format-options" />,
};
