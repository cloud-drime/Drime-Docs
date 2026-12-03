import {useEffect, useState} from 'react';
import {message, MessageDescriptor, Trans} from '../../../i18n';
import {ToolDropdown} from '../../../shell/toolbar/toolbar-kit';
import {useEngineValue} from '../../../engine/engine-context';
import {useEditorMode} from '../../../commands/command-context';
import {deferred} from '../../../shell/deferred';
import {MenuHeading} from '../../../shell/menus/option-row';
import {stylesLocked, useHomeState} from './home-state';

export interface EngineStyle {
  name: string;
  image: string;
  isDefault: boolean;
  changed: boolean;
}

const NO_STYLES: EngineStyle[] = [];

export function useStyles() {
  return useEngineValue('docs:home:styles', args => (args[0] as EngineStyle[]) ?? NO_STYLES, NO_STYLES);
}

export const BUILT_IN: Record<string, MessageDescriptor> = {
  Normal: message('Normal'),
  'No Spacing': message('No Spacing'),
  'Heading 1': message('Heading 1'),
  'Heading 2': message('Heading 2'),
  'Heading 3': message('Heading 3'),
  'Heading 4': message('Heading 4'),
  'Heading 5': message('Heading 5'),
  'Heading 6': message('Heading 6'),
  'Heading 7': message('Heading 7'),
  'Heading 8': message('Heading 8'),
  'Heading 9': message('Heading 9'),
  Title: message('Title'),
  Subtitle: message('Subtitle'),
  Quote: message('Quote'),
  'Intense Quote': message('Intense Quote'),
  'List Paragraph': message('List Paragraph'),
  'footnote text': message('Footnote text'),
  'endnote text': message('Endnote text'),
  Caption: message('Caption'),
  Header: message('Header'),
  Footer: message('Footer'),
  'Subtle Emphasis': message('Subtle Emphasis'),
  Emphasis: message('Emphasis'),
  'Intense Emphasis': message('Intense Emphasis'),
  Strong: message('Strong'),
  'Subtle Reference': message('Subtle Reference'),
  'Intense Reference': message('Intense Reference'),
  'Book Title': message('Book Title'),
  'Tab title 1': message('Tab title 1'),
  'Tab title 2': message('Tab title 2'),
  'Tab title 3': message('Tab title 3'),
};

export function StyleName({name}: {name: string}) {
  const known = BUILT_IN[name];
  return known ? <Trans {...known} /> : <>{name}</>;
}

function StylesLoading() {
  return (
    <MenuHeading>
      <Trans message="Styles are loading" />
    </MenuHeading>
  );
}

export const StyleList = deferred(() => import('./style-list').then(module => module.StyleList), StylesLoading);

const PREVIEW_WIDTH = 224;
const PREVIEW_HEIGHT = 48;
const INK_MARGIN = 3;

interface InkPreview {
  url: string;
  height: number;
}

const inkPreviews = new Map<string, InkPreview | null>();

function inkFrom(source: string): Promise<InkPreview | null> {
  return new Promise(resolve => {
    const image = new Image();
    image.onerror = () => resolve(null);
    image.onload = () => {
      try {
        const width = image.naturalWidth;
        const height = image.naturalHeight;
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const paint = canvas.getContext('2d');
        if (!paint || !width || !height) {
          resolve(null);
          return;
        }
        paint.drawImage(image, 0, 0);
        const pixels = paint.getImageData(0, 0, width, height);
        const data = pixels.data;
        let top = height;
        let bottom = -1;
        for (let at = 0; at < data.length; at += 4) {
          const ink = 255 - Math.min(data[at], data[at + 1], data[at + 2]);
          const alpha = Math.round((data[at + 3] * ink) / 255);
          data[at + 3] = alpha;
          data[at] = data[at + 1] = data[at + 2] = 0;
          if (alpha > 12) {
            const row = Math.floor(at / 4 / width);
            if (row < top) top = row;
            if (row > bottom) bottom = row;
          }
        }
        const scale = width / PREVIEW_WIDTH;
        const margin = Math.round(INK_MARGIN * scale);
        const from = bottom < 0 ? 0 : Math.max(0, top - margin);
        const to = bottom < 0 ? height : Math.min(height, bottom + 1 + margin);
        const cropped = document.createElement('canvas');
        cropped.width = width;
        cropped.height = to - from;
        const croppedPaint = cropped.getContext('2d');
        if (!croppedPaint) {
          resolve(null);
          return;
        }
        paint.putImageData(pixels, 0, 0);
        croppedPaint.drawImage(canvas, 0, from, width, to - from, 0, 0, width, to - from);
        resolve({url: cropped.toDataURL('image/png'), height: (to - from) / scale});
      } catch {
        resolve(null);
      }
    };
    image.src = source;
  });
}

function rememberInk(source: string, result: InkPreview | null) {
  if (inkPreviews.size > 160) inkPreviews.clear();
  inkPreviews.set(source, result);
}

function useWarmInkPreviews(styles: EngineStyle[]) {
  useEffect(() => {
    styles.forEach(style => {
      if (inkPreviews.has(style.image)) return;
      void inkFrom(style.image).then(result => rememberInk(style.image, result));
    });
  }, [styles]);
}

function useInkPreview(source: string) {
  const [ink, setInk] = useState(() => inkPreviews.get(source));
  useEffect(() => {
    if (inkPreviews.has(source)) {
      setInk(inkPreviews.get(source));
      return;
    }
    let live = true;
    void inkFrom(source).then(result => {
      rememberInk(source, result);
      if (live) setInk(result);
    });
    return () => {
      live = false;
    };
  }, [source]);
  return ink;
}

export function StylePreview({style}: {style: EngineStyle}) {
  const ink = useInkPreview(style.image);
  if (ink === null) {
    return <img src={style.image} alt="" draggable={false} width={PREVIEW_WIDTH} height={PREVIEW_HEIGHT} className="pointer-events-none flex-shrink-0 select-none grayscale dark:invert" />;
  }
  if (ink === undefined) return <span aria-hidden className="block flex-shrink-0" style={{width: PREVIEW_WIDTH, height: 24}} />;
  const mask = `url(${ink.url})`;
  const size = `${PREVIEW_WIDTH}px ${ink.height}px`;
  return (
    <span
      aria-hidden
      className="block flex-shrink-0"
      style={{
        width: PREVIEW_WIDTH,
        height: ink.height,
        backgroundColor: 'currentColor',
        WebkitMaskImage: mask,
        maskImage: mask,
        WebkitMaskSize: size,
        maskSize: size,
        WebkitMaskRepeat: 'no-repeat',
        maskRepeat: 'no-repeat',
      }}
    />
  );
}

export function StyleControl() {
  const name = useEngineValue('asc_onParaStyleName', args => (args[0] as string) ?? '', '');
  useWarmInkPreviews(useStyles());
  const locked = useHomeState(stylesLocked);
  const editorMode = useEditorMode();
  const disabled = locked || editorMode === 'view';
  return (
    <ToolDropdown
      label={<Trans message="Paragraph style" />}
      width={300}
      disabled={disabled}
      triggerClassName="w-[116px] justify-between"
      trigger={
        <span className="min-w-0 flex-auto truncate text-left text-sm">
          <StyleName name={name} />
        </span>
      }
    >
      {close => <StyleList close={close} />}
    </ToolDropdown>
  );
}

