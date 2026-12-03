import {ReactNode, useEffect, useMemo, useRef, useState} from 'react';
import clsx from 'clsx';
import {Button, Checkbox, ComboBox, Dialog, DialogBody, DialogHeader, DialogTrigger, Menu, MenuItem, MenuTrigger, openDialog, Option, type PrimitiveValue, Select, TextField, Tooltip, useDialogContext} from '../../../../ui';
import {message, Trans, useLocale, useTrans} from '../../../../i18n';
import {ColorPicker} from '../../../../shell/color/color-picker';
import {BoldIcon, ItalicIcon, StrikethroughIcon, UnderlineIcon} from '@drime-docs/icons';
import {useEngine, useEngineValue} from '../../../../engine/engine-context';
import {OfficePopoverSurface} from '../../../../shell/toolbar/office-popover-surface';
import {hexToRgb, rgbToHex} from '../page-setup';
import {Choice, DialogActions, SectionTitle} from '../ui';

const WATERMARK_TYPE = {none: 0, text: 1, image: 2} as const;

const WATERMARK_TEXTS: {code: string; lcid: number; name: string; texts: string[]}[] = [
  {code: 'en', lcid: 9, name: 'English', texts: ['ASAP', 'CONFIDENTIAL', 'COPY', 'DO NOT COPY', 'DRAFT', 'ORIGINAL', 'PERSONAL', 'SAMPLE', 'TOP SECRET', 'URGENT']},
  {code: 'ru', lcid: 25, name: 'Русский', texts: ['ДЛЯ СЛУЖЕБНОГО ПОЛЬЗОВАНИЯ', 'ДСП', 'КОПИРОВАТЬ НЕ РАЗРЕШАЕТСЯ', 'КОПИЯ', 'ЛИЧНОЕ', 'ОБРАЗЕЦ', 'ОРИГИНАЛ', 'СЕКРЕТНО', 'СОВ. СЕКРЕТНО', 'СОВЕРШЕННО СЕКРЕТНО', 'СРОЧНО', 'ЧЕРНОВИК']},
  {code: 'de', lcid: 7, name: 'Deutsch', texts: ['BEISPIEL', 'DRINGEND', 'ENTWURF', 'KOPIE', 'NICHT KOPIEREN', 'ORIGINAL', 'PERSÖNLICH', 'STRENG VERTRAULICH', 'VERTRAULICH']},
  {code: 'es', lcid: 10, name: 'Español', texts: ['BORRADOR', 'CONFIDENCIAL', 'COPIA', 'EJEMPLO', 'NO COPIAR', 'ORIGINAL', 'PERSONAL', 'PRIORITARIO', 'ULTRASECRETO', 'URGENTE']},
  {code: 'fr', lcid: 12, name: 'Français', texts: ['BROUILLON', 'CONFID', 'COPIE', 'DOCUMENT INTERNE', 'EXEMPLE', 'HAUTEMENT CONFIDENTIEL', 'IMPORTANT', 'NE PAS DIFFUSER', 'NE PAS DISTRIB', 'NE PAS DUPLIQUER', 'ORIG', 'PERSONNEL', 'SPECIMEN', 'TRÈS URGENT', 'URGENT']},
  {code: 'it', lcid: 16, name: 'Italiano', texts: ['IL PRIMA POSSIBILE', 'RISERVATO', 'COPIA', 'NON COPIARE', 'BOZZA', 'ORIGINALE', 'PRIVATO', 'CAMPIONE', 'SEGRETISSIMO', 'URGENTE']},
  {code: 'zh', lcid: 4, name: '中文', texts: ['尽快', '机密', '副本', '不要复制', '草稿', '原始', '个人', '示例', '最高机密', '紧急']},
  {code: 'ja', lcid: 17, name: '日本語', texts: ['至急', '秘密', 'コピー', 'コピー禁止', '下書き', 'オリジナル', '個人用', 'サンプル', '極秘', '緊急']},
  {code: 'ar', lcid: 1, name: 'العربية', texts: ['بأسرع وقت ممكن', 'سري', 'انسخ', 'لا تنسخ', 'مسودة', 'أصلي', 'شخصي', 'عينة', 'سري للغاية', 'عاجل']},
];

const WATERMARK_FONT_SIZES = [36, 40, 44, 48, 54, 60, 66, 72, 80, 90, 96, 105, 120, 144];
const WATERMARK_SCALES = [500, 200, 150, 100, 50];

const IMAGE_EVENT = 'docs:watermarkImage';
const AUTO_COLOR_HEX = '#000000';
const DEFAULT_COLOR = '#c0c0c0';

interface TextPr {
  lang: number | null;
  fontName: string | null;
  fontSize: number | null;
  bold: boolean;
  italic: boolean;
  underline: boolean;
  strikeout: boolean;
  color: {auto: boolean; r: number; g: number; b: number} | null;
}

export interface WatermarkProps {
  type: number;
  text: string | null;
  opacity: number | null;
  isDiagonal: boolean;
  scale: number;
  hasImage: boolean;
  preview: string | null;
  textPr: TextPr | null;
}

function ToggleButton({active, label, disabled, onClick, children}: {active: boolean; label: ReactNode; disabled: boolean; onClick: () => void; children: ReactNode}) {
  return (
    <Tooltip label={label}>
      <button
        type="button"
        aria-pressed={active}
        disabled={disabled}
        className={clsx('docs-press flex h-36 w-36 flex-shrink-0 items-center justify-center rounded-lg text-main disabled:opacity-40', active ? 'bg-selected' : 'enabled:hover:bg-hover')}
        onClick={onClick}
      >
        {children}
      </button>
    </Tooltip>
  );
}

function languageEntry(code: string | undefined) {
  const short = code?.split(/[-_]/)[0];
  return WATERMARK_TEXTS.find(entry => entry.code === short) ?? WATERMARK_TEXTS[0];
}

const FONT_LIMIT = 200;

export function WatermarkDialog({watermark}: {watermark: WatermarkProps}) {
  const {close} = useDialogContext();
  const engine = useEngine();
  const {trans} = useTrans();
  const localeCode = useLocale();
  const textPr = watermark.textPr;

  const [type, setType] = useState(watermark.type);
  const initialLang = textPr?.lang != null ? WATERMARK_TEXTS.find(entry => entry.lcid === textPr.lang)?.code : undefined;
  const [lang, setLang] = useState(languageEntry(initialLang ?? localeCode).code);
  const [text, setText] = useState(watermark.text ?? languageEntry(initialLang ?? localeCode).texts[0]);
  const [fontName, setFontName] = useState(textPr?.fontName || 'Arial');
  const [fontSearch, setFontSearch] = useState('');
  const [fontSize, setFontSize] = useState(textPr?.fontSize != null && textPr.fontSize > 0 ? String(textPr.fontSize) : trans(message('Auto')));
  const [bold, setBold] = useState(!!textPr?.bold);
  const [italic, setItalic] = useState(!!textPr?.italic);
  const [underline, setUnderline] = useState(!!textPr?.underline);
  const [strikeout, setStrikeout] = useState(!!textPr?.strikeout);
  const [color, setColor] = useState(() => {
    if (!textPr?.color || textPr.color.auto) return textPr?.color?.auto ? AUTO_COLOR_HEX : DEFAULT_COLOR;
    return rgbToHex([textPr.color.r, textPr.color.g, textPr.color.b]);
  });
  const [autoColor, setAutoColor] = useState(!!textPr?.color?.auto);
  const [transparent, setTransparent] = useState(watermark.type === WATERMARK_TYPE.text ? (watermark.opacity ?? 255) < 255 : true);
  const [diagonal, setDiagonal] = useState(watermark.type === WATERMARK_TYPE.text ? watermark.isDiagonal : true);
  const [scale, setScale] = useState(watermark.type === WATERMARK_TYPE.image && watermark.scale > 0 ? `${Math.round(watermark.scale * 100)}%` : trans(message('Auto')));
  const [imageLoaded, setImageLoaded] = useState(watermark.hasImage);
  const [preview, setPreview] = useState<string | null>(watermark.preview);
  const [colorOpen, setColorOpen] = useState(false);
  const colorTrigger = useRef<HTMLButtonElement>(null);
  const fileInput = useRef<HTMLInputElement>(null);

  const catalogue = useEngineValue<{name: string}[] | null>('docs:home:fonts', args => (args[0] as {list?: {name: string}[]} | undefined)?.list ?? null, null);
  const fonts = useMemo(() => {
    const all = [...new Set((catalogue ?? []).map(font => font.name))].sort((a, b) => a.localeCompare(b));
    const search = fontSearch.trim().toLowerCase();
    const filtered = search ? all.filter(name => name.toLowerCase().includes(search)) : all;
    const list = filtered.slice(0, FONT_LIMIT);
    if (!list.includes(fontName)) list.unshift(fontName);
    return list;
  }, [catalogue, fontSearch, fontName]);

  useEffect(() => {
    const onImage = () => {
      const payload = engine.store.get(IMAGE_EVENT)?.[0] as {preview?: string | null} | undefined;
      setImageLoaded(true);
      setPreview(payload?.preview ?? null);
    };
    return engine.store.subscribe(IMAGE_EVENT, onImage);
  }, [engine]);

  const texts = useMemo(() => WATERMARK_TEXTS.find(entry => entry.code === lang)?.texts ?? [], [lang]);
  const textDisabled = type !== WATERMARK_TYPE.text;
  const imageDisabled = type !== WATERMARK_TYPE.image;

  const chooseLanguage = (code: string) => {
    setLang(code);
    const entry = WATERMARK_TEXTS.find(item => item.code === code);
    if (entry?.texts.length) setText(entry.texts[0]);
  };

  const pickFile = (file: File) => {
    const reader = new FileReader();
    reader.onload = () => void engine.client.host('layoutWatermarkImage', reader.result);
    reader.readAsDataURL(file);
  };

  const pickUrl = async () => {
    const url = (await openDialog(ImageUrlDialog, {})) as string | undefined;
    const clean = url?.replace(/ /g, '');
    if (clean) void engine.client.host('layoutWatermarkImage', clean);
  };

  const confirm = () => {
    const numericSize = parseInt(fontSize, 10);
    const numericScale = parseInt(scale, 10);
    const entry = WATERMARK_TEXTS.find(item => item.code === lang) ?? WATERMARK_TEXTS[0];
    const [r, g, b] = hexToRgb(color);
    close({
      type,
      text,
      diagonal,
      transparent,
      fontSize: Number.isNaN(numericSize) ? -1 : numericSize,
      fontName,
      bold,
      italic,
      underline,
      strikeout,
      lang: entry.lcid,
      color: autoColor ? null : {r, g, b},
      scale: Number.isNaN(numericScale) ? -1 : numericScale,
    });
  };

  return (
    <Dialog size="lg">
      <DialogHeader>
        <Trans message="Watermark" />
      </DialogHeader>
      <DialogBody>
        <div className="flex flex-col gap-14">
          <Choice name="watermark-type" checked={type === WATERMARK_TYPE.none} onSelect={() => setType(WATERMARK_TYPE.none)}>
            <Trans message="None" />
          </Choice>

          <div className="flex flex-col gap-10">
            <Choice name="watermark-type" checked={type === WATERMARK_TYPE.text} onSelect={() => setType(WATERMARK_TYPE.text)}>
              <Trans message="Text watermark" />
            </Choice>
            <div className="flex flex-col gap-10 pl-26">
              <div className="grid grid-cols-2 gap-8 max-md:grid-cols-1">
                <Select label={<Trans message="Language" />} disabled={textDisabled} selectedValue={lang} onSelectionChange={(value: PrimitiveValue) => chooseLanguage(String(value))}>
                  {WATERMARK_TEXTS.map(entry => (
                    <Option key={entry.code} value={entry.code}>
                      {entry.name}
                    </Option>
                  ))}
                </Select>
                <ComboBox
                  label={<Trans message="Text" />}
                  allowCustomValue
                  disabled={textDisabled}
                  inputValue={text}
                  onInputValueChange={setText}
                  onItemSelected={value => setText(String(value))}
                >
                  {texts.map(entry => (
                    <Option key={entry} value={entry}>
                      {entry}
                    </Option>
                  ))}
                </ComboBox>
              </div>
              <div className="grid grid-cols-[1fr_96px] gap-8">
                <Select
                  label={<Trans message="Font" />}
                  showSearchField
                  disabled={textDisabled}
                  selectedValue={fontName}
                  inputValue={fontSearch}
                  onInputValueChange={setFontSearch}
                  onSelectionChange={(value: PrimitiveValue) => {
                    setFontName(String(value));
                    setFontSearch('');
                  }}
                >
                  {fonts.map(name => (
                    <Option key={name} value={name}>
                      {name}
                    </Option>
                  ))}
                </Select>
                <ComboBox
                  label={<Trans message="Size" />}
                  allowCustomValue
                  disabled={textDisabled}
                  inputValue={fontSize}
                  onInputValueChange={setFontSize}
                  onItemSelected={value => setFontSize(String(value))}
                >
                  {[trans(message('Auto')), ...WATERMARK_FONT_SIZES.map(String)].map(entry => (
                    <Option key={entry} value={entry}>
                      {entry}
                    </Option>
                  ))}
                </ComboBox>
              </div>
              <div className="flex flex-wrap items-center gap-4">
                <DialogTrigger type="popover" placement="bottom-start" offset={6} isOpen={colorOpen} onOpenChange={setColorOpen} triggerRef={colorTrigger}>
                  <Tooltip ref={colorTrigger} label={<Trans message="Text color" />} isDisabled={colorOpen}>
                    <button
                      type="button"
                      disabled={textDisabled}
                      className="docs-press flex h-36 w-36 items-center justify-center rounded-lg enabled:hover:bg-hover disabled:opacity-40"
                      onClick={() => setColorOpen(value => !value)}
                    >
                      <span className="h-20 w-20 rounded-md border border-divider" style={{backgroundColor: autoColor ? AUTO_COLOR_HEX : color}} />
                    </button>
                  </Tooltip>
                  <OfficePopoverSurface>
                    <ColorPicker
                      value={autoColor ? null : color}
                      empty={[{kind: 'auto', label: <Trans message="Automatic" />, active: autoColor, onPick: () => setAutoColor(true)}]}
                      title={<Trans message="Text color" />}
                      onChange={hex => {
                        setColor(hex);
                        setAutoColor(false);
                      }}
                      onDone={() => setColorOpen(false)}
                    />
                  </OfficePopoverSurface>
                </DialogTrigger>
                <ToggleButton active={bold} disabled={textDisabled} label={<Trans message="Bold" />} onClick={() => setBold(!bold)}>
                  <BoldIcon size="sm" />
                </ToggleButton>
                <ToggleButton active={italic} disabled={textDisabled} label={<Trans message="Italic" />} onClick={() => setItalic(!italic)}>
                  <ItalicIcon size="sm" />
                </ToggleButton>
                <ToggleButton active={underline} disabled={textDisabled} label={<Trans message="Underline" />} onClick={() => setUnderline(!underline)}>
                  <UnderlineIcon size="sm" />
                </ToggleButton>
                <ToggleButton active={strikeout} disabled={textDisabled} label={<Trans message="Strikethrough" />} onClick={() => setStrikeout(!strikeout)}>
                  <StrikethroughIcon size="sm" />
                </ToggleButton>
              </div>
              <Checkbox checked={transparent} disabled={textDisabled} onChange={event => setTransparent(event.target.checked)}>
                <Trans message="Semitransparent" />
              </Checkbox>
              <div className="flex items-center gap-16">
                <SectionTitle>
                  <Trans message="Layout" />
                </SectionTitle>
                <Choice name="watermark-layout" disabled={textDisabled} checked={diagonal} onSelect={() => setDiagonal(true)}>
                  <Trans message="Diagonal" />
                </Choice>
                <Choice name="watermark-layout" disabled={textDisabled} checked={!diagonal} onSelect={() => setDiagonal(false)}>
                  <Trans message="Horizontal" />
                </Choice>
              </div>
            </div>
          </div>

          <div className="flex flex-col gap-10">
            <Choice name="watermark-type" checked={type === WATERMARK_TYPE.image} onSelect={() => setType(WATERMARK_TYPE.image)}>
              <Trans message="Image watermark" />
            </Choice>
            <div className="flex gap-12 pl-26">
              <div className="flex w-[180px] flex-shrink-0 flex-col gap-8">
                <input
                  ref={fileInput}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={event => {
                    const file = event.target.files?.[0];
                    if (file) pickFile(file);
                    event.target.value = '';
                  }}
                />
                <MenuTrigger
                  onItemSelected={value => {
                    if (value === 'file') fileInput.current?.click();
                    if (value === 'url') void pickUrl();
                  }}
                >
                  <Button variant="outline" disabled={imageDisabled}>
                    <Trans message="Select image" />
                  </Button>
                  <Menu>
                    <MenuItem value="file">
                      <Trans message="From file" />
                    </MenuItem>
                    <MenuItem value="url">
                      <Trans message="From URL" />
                    </MenuItem>
                  </Menu>
                </MenuTrigger>
                <ComboBox
                  label={<Trans message="Scale" />}
                  allowCustomValue
                  disabled={imageDisabled}
                  inputValue={scale}
                  onInputValueChange={setScale}
                  onItemSelected={value => setScale(String(value))}
                >
                  {[trans(message('Auto')), ...WATERMARK_SCALES.map(value => `${value}%`)].map(entry => (
                    <Option key={entry} value={entry}>
                      {entry}
                    </Option>
                  ))}
                </ComboBox>
              </div>
              <div className="flex h-[132px] w-[132px] flex-shrink-0 items-center justify-center overflow-hidden rounded-xl bg-alt">
                {preview ? (
                  <img src={preview} alt="" className="max-h-full max-w-full" />
                ) : (
                  <span className="px-10 text-center text-xs text-muted">
                    <Trans message="No image selected" />
                  </span>
                )}
              </div>
            </div>
          </div>
        </div>
      </DialogBody>
      <DialogActions onConfirm={confirm} disabled={type === WATERMARK_TYPE.image && !imageLoaded} />
    </Dialog>
  );
}

function ImageUrlDialog() {
  const {close} = useDialogContext();
  const [url, setUrl] = useState('');
  const valid = /^https?:\/\/\S+$/i.test(url.trim());
  return (
    <Dialog size="sm">
      <DialogHeader>
        <Trans message="Image from URL" />
      </DialogHeader>
      <DialogBody>
        <TextField
          label={<Trans message="Image URL" />}
          value={url}
          autoFocus
          autoComplete="off"
          onChange={event => setUrl(event.target.value)}
          onKeyDown={event => {
            if (event.key === 'Enter' && valid) close(url.trim());
          }}
        />
      </DialogBody>
      <DialogActions disabled={!valid} onConfirm={() => close(url.trim())} />
    </Dialog>
  );
}
