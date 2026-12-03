import {message, Trans} from '../../i18n';
import {useEngine} from '../../engine/engine-context';
import {ToolDropdown} from '../../shell/toolbar/toolbar-kit';
import {PANEL_MENU_TRIGGER} from '../../shell/panels/panel-frame';
import {isTextArtShape} from '../constants';
import {obj} from '../wire';
import {applyShapeWith, type DrawingAdapter, DrawingAdapterProvider, useDrawingAdapter} from '../drawing-adapter';
import {Section} from '../parts';
import {TextArtGallery, TextArtTransformGallery} from '../lazy-galleries';
import {FillEditor, StrokeEditor} from '../fill-stroke';
import {AdvancedLink, MediaPanelFrame, PanelSwitchLink, PlacementSections} from './shared';

const textArt = (fields: Record<string, unknown>) => ({TextArtProperties: obj('asc_TextArtProperties', fields)});

export function TextArtPanel({adapter}: {adapter: DrawingAdapter}) {
  return (
    <DrawingAdapterProvider adapter={adapter}>
      <TextArtSettings />
    </DrawingAdapterProvider>
  );
}

function TextArtSettings() {
  const adapter = useDrawingAdapter();
  const drawing = adapter.useDrawing();
  const engine = useEngine();
  const art = drawing?.ShapeProperties?.TextArtProperties;
  const title = message('Text art settings');

  if (!drawing || !art) {
    return <MediaPanelFrame title={title} empty={<Trans message="Select text art to see its settings" />} />;
  }
  const locked = !!drawing.Locked;
  const apply = (fields: Record<string, unknown>) => void applyShapeWith(adapter, engine, textArt(fields));
  return (
    <MediaPanelFrame title={title}>
      <Section title={<Trans message="Style" />}>
        <ToolDropdown
          label={<Trans message="Text art style" />}
          disabled={locked}
          triggerClassName={PANEL_MENU_TRIGGER}
          width={272}
          trigger={
            <span className="px-4 text-sm">
              <Trans message="Text art style" />
            </span>
          }
        >
          {close => (
            <TextArtGallery
              onPick={style => {
                close();
                apply({Style: style});
              }}
            />
          )}
        </ToolDropdown>
        <ToolDropdown
          label={<Trans message="Transform" />}
          disabled={locked}
          triggerClassName={PANEL_MENU_TRIGGER}
          width={290}
          trigger={
            <span className="px-4 text-sm">
              <Trans message="Transform" />
            </span>
          }
        >
          {close => (
            <TextArtTransformGallery
              onPick={form => {
                close();
                apply({Form: form});
              }}
            />
          )}
        </ToolDropdown>
      </Section>
      <FillEditor simple fill={art.Fill} disabled={locked} onApply={Fill => apply({Fill})} />
      <StrokeEditor stroke={art.Line} disabled={locked} onApply={Line => apply({Line})} />
      <PlacementSections drawing={drawing} locked={locked} />
      {!isTextArtShape(drawing.ShapeProperties!) && <PanelSwitchLink panel="shape" label={message('Shape settings')} disabled={locked} />}
      {adapter.advanced !== false && <AdvancedLink disabled={locked} />}
    </MediaPanelFrame>
  );
}
