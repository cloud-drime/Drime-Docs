import {useEffect, useState} from 'react';
import {MultiplePagesIcon, ReplayIcon, ThemeIcon} from '@drime-docs/icons';
import {message, Trans, useTrans} from '../../../i18n';
import {Button, Switch} from '../../../ui';
import {useEngine, useEngineValue} from '../../../engine/engine-context';
import {PanelFrame} from '../../../shell/panels/panel-frame';
import {FillEditor, type PictureTarget} from '../../../media/fill-stroke';
import {Section} from '../../../media/parts';
import type {WireFill} from '../../../media/drawing';
import {useEditing, useFocusObjects} from '../slide-state';

interface SlideBackground {
  graphics: boolean;
  locked: boolean;
  lockAll: boolean;
  lockReset: boolean;
}

interface BackgroundState {
  custom: boolean;
  fill: WireFill | null;
}

const NONE: SlideBackground = {graphics: true, locked: false, lockAll: false, lockReset: false};
const UNKNOWN: BackgroundState = {custom: false, fill: null};

function useSlideBackground(): SlideBackground {
  return useFocusObjects(objects => {
    const slide = objects.find(object => object.kind === 'slide')?.value;
    if (!slide) return NONE;
    return {
      graphics: slide.ShowMasterSp !== false,
      locked: !!slide.LockBackground,
      lockAll: !!slide.LockApplyBackgroundToAll,
      lockReset: !!slide.LockResetBackground,
    };
  }, NONE);
}

export function BackgroundPanel() {
  const engine = useEngine();
  const {trans} = useTrans();
  const editing = useEditing();
  const background = useSlideBackground();
  const live = useEngineValue('slide:background', args => (args[0] as BackgroundState | undefined) ?? null, null);
  const [{custom, fill}, setState] = useState(UNKNOWN);
  const disabled = !editing || background.locked;

  useEffect(() => {
    if (live) {
      setState(live);
      return;
    }
    void engine.client
      .host<BackgroundState>('slideBackgroundState')
      .then(setState)
      .catch(() => {});
  }, [engine, live]);

  const pictures: PictureTarget = {
    upload: blipType => ({kind: 'slide-background', blipType}),
    fromUrl: (url, token, blipType) => void engine.client.host('slideBackgroundImageUrl', url, token, blipType),
  };
  const run = (command: string, ...args: unknown[]) => void engine.client.host(command, ...args);

  return (
    <PanelFrame
      title={<Trans message="Background" />}
      sections
      footer={
        <>
          <Button variant="outline" className="w-full" startIcon={<MultiplePagesIcon size="sm" />} disabled={disabled || background.lockAll} onClick={() => run('slideBackgroundToAll')}>
            <Trans message="Apply to all slides" />
          </Button>
          <Button variant="outline" className="w-full" startIcon={<ThemeIcon size="sm" />} disabled={disabled || !custom} onClick={() => run('slideBackgroundToTheme')}>
            <Trans message="Add to theme" />
          </Button>
          <Button variant="flat" color="chip" className="w-full" startIcon={<ReplayIcon size="sm" />} disabled={disabled || background.lockReset || !custom} onClick={() => run('slideBackgroundReset')}>
            <Trans message="Reset to theme" />
          </Button>
        </>
      }
    >
      <FillEditor fill={fill} disabled={disabled} pictures={pictures} onApply={next => run('slideBackgroundFill', next)} />
      <Section>
        <div className="flex min-h-42 items-center justify-between gap-8">
          <span className="text-sm text-main">
            <Trans message="Show theme graphics" />
          </span>
          <Switch
            aria-label={trans(message('Show theme graphics'))}
            checked={background.graphics}
            disabled={disabled}
            onChange={event => run('slideBackgroundGraphics', event.target.checked)}
          />
        </div>
      </Section>
    </PanelFrame>
  );
}
