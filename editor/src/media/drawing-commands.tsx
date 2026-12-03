import type {ReactNode} from 'react';
import {
  AlignHorizontalCenterIcon,
  AlignHorizontalLeftIcon,
  AlignHorizontalRightIcon,
  AlignVerticalBottomIcon,
  AlignVerticalCenterIcon,
  AlignVerticalTopIcon,
  AspectRatioIcon,
  BringForwardIcon,
  BringToFrontIcon,
  CircleSquareIcon,
  ConvertIcon,
  CropIcon,
  DistributeHorizontalIcon,
  DistributeVerticalIcon,
  EditPointsIcon,
  FlipHorizontalIcon,
  FlipVerticalIcon,
  GroupIcon,
  ImageIcon,
  LinkChainIcon,
  MonitorIcon,
  ReplayIcon,
  RotateLeftIcon,
  RotateRightIcon,
  SendBackwardIcon,
  SendToBackIcon,
  StorageLogoIcon,
  TextArtIcon,
  TextBoxIcon,
  TuneIcon,
  UngroupIcon,
} from '@drime-docs/icons';
import {message, type MessageDescriptor} from '../i18n';
import {type EngineHandle, useEngineValue} from '../engine/engine-context';
import type {CommandContext, CommandState, OfficeCommand} from '../commands/command';
import {lazyModule} from '../shell/deferred';
import {openEngineDialog} from '../shell/engine-dialog';
import {branded} from '../shell/file/brand';
import {LEVEL, SHAPE_ALIGN, WRAP} from './constants';
import {drawingKind, type WireDrawing} from './drawing';
import type {DrawingAdapter} from './drawing-adapter';
import {pickImageFiles, sendFilesToEngine, type UploadTarget} from './upload';
import {pickStorageImages} from './storage-images';
import {degToRad} from './wire';

interface DrawingFacts {
  canGroup: boolean;
  canUngroup: boolean;
  canCrop: boolean;
  canConvert: boolean;
  canEditOle: boolean;
  canEditPoints: boolean;
  canMerge: boolean;
  count: number;
}

const FACTS = 'docs:media:selection';
const NO_FACTS: DrawingFacts = {canGroup: false, canUngroup: false, canCrop: false, canConvert: false, canEditOle: false, canEditPoints: false, canMerge: false, count: 0};

const useDrawingFacts = () => useEngineValue(FACTS, args => (args[0] as DrawingFacts | undefined) ?? NO_FACTS, NO_FACTS);

export const drawingFacts = (engine: EngineHandle) => (engine.store.get(FACTS)?.[0] as DrawingFacts | undefined) ?? NO_FACTS;

const imageUrlDialog = lazyModule(() => import('./image-url-dialog').then(module => module.ImageUrlDialog));
export const symbolDialog = lazyModule(() => import('./symbol-dialog').then(module => module.SymbolDialog));

export function preloadDrawingDialogs() {
  [imageUrlDialog, symbolDialog].forEach(dialog => dialog.preload());
}

interface DrawingCommandTarget extends DrawingAdapter {
  current(engine: EngineHandle): WireDrawing | null;
  useCanInsert(): boolean;
  insertImages(context: CommandContext, urls: string[], token?: string): unknown;
  replaceImage(context: CommandContext, url: string): unknown;
  startShape(context: CommandContext, preset: string): void;
  cancelShape(context: CommandContext): void;
  insertTextArt(context: CommandContext, preset: number): unknown;
  changeShape(context: CommandContext, preset: string): unknown;
  arrange(context: CommandContext, level: number): unknown;
  align(context: CommandContext, align: number): unknown;
  distribute(context: CommandContext, axis: 'horizontal' | 'vertical'): unknown;
  group(context: CommandContext, grouped: boolean): unknown;
  rotatable?(drawing: WireDrawing): boolean;
  settingsLabel: MessageDescriptor;
  upstream?: {insertImage?: string; selectionTools?: string; rotate?: string; flip?: string};
}

type DrawingCommandSpec = Omit<OfficeCommand, 'useCommandState' | 'edits'> & {
  when?: (drawing: WireDrawing) => boolean;
  checkedBy?: (drawing: WireDrawing) => boolean;
};

type FactsCommandSpec = Omit<OfficeCommand, 'useCommandState' | 'edits'> & {fact: Exclude<keyof DrawingFacts, 'count'>};

const storageLogo = <StorageLogoIcon size="sm" className="text-primary" />;

const locked = (drawing: WireDrawing | null) => !drawing || !!drawing.Locked;

const isImage = (drawing: WireDrawing) => drawingKind(drawing) === 'image';

const replaceable = (drawing: WireDrawing) => isImage(drawing) && !drawing.PluginGuid;

const notChart = (drawing: WireDrawing) => drawingKind(drawing) !== 'chart';

async function fromDevice(context: CommandContext, target: UploadTarget, multiple: boolean) {
  const files = await pickImageFiles(multiple);
  context.engine.focus();
  await sendFilesToEngine(context.engine, files, target);
}

async function askImageUrl(engine: EngineHandle) {
  return openEngineDialog<object, string>(engine, await imageUrlDialog(), {});
}

function onFacts({fact, ...command}: FactsCommandSpec): OfficeCommand {
  return {edits: true, ...command, useCommandState: () => ({enabled: !!useDrawingFacts()[fact]})};
}

const LAYERS: [string, number, MessageDescriptor, ReactNode][] = [
  ['media.bring-to-front', LEVEL.BringToFront, message('Bring to foreground'), <BringToFrontIcon size="sm" />],
  ['media.bring-forward', LEVEL.BringForward, message('Move forward'), <BringForwardIcon size="sm" />],
  ['media.send-backward', LEVEL.BringBackward, message('Move backward'), <SendBackwardIcon size="sm" />],
  ['media.send-to-back', LEVEL.SendToBack, message('Send to background'), <SendToBackIcon size="sm" />],
];

const ALIGNS: [string, number, MessageDescriptor, ReactNode][] = [
  ['media.align-left', SHAPE_ALIGN.Left, message('Align left'), <AlignHorizontalLeftIcon size="sm" />],
  ['media.align-center', SHAPE_ALIGN.Center, message('Align center'), <AlignHorizontalCenterIcon size="sm" />],
  ['media.align-right', SHAPE_ALIGN.Right, message('Align right'), <AlignHorizontalRightIcon size="sm" />],
  ['media.align-top', SHAPE_ALIGN.Top, message('Align top'), <AlignVerticalTopIcon size="sm" />],
  ['media.align-middle', SHAPE_ALIGN.Middle, message('Align middle'), <AlignVerticalCenterIcon size="sm" />],
  ['media.align-bottom', SHAPE_ALIGN.Bottom, message('Align bottom'), <AlignVerticalBottomIcon size="sm" />],
];

const MERGES: [string, string, MessageDescriptor][] = [
  ['media.merge-union', 'unite', message('Union')],
  ['media.merge-combine', 'exclude', message('Combine')],
  ['media.merge-fragment', 'divide', message('Fragment')],
  ['media.merge-intersect', 'intersect', message('Intersect')],
  ['media.merge-subtract', 'subtract', message('Subtract')],
];

export function drawingCommands(target: DrawingCommandTarget) {
  const upstream = target.upstream ?? {};
  const rotatable = target.rotatable ?? notChart;
  const floating = (drawing: WireDrawing) => !target.wrap || drawing.WrappingStyle !== WRAP.Inline;

  const useInsertState = (): CommandState => ({enabled: target.useCanInsert()});

  function onDrawing({when, checkedBy, ...command}: DrawingCommandSpec): OfficeCommand {
    return {
      edits: true,
      ...command,
      useCommandState: () => {
        const drawing = target.useDrawing();
        return {
          enabled: !locked(drawing) && (when ? when(drawing!) : true),
          checked: checkedBy && drawing ? checkedBy(drawing) : undefined,
        };
      },
    };
  }

  async function fromStorage(context: CommandContext, replace: boolean) {
    if (!context.engine.host.files.pick) return;
    const picked = await pickStorageImages(context.engine, replace ? {confirmLabel: message('Replace')} : {multiple: true});
    context.engine.focus();
    if (!picked?.urls.length) return;
    if (replace) void context.engine.client.host('mediaReplaceImageUrl', picked.urls[0], picked.token);
    else void target.insertImages(context, picked.urls, picked.token);
  }

  function armShape(context: CommandContext, preset: string) {
    const {engine} = context;
    target.startShape(context, preset);
    engine.focus();
    const cancel = () => {
      window.removeEventListener('mousedown', cancel, true);
      off();
      target.cancelShape(context);
    };
    const off = engine.store.subscribe('asc_onEndAddShape', () => {
      window.removeEventListener('mousedown', cancel, true);
      off();
    });
    window.setTimeout(() => window.addEventListener('mousedown', cancel, true), 0);
  }

  const useSettingsState = () => ({enabled: !!target.useDrawing()});

  const commands: OfficeCommand[] = [
    {
      id: 'media.image-from-device',
      label: message('Upload from device'),
      icon: <MonitorIcon size="sm" />,
      edits: true,
      upstream: upstream.insertImage ?? 'Toolbar.onInsertImageClick',
      useCommandState: useInsertState,
      run: context => fromDevice(context, {kind: 'insert'}, true),
    },
    {
      id: 'media.image-from-url',
      label: message('Upload from URL'),
      icon: <LinkChainIcon size="sm" />,
      edits: true,
      upstream: upstream.insertImage ?? 'Toolbar.onInsertImageClick',
      useCommandState: useInsertState,
      run: async context => {
        const url = await askImageUrl(context.engine);
        if (url) void target.insertImages(context, [url]);
      },
    },
    branded({
      id: 'media.image-from-storage',
      label: message('Upload from :storage'),
      icon: storageLogo,
      edits: true,
      upstream: 'Toolbar.openImageFromStorage',
      useCommandState: useInsertState,
      run: context => fromStorage(context, false),
    }),
    onDrawing({
      id: 'media.replace-from-device',
      label: message('Upload from device'),
      icon: <MonitorIcon size="sm" />,
      upstream: 'ImageSettings.onImageSelect',
      when: replaceable,
      run: context => fromDevice(context, {kind: 'replace-image'}, false),
    }),
    onDrawing({
      id: 'media.replace-from-url',
      label: message('Upload from URL'),
      icon: <LinkChainIcon size="sm" />,
      upstream: 'ImageSettings.setImageUrl',
      when: replaceable,
      run: async context => {
        const url = await askImageUrl(context.engine);
        if (url) void target.replaceImage(context, url);
      },
    }),
    branded(
      onDrawing({
        id: 'media.replace-from-storage',
        label: message('Upload from :storage'),
        icon: storageLogo,
        upstream: 'ImageSettings.onImageSelect',
        when: replaceable,
        run: context => fromStorage(context, true),
      }),
    ),

    {
      id: 'media.insert-shape',
      label: message('Shape'),
      icon: <CircleSquareIcon size="sm" />,
      edits: true,
      upstream: 'Toolbar.onInsertShape',
      useCommandState: useInsertState,
      run: (context, value) => armShape(context, String(value ?? 'rect')),
    },
    {
      id: 'media.text-box',
      label: message('Text box'),
      icon: <TextBoxIcon size="sm" />,
      edits: true,
      upstream: 'Toolbar.onInsertText',
      useCommandState: useInsertState,
      run: context => armShape(context, 'textRect'),
    },
    {
      id: 'media.insert-text-art',
      label: message('Text art'),
      icon: <TextArtIcon size="sm" />,
      edits: true,
      upstream: 'Toolbar.onInsertTextart',
      useCommandState: useInsertState,
      run: (context, value) => target.insertTextArt(context, Number(value ?? 0)),
    },

    onDrawing({
      id: 'media.actual-size',
      label: message('Actual size'),
      icon: <AspectRatioIcon size="sm" />,
      upstream: 'ImageSettings.setOriginalSize',
      when: drawing => isImage(drawing) && !!drawing.ImageUrl,
      run: ({engine}) => engine.client.host('mediaOriginalSize'),
    }),
    {
      id: 'media.crop',
      label: message('Crop'),
      icon: <CropIcon size="sm" />,
      edits: true,
      upstream: 'ImageSettings.onCrop',
      useCommandState: () => ({
        enabled: useDrawingFacts().canCrop,
        checked: useEngineValue('asc_ChangeCropState', args => !!args[0], false),
      }),
      run: ({engine, call}) => void call(engine.store.get('asc_ChangeCropState')?.[0] ? 'asc_endEditCrop' : 'asc_startEditCrop'),
    },
    onFacts({id: 'media.crop-fill', label: message('Fill'), fact: 'canCrop', upstream: upstream.selectionTools ?? 'ImageSettings.onCropMenu', run: ({call}) => void call('asc_cropFill')}),
    onFacts({id: 'media.crop-fit', label: message('Fit'), fact: 'canCrop', upstream: upstream.selectionTools ?? 'ImageSettings.onCropMenu', run: ({call}) => void call('asc_cropFit')}),
    onDrawing({
      id: 'media.reset-crop',
      label: message('Reset crop'),
      icon: <ReplayIcon size="sm" />,
      upstream: 'ImageSettings.onResetCrop',
      when: drawing => !!drawing.IsCrop,
      run: ({engine}) => target.apply(engine, {ResetCrop: true}),
    }),
    onDrawing({
      id: 'media.crop-to-shape',
      label: message('Crop to shape'),
      upstream: 'ImageSettings.btnChangeShape',
      when: isImage,
      run: (context, value) => target.changeShape(context, String(value)),
    }),
    onDrawing({
      id: 'media.change-shape',
      label: message('Change shape'),
      upstream: 'ShapeSettings.btnChangeShape',
      when: drawing => !!drawing.ShapeProperties,
      run: (context, value) => target.changeShape(context, String(value)),
    }),

    onFacts({
      id: 'media.convert-to-shapes',
      label: message('Convert to shape'),
      icon: <ConvertIcon size="sm" />,
      fact: 'canConvert',
      upstream: upstream.selectionTools ?? 'ImageSettings.btnConvertToShape',
      run: ({call}) => void call('asc_convertImageToShapes'),
    }),
    onFacts({
      id: 'media.edit-points',
      label: message('Edit points'),
      icon: <EditPointsIcon size="sm" />,
      fact: 'canEditPoints',
      upstream: upstream.selectionTools ?? 'ShapeSettings.onBtnEditPoint',
      run: ({call}) => void call('asc_editPointsGeometry'),
    }),
    onFacts({
      id: 'media.edit-object',
      label: message('Edit object'),
      icon: <ImageIcon size="sm" />,
      fact: 'canEditOle',
      upstream: upstream.selectionTools ?? 'ImageSettings.btnEditObject',
      run: ({call}) => void call('asc_editOleTableInFrameEditor'),
    }),

    ...LAYERS.map(([id, level, label, icon]) =>
      onDrawing({
        id,
        label,
        icon,
        upstream: 'DocumentHolder.onImgArrange',
        when: drawing => floating(drawing) || !!drawing.FromGroup,
        run: context => target.arrange(context, level),
      }),
    ),
    onFacts({
      id: 'media.group',
      label: message('Group'),
      icon: <GroupIcon size="sm" />,
      fact: 'canGroup',
      upstream: upstream.selectionTools ?? 'DocumentHolder.onImgGroup',
      run: context => target.group(context, true),
    }),
    onFacts({
      id: 'media.ungroup',
      label: message('Ungroup'),
      icon: <UngroupIcon size="sm" />,
      fact: 'canUngroup',
      upstream: upstream.selectionTools ?? 'DocumentHolder.onImgUnGroup',
      run: context => target.group(context, false),
    }),

    ...ALIGNS.map(([id, value, label, icon]) =>
      onDrawing({id, label, icon, upstream: 'DocumentHolder.onImgAlign', when: floating, run: context => target.align(context, value)}),
    ),
    onDrawing({
      id: 'media.distribute-horizontal',
      label: message('Distribute horizontally'),
      icon: <DistributeHorizontalIcon size="sm" />,
      upstream: 'DocumentHolder.onImgAlign',
      when: floating,
      run: context => target.distribute(context, 'horizontal'),
    }),
    onDrawing({
      id: 'media.distribute-vertical',
      label: message('Distribute vertically'),
      icon: <DistributeVerticalIcon size="sm" />,
      upstream: 'DocumentHolder.onImgAlign',
      when: floating,
      run: context => target.distribute(context, 'vertical'),
    }),

    ...MERGES.map(([id, operation, label]) =>
      onFacts({id, label, fact: 'canMerge', upstream: upstream.selectionTools ?? 'Toolbar.onShapesMerge', run: ({call}) => void call('asc_mergeSelectedShapes', operation)}),
    ),

    onDrawing({
      id: 'media.rotate-right',
      label: message('Rotate 90° clockwise'),
      icon: <RotateRightIcon size="sm" />,
      upstream: upstream.rotate ?? 'ImageSettings.onBtnRotateClick',
      when: rotatable,
      run: ({engine}) => target.apply(engine, {RotAdd: degToRad(90)}),
    }),
    onDrawing({
      id: 'media.rotate-left',
      label: message('Rotate 90° counterclockwise'),
      icon: <RotateLeftIcon size="sm" />,
      upstream: upstream.rotate ?? 'ImageSettings.onBtnRotateClick',
      when: rotatable,
      run: ({engine}) => target.apply(engine, {RotAdd: degToRad(270)}),
    }),
    onDrawing({
      id: 'media.flip-horizontal',
      label: message('Flip horizontally'),
      icon: <FlipHorizontalIcon size="sm" />,
      upstream: upstream.flip ?? 'ImageSettings.onBtnFlipClick',
      when: rotatable,
      run: ({engine}) => target.apply(engine, {FlipHInvert: true}),
    }),
    onDrawing({
      id: 'media.flip-vertical',
      label: message('Flip vertically'),
      icon: <FlipVerticalIcon size="sm" />,
      upstream: upstream.flip ?? 'ImageSettings.onBtnFlipClick',
      when: rotatable,
      run: ({engine}) => target.apply(engine, {FlipVInvert: true}),
    }),

    {
      id: 'media.settings',
      label: target.settingsLabel,
      icon: <TuneIcon size="sm" />,
      edits: true,
      upstream: 'RightMenu.imageSettings',
      useCommandState: useSettingsState,
      run: ({engine, open}) => {
        const kind = drawingKind(target.current(engine));
        if (kind) open(`panel:${kind}`);
      },
    },
    {
      id: 'media.panel',
      label: target.settingsLabel,
      icon: <TuneIcon size="sm" />,
      upstream: 'RightMenu.textArtSettings',
      useCommandState: useSettingsState,
      run: ({open}, panel) => open(`panel:${String(panel)}`),
    },
  ];

  return {commands, onDrawing, useInsertState};
}
