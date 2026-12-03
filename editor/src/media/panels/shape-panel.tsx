import {message, Trans, useTrans} from '../../i18n';
import {useEngine} from '../../engine/engine-context';
import {useCommand, useCommandRunner} from '../../commands/command-context';
import {ToolDropdown} from '../../shell/toolbar/toolbar-kit';
import {PANEL_MENU_TRIGGER} from '../../shell/panels/panel-frame';
import {openEngineDialog} from '../../shell/engine-dialog';
import {isTextArtShape} from '../constants';
import {applyShapeWith, type DrawingAdapter, DrawingAdapterProvider, useDrawingAdapter} from '../drawing-adapter';
import {FieldRow, GalleryTile, Section, TextAction} from '../parts';
import {ShapesGallery} from '../lazy-galleries';
import {FillEditor, StrokeEditor} from '../fill-stroke';
import {ShadowDialog} from '../shadow-dialog';
import {AdvancedLink, MediaPanelFrame, PanelSwitchLink, PlacementSections, RotationSection, SizeSection} from './shared';

const SHADOW_PRESETS = [
  {value: 'br', x: -6, y: -6, spread: 0, label: message('Offset: top left')},
  {value: 'b', x: 0, y: -6, spread: 0, label: message('Offset: top')},
  {value: 'bl', x: 6, y: -6, spread: 0, label: message('Offset: top right')},
  {value: 'r', x: -6, y: 0, spread: 0, label: message('Offset: left')},
  {value: 'ctr', x: 0, y: 0, spread: 3, label: message('Offset: center')},
  {value: 'l', x: 6, y: 0, spread: 0, label: message('Offset: right')},
  {value: 'tr', x: -6, y: 6, spread: 0, label: message('Offset: bottom left')},
  {value: 't', x: 0, y: 6, spread: 0, label: message('Offset: bottom')},
  {value: 'tl', x: 6, y: 6, spread: 0, label: message('Offset: bottom right')},
];

function EditPointsButton() {
  const {enabled, run} = useCommand('media.edit-points');
  return (
    <TextAction disabled={!enabled} onClick={() => run()}>
      <Trans message="Edit points" />
    </TextAction>
  );
}

export function ShapePanel({adapter}: {adapter: DrawingAdapter}) {
  return (
    <DrawingAdapterProvider adapter={adapter}>
      <ShapeSettings />
    </DrawingAdapterProvider>
  );
}

function ShapeSettings() {
  const adapter = useDrawingAdapter();
  const drawing = adapter.useDrawing();
  const engine = useEngine();
  const run = useCommandRunner();
  const {trans} = useTrans();
  const shape = drawing?.ShapeProperties;
  const title = message('Shape settings');

  if (!drawing || !shape || isTextArtShape(shape)) {
    return <MediaPanelFrame title={title} empty={<Trans message="Select a shape to see its settings" />} />;
  }
  const locked = !!drawing.Locked;
  const canFill = shape.CanFill !== false;
  const hideExtras = !!shape.FromChart || !!shape.FromImage;
  const shadowOn = !!shape.Shadow;
  const applyShape = (fields: Record<string, unknown>) => void applyShapeWith(adapter, engine, fields);

  return (
    <MediaPanelFrame title={title}>
      {canFill && <FillEditor fill={shape.Fill} disabled={locked} onApply={Fill => applyShape({Fill})} />}
      <StrokeEditor stroke={shape.Stroke} disabled={locked} onApply={Stroke => applyShape({Stroke})} />
      {!hideExtras && (
        <Section title={<Trans message="Shadow" />}>
          <FieldRow label={<Trans message="Offset" />}>
            <TextAction disabled={locked} active={shadowOn} onClick={() => void engine.client.host('mediaSetShadow', shadowOn ? null : {preset: 't'})}>
              {shadowOn ? <Trans message="Remove shadow" /> : <Trans message="Add shadow" />}
            </TextAction>
          </FieldRow>
          <div className="grid w-[120px] grid-cols-3 gap-2">
            {SHADOW_PRESETS.map(preset => (
              <GalleryTile key={preset.value} label={trans(preset.label)} size={36} disabled={locked} onClick={() => void engine.client.host('mediaSetShadow', {preset: preset.value})}>
                <span
                  className="h-20 w-20 rounded-lg border border-divider bg-paper"
                  style={{boxShadow: `${preset.x / 2}px ${preset.y / 2}px 1px ${preset.spread / 2}px rgb(0 0 0 / 0.3)`}}
                />
              </GalleryTile>
            ))}
          </div>
          <TextAction disabled={locked} onClick={() => void openEngineDialog(engine, ShadowDialog, {})}>
            <Trans message="Adjust shadow" />
          </TextAction>
        </Section>
      )}
      {!hideExtras && adapter.editableSize && <SizeSection drawing={drawing} locked={locked} />}
      {!hideExtras && (
        <Section title={<Trans message="Shape" />}>
          <ToolDropdown
            label={<Trans message="Change shape" />}
            disabled={locked}
            triggerClassName={PANEL_MENU_TRIGGER}
            width={344}
            trigger={
              <span className="px-4 text-sm">
                <Trans message="Change shape" />
              </span>
            }
          >
            {close => (
              <ShapesGallery
                hideTextRect
                hideLines
                onPick={type => {
                  close();
                  run('media.change-shape', type);
                }}
              />
            )}
          </ToolDropdown>
          <EditPointsButton />
        </Section>
      )}
      <PlacementSections drawing={drawing} locked={locked} />
      {!hideExtras && <RotationSection drawing={drawing} locked={locked} />}
      {shape.TextArtProperties && <PanelSwitchLink panel="textart" label={message('Text art settings')} disabled={locked} />}
      {adapter.advanced !== false && <AdvancedLink disabled={locked} />}
    </MediaPanelFrame>
  );
}
