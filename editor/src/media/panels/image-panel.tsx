import React from 'react';
import {message, Trans} from '../../i18n';
import {useCommand, useCommandRunner} from '../../commands/command-context';
import {useEngine} from '../../engine/engine-context';
import {cmd, sep} from '../../commands/command';
import {ToolMenu} from '../../shell/toolbar/toolbar-kit';
import {PANEL_MENU_TRIGGER} from '../../shell/panels/panel-frame';
import {type DrawingAdapter, DrawingAdapterProvider, useDrawingAdapter} from '../drawing-adapter';
import {PercentSlider, Section, TextAction} from '../parts';
import {ShapesGallery} from '../lazy-galleries';
import {AdvancedLink, MediaPanelFrame, PlacementSections, RotationSection, SizeSection, useSliderTransaction} from './shared';

function CommandButton({id, children}: {id: string; children: React.ReactNode}) {
  const {enabled, run, checked} = useCommand(id);
  return (
    <TextAction disabled={!enabled} active={checked === true} onClick={() => run()}>
      {children}
    </TextAction>
  );
}

export function ImagePanel({adapter}: {adapter: DrawingAdapter}) {
  return (
    <DrawingAdapterProvider adapter={adapter}>
      <ImageSettings />
    </DrawingAdapterProvider>
  );
}

function ImageSettings() {
  const adapter = useDrawingAdapter();
  const drawing = adapter.useDrawing();
  const engine = useEngine();
  const run = useCommandRunner();
  const transparency = useSliderTransaction(value => void adapter.apply(engine, {Transparent: value * 2.55}));
  const title = message('Image settings');

  if (!drawing || drawing.ChartProperties || drawing.ShapeProperties) {
    return <MediaPanelFrame title={title} empty={<Trans message="Select an image to see its settings" />} />;
  }
  const locked = !!drawing.Locked;
  const isOle = drawing.PluginGuid !== null && drawing.PluginGuid !== undefined;
  const percent = drawing.Transparent === null || drawing.Transparent === undefined ? 100 : Math.round(drawing.Transparent / 2.55);

  return (
    <MediaPanelFrame title={title}>
      <SizeSection drawing={drawing} locked={locked}>
        <div className="flex gap-6">
          <CommandButton id="media.actual-size">
            <Trans message="Actual size" />
          </CommandButton>
          {adapter.fitMargins && (
            <CommandButton id="media.fit-margins">
              <Trans message="Fit to margins" />
            </CommandButton>
          )}
        </div>
      </SizeSection>
      {!isOle && (
        <Section title={<Trans message="Crop" />}>
          <div className="flex gap-6">
            <CommandButton id="media.crop">
              <Trans message="Crop" />
            </CommandButton>
            <CommandButton id="media.crop-fill">
              <Trans message="Fill" />
            </CommandButton>
            <CommandButton id="media.crop-fit">
              <Trans message="Fit" />
            </CommandButton>
          </div>
          <ToolMenu
            label={<Trans message="Crop to shape" />}
            disabled={locked}
            triggerClassName={PANEL_MENU_TRIGGER}
            width={344}
            trigger={
              <span className="px-4 text-sm">
                <Trans message="Crop to shape" />
              </span>
            }
            nodes={[
              {
                type: 'custom',
                id: 'media.crop-shape-gallery',
                render: close => (
                  <ShapesGallery
                    hideTextRect
                    hideLines
                    onPick={type => {
                      close();
                      run('media.crop-to-shape', type);
                    }}
                  />
                ),
              },
            ]}
          />
          {drawing.IsCrop && (
            <CommandButton id="media.reset-crop">
              <Trans message="Reset crop" />
            </CommandButton>
          )}
        </Section>
      )}
      <PlacementSections drawing={drawing} locked={locked} />
      {!isOle && <RotationSection drawing={drawing} locked={locked} />}
      {!isOle && (
        <Section title={<Trans message="Transparency" />}>
          <PercentSlider label={message('Opacity')} value={percent} disabled={locked} onLive={transparency.onLive} onDone={transparency.onDone} />
        </Section>
      )}
      <Section title={<Trans message="Replace image" />}>
        {isOle ? (
          <CommandButton id="media.edit-object">
            <Trans message="Edit object" />
          </CommandButton>
        ) : (
          <ToolMenu
            label={<Trans message="Replace image" />}
            disabled={locked}
            triggerClassName={PANEL_MENU_TRIGGER}
            width={270}
            trigger={
              <span className="px-4 text-sm">
                <Trans message="Replace image" />
              </span>
            }
            nodes={[cmd('media.replace-from-device'), cmd('media.replace-from-url'), cmd('media.replace-from-storage'), sep, cmd('media.convert-to-shapes')]}
          />
        )}
      </Section>
      {adapter.advanced !== false && <AdvancedLink disabled={locked} />}
    </MediaPanelFrame>
  );
}
