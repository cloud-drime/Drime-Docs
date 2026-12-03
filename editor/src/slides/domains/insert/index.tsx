import {
  ArrowRightIcon,
  ChartIcon,
  ChatIcon,
  CircleSquareIcon,
  EquationIcon,
  HashtagIcon,
  ImageIcon,
  LinkChainIcon,
  LinkIcon,
  MonitorIcon,
  SelectionIcon,
  SpecialCharactersIcon,
  StorageLogoIcon,
  TableIcon,
  TextArtIcon,
  TextBoxIcon,
  UnlinkIcon,
  VideoIcon,
} from '@drime-docs/icons';
import type {ReactNode} from 'react';
import {message, Trans} from '../../../i18n';
import {toast} from '../../../ui';
import {cmd, type CommandContext, type MenuNode, type OfficeCommand} from '../../../commands/command';
import {useEngine, useEngineValue} from '../../../engine/engine-context';
import {useCommandRunner} from '../../../commands/command-context';
import {lazyModule} from '../../../shell/deferred';
import {LazyTableGridPicker} from '../../../shell/lazy-table-grid-picker';
import {LazyChartPicker} from '../../../charts/lazy-chart-picker';
import {pickStorageImages} from '../../../media/storage-images';
import {openEngineDialog} from '../../../shell/engine-dialog';
import {branded} from '../../../shell/file/brand';
import {ToolDropdown, ToolMenu} from '../../../shell/toolbar/toolbar-kit';
import {TextArtGallery} from '../../../media/lazy-galleries';
import {symbolDialog} from '../../../media/drawing-commands';
import {pickImageFiles, sendFilesToEngine} from '../../../media/upload';
import type {SlidesDomain} from '../domain';
import {useEditing, useFocusObjects} from '../slide-state';
import {ShapePickerBody} from '../objects/lazy';
import type {ShapeSection} from '../objects/shape-picker';
import type {HeaderFooterValues} from './slide-numbers-dialog';
import type {LinkDialogValue, LinkDialogResult} from '../../../media/links/link-dialog';
import {PlaceholderActions, preloadPlaceholderActions} from './placeholder-actions';
import {LineGlyph, LINE_PRESETS} from './line-glyphs';
import {insertVideo, preloadVideoDialog, VideoSupport} from '../../../media/video';

const imageUrlDialog = lazyModule(() => import('../../../media/image-url-dialog').then(module => module.ImageUrlDialog));
const slideNumbersDialog = lazyModule(() => import('./slide-numbers-dialog').then(module => module.SlideNumbersDialog));
const linkDialog = lazyModule(() => import('../../../media/links/link-dialog').then(module => module.LinkDialog));

function arm(context: CommandContext, method: string, ...args: unknown[]) {
  const {engine} = context;
  void engine.client.host(method, ...args);
  engine.focus();
  const cancel = () => {
    window.removeEventListener('mousedown', cancel, true);
    off();
    void engine.client.host('insertCancel');
  };
  const off = engine.store.subscribe('asc_onEndAddShape', () => {
    window.removeEventListener('mousedown', cancel, true);
    off();
  });
  window.setTimeout(() => window.addEventListener('mousedown', cancel, true), 0);
}

const useInsertState = () => ({enabled: useEditing()});

const COMMANDS: OfficeCommand[] = [
  {
    id: 'insert.select',
    label: message('Select'),
    icon: <SelectionIcon size="sm" />,
    upstream: 'Toolbar.onSelectTool',
    run: ({engine}) => engine.client.host('insertCancel'),
  },
  {
    id: 'insert.text-box',
    label: message('Text box'),
    icon: <TextBoxIcon size="sm" />,
    edits: true,
    upstream: 'Toolbar.onInsertText',
    useCommandState: useInsertState,
    run: context => arm(context, 'insertTextBox'),
  },
  {
    id: 'insert.shape',
    label: message('Shape'),
    icon: <CircleSquareIcon size="sm" />,
    edits: true,
    upstream: 'Toolbar.onInsertShape',
    useCommandState: useInsertState,
    run: (context, preset: string) => arm(context, 'insertShape', preset ?? 'rect'),
  },
  {
    id: 'insert.shape-now',
    label: message('Shape'),
    icon: <CircleSquareIcon size="sm" />,
    edits: true,
    upstream: 'Toolbar.onInsertShape',
    useCommandState: useInsertState,
    run: async ({engine}, value: string | {preset: string; at?: {x: number; y: number}}) => {
      const spec = typeof value === 'string' ? {preset: value} : value;
      await engine.client.host('objectInsertShape', spec.preset ?? 'rect', spec.at ?? null);
      engine.focus();
    },
  },
  {
    id: 'insert.table',
    label: message('Table'),
    icon: <TableIcon size="sm" />,
    edits: true,
    upstream: 'Toolbar.onInsertTable',
    useCommandState: useInsertState,
    run: async ({engine}, size: {columns: number; rows: number}) => {
      await engine.client.host('objectTable', size?.columns ?? 3, size?.rows ?? 3);
      engine.focus();
    },
  },
  {
    id: 'insert.chart',
    label: message('Chart'),
    icon: <ChartIcon size="sm" />,
    edits: true,
    upstream: 'Toolbar.onSelectChart',
    useCommandState: useInsertState,
    run: async ({call, engine}, type: number) => {
      await call('asc_addChartDrawingObject', Number(type ?? 0));
      engine.focus();
    },
  },
  {
    id: 'insert.placeholder-table',
    label: message('Table'),
    icon: <TableIcon size="sm" />,
    edits: true,
    upstream: 'DocumentHolder.onClickPlaceholderTable',
    run: async ({engine}, size: {columns: number; rows: number}) => {
      await engine.client.host('placeholderTable', size?.columns ?? 3, size?.rows ?? 3);
      engine.focus();
    },
  },
  {
    id: 'insert.placeholder-chart',
    label: message('Chart'),
    icon: <ChartIcon size="sm" />,
    edits: true,
    upstream: 'DocumentHolder.onClickPlaceholderChart',
    run: async ({engine}, type: number) => {
      await engine.client.host('placeholderChart', Number(type ?? 0));
      engine.focus();
    },
  },
  {
    id: 'insert.placeholder-image-device',
    label: message('Upload from device'),
    icon: <MonitorIcon size="sm" />,
    edits: true,
    upstream: 'DocumentHolder.onInsertImage',
    run: async ({engine}) => {
      const files = await pickImageFiles(false);
      engine.focus();
      await sendFilesToEngine(engine, files.slice(0, 1), {kind: 'placeholder'});
    },
  },
  {
    id: 'insert.placeholder-image-url',
    label: message('Upload from URL'),
    icon: <LinkChainIcon size="sm" />,
    edits: true,
    upstream: 'DocumentHolder.onInsertImageUrl',
    run: async ({engine}) => {
      const url = await openEngineDialog<object, string>(engine, await imageUrlDialog(), {});
      engine.focus();
      if (url) await engine.client.host('placeholderImageUrls', [url]);
    },
  },
  branded({
    id: 'insert.placeholder-image-storage',
    label: message('Upload from :storage'),
    icon: <StorageLogoIcon size="sm" className="text-primary" />,
    edits: true,
    upstream: 'Toolbar.openImageFromStorage',
    useCommandState: () => ({enabled: !!useEngine().host.files.pick}),
    run: async ({engine}) => {
      const picked = await pickStorageImages(engine);
      engine.focus();
      if (picked?.urls.length) await engine.client.host('placeholderImageUrls', picked.urls.slice(0, 1), picked.token);
    },
  }),
  {
    id: 'insert.video',
    label: message('Video'),
    icon: <VideoIcon size="sm" />,
    edits: true,
    upstream: 'Toolbar.onInsertVideo',
    useCommandState: () => {
      const editing = useEditing();
      const videos = useEngine().host.videos;
      return {enabled: editing && !!videos};
    },
    run: async ({engine}) => {
      await insertVideo(engine, 'videoInsert');
    },
  },
  {
    id: 'insert.placeholder-video',
    label: message('Video'),
    icon: <VideoIcon size="sm" />,
    edits: true,
    upstream: 'DocumentHolder.onInsertVideo',
    useCommandState: () => ({enabled: !!useEngine().host.videos}),
    run: async ({engine}) => {
      await insertVideo(engine, 'videoInsert', {kind: 'placeholder'});
    },
  },
  {
    id: 'insert.symbol',
    label: message('Special characters'),
    icon: <SpecialCharactersIcon size="sm" />,
    edits: true,
    upstream: 'Toolbar.onInsertSymbolClick',
    useCommandState: useInsertState,
    run: async ({engine}) => {
      const [font, SymbolDialog] = await Promise.all([engine.client.host<string | null>('mediaCaretFont'), symbolDialog()]);
      await openEngineDialog(engine, SymbolDialog, font ? {initialFont: font} : {});
      engine.focus();
    },
  },
  {
    id: 'insert.slide-numbers',
    label: message('Slide numbers'),
    icon: <HashtagIcon size="sm" />,
    edits: true,
    upstream: 'Toolbar.onEditHeaderClick',
    useCommandState: useInsertState,
    run: async ({engine}) => {
      if (await engine.client.host<boolean>('objectInText')) {
        await engine.client.host('objectSlideNumber');
        engine.focus();
        return;
      }
      const [values, SlideNumbersDialog] = await Promise.all([engine.client.host<HeaderFooterValues>('objectHeaderFooter'), slideNumbersDialog()]);
      const result = await openEngineDialog<{values: HeaderFooterValues}, {values: HeaderFooterValues; all: boolean}>(engine, SlideNumbersDialog, {values});
      engine.focus();
      if (!result) return;
      await engine.client.host('objectHeaderFooterApply', result.values, result.all);
      const shown = await engine.client.host<HeaderFooterValues>('objectHeaderFooter');
      if ((result.values.slideNumber && !shown.slideNumber) || (result.values.footer && !shown.footer)) {
        toast(message('This layout has no place for slide numbers or a footer. Apply a theme that has one from the Theme panel.'));
      }
    },
  },
  {
    id: 'insert.link',
    label: message('Link'),
    icon: <LinkIcon size="sm" />,
    shortcut: {key: 'K', mod: true},
    edits: true,
    upstream: 'Toolbar.onHyperlinkClick',
    useCommandState: () => {
      const editing = useEditing();
      const canAdd = useEngineValue('asc_onCanAddHyperlink', args => args[0] !== false && args[0] !== undefined, false);
      const onLink = useFocusObjects(list => list.some(object => object.kind === 'hyperlink'), false);
      return {enabled: editing && (canAdd || onLink)};
    },
    run: async ({engine}) => {
      const [link, LinkDialog] = await Promise.all([engine.client.host<LinkDialogValue>('objectLinkRead'), linkDialog()]);
      const result = await openEngineDialog<{link: LinkDialogValue}, LinkDialogResult>(engine, LinkDialog, {link});
      engine.focus();
      if (result) await engine.client.host('objectLinkApply', result);
    },
  },
  {
    id: 'insert.link-remove',
    label: message('Remove link'),
    icon: <UnlinkIcon size="sm" />,
    edits: true,
    upstream: 'DocumentHolder.onRemoveHyperlink',
    useCommandState: () => {
      const editing = useEditing();
      const onLink = useFocusObjects(list => list.some(object => object.kind === 'hyperlink'), false);
      return {enabled: editing && onLink};
    },
    run: async ({engine}) => {
      await engine.client.host('objectLinkRemove');
      engine.focus();
    },
  },
  {
    id: 'insert.image-from-device',
    label: message('Upload from device'),
    icon: <MonitorIcon size="sm" />,
    edits: true,
    upstream: 'Toolbar.onInsertImageClick',
    useCommandState: useInsertState,
    run: async ({engine}) => {
      const files = await pickImageFiles(true);
      engine.focus();
      await sendFilesToEngine(engine, files);
    },
  },
  {
    id: 'insert.image-from-url',
    label: message('Upload from URL'),
    icon: <LinkChainIcon size="sm" />,
    edits: true,
    upstream: 'Toolbar.onInsertImageClick',
    useCommandState: useInsertState,
    run: async ({engine}) => {
      const url = await openEngineDialog<object, string>(engine, await imageUrlDialog(), {});
      if (url) await engine.client.host('insertImageUrls', [url]);
    },
  },
  branded({
    id: 'insert.image-from-storage',
    label: message('Upload from :storage'),
    icon: <StorageLogoIcon size="sm" className="text-primary" />,
    edits: true,
    upstream: 'Toolbar.openImageFromStorage',
    useCommandState: () => {
      const editing = useEditing();
      const pick = useEngine().host.files.pick;
      return {enabled: editing && !!pick};
    },
    run: async ({engine}) => {
      const picked = await pickStorageImages(engine, {multiple: true});
      engine.focus();
      if (picked?.urls.length) await engine.client.host('insertImageUrls', picked.urls, picked.token);
    },
  }),
];

const IMAGE_MENU: MenuNode[] = [cmd('insert.image-from-device'), cmd('insert.image-from-url'), cmd('insert.image-from-storage')];

const LINE_MENU: MenuNode[] = LINE_PRESETS.map(line => cmd('insert.shape', {value: line.preset, label: line.label, icon: <LineGlyph path={line.path} />}));

function ShapeSectionPicker({close, section}: {close: () => void; section?: ShapeSection}) {
  const run = useCommandRunner();
  return (
    <ShapePickerBody
      initial={section}
      sections={section ? [section] : undefined}
      onPick={preset => {
        close();
        run('insert.shape-now', preset);
      }}
      onDrop={(preset, at) => {
        close();
        run('insert.shape-now', {preset, at});
      }}
    />
  );
}

const SECTIONS: {id: ShapeSection; label: ReturnType<typeof message>; icon: ReactNode}[] = [
  {id: 'shapes', label: message('Shapes'), icon: <CircleSquareIcon size="sm" />},
  {id: 'arrows', label: message('Arrows'), icon: <ArrowRightIcon size="sm" />},
  {id: 'callouts', label: message('Callouts'), icon: <ChatIcon size="sm" />},
  {id: 'equation', label: message('Equation'), icon: <EquationIcon size="sm" />},
];

const SHAPE_MENU: MenuNode = {
  type: 'submenu',
  id: 'insert.shape-menu',
  label: message('Shape'),
  icon: <CircleSquareIcon size="sm" />,
  edits: true,
  items: SECTIONS.map(section => ({
    type: 'submenu',
    id: `insert.shape-${section.id}`,
    label: section.label,
    icon: section.icon,
    items: [{type: 'custom', id: `insert.shape-${section.id}-gallery`, render: close => <ShapeSectionPicker close={close} section={section.id} />}],
  })),
};

function ChartGallery({close}: {close: () => void}) {
  const run = useCommandRunner();
  return (
    <LazyChartPicker
      onPick={type => {
        close();
        run('insert.chart', type);
      }}
    />
  );
}

const TABLE_MENU: MenuNode = {
  type: 'submenu',
  id: 'insert.table-menu',
  label: message('Table'),
  icon: <TableIcon size="sm" />,
  edits: true,
  items: [{type: 'custom', id: 'insert.table-grid', render: close => <LazyTableGridPicker close={close} command="insert.table" />}],
};

const CHART_MENU: MenuNode = {
  type: 'submenu',
  id: 'insert.chart-menu',
  label: message('Chart'),
  icon: <ChartIcon size="sm" />,
  edits: true,
  items: [{type: 'custom', id: 'insert.chart-gallery', render: close => <ChartGallery close={close} />}],
};

function TextArtPick({close}: {close: () => void}) {
  const run = useCommandRunner();
  return (
    <TextArtGallery
      onPick={index => {
        close();
        run('media.insert-text-art', index);
      }}
    />
  );
}

const TEXT_ART_MENU: MenuNode = {
  type: 'submenu',
  id: 'insert.text-art',
  label: message('Text art'),
  icon: <TextArtIcon size="sm" />,
  edits: true,
  items: [{type: 'custom', id: 'insert.text-art-gallery', render: close => <TextArtPick close={close} />}],
};

function ShapeControl() {
  return (
    <ToolDropdown label={<Trans message="Shape" />} name="shape" caret={false} trigger={<CircleSquareIcon size="sm" />} disabled={!useEditing()}>
      {close => <ShapeSectionPicker close={close} />}
    </ToolDropdown>
  );
}

function LineControl() {
  return <ToolMenu label={<Trans message="Line" />} name="line" trigger={<LineGlyph path={LINE_PRESETS[0].path} />} nodes={LINE_MENU} width={240} disabled={!useEditing()} />;
}

function ImageControl() {
  return <ToolMenu label={<Trans message="Image" />} name="image" trigger={<ImageIcon size="sm" />} nodes={IMAGE_MENU} width={260} disabled={!useEditing()} />;
}

function InsertRuntime() {
  return (
    <>
      <PlaceholderActions />
      <VideoSupport insertCommand="videoInsert" gifs />
    </>
  );
}

export const insertDomain: SlidesDomain = {
  commands: COMMANDS,
  subscriptions: [{name: 'asc_onEndAddShape'}, {name: 'asc_onCanAddHyperlink', coalesce: true}],
  runtime: InsertRuntime,
  tools: {'insert.shape': ShapeControl, 'insert.line': LineControl, 'insert.image': ImageControl},
  menus: {
    insert: [
      {type: 'submenu', id: 'insert.image', label: message('Image'), icon: <ImageIcon size="sm" />, edits: true, items: IMAGE_MENU},
      cmd('insert.video'),
      cmd('insert.text-box'),
      SHAPE_MENU,
      TABLE_MENU,
      CHART_MENU,
      {type: 'submenu', id: 'insert.line', label: message('Line'), icon: <LineGlyph path={LINE_PRESETS[0].path} />, edits: true, items: LINE_MENU},
      TEXT_ART_MENU,
      cmd('insert.symbol'),
      cmd('insert.link'),
      cmd('insert.slide-numbers'),
    ],
    canvas: [cmd('insert.link'), cmd('insert.link-remove')],
  },
  preload: () => {
    ShapePickerBody.preload();
    LazyTableGridPicker.preload();
    LazyChartPicker.preload();
    TextArtGallery.preload();
    imageUrlDialog.preload();
    slideNumbersDialog.preload();
    linkDialog.preload();
    preloadPlaceholderActions();
    symbolDialog.preload();
    preloadVideoDialog();
  },
};
