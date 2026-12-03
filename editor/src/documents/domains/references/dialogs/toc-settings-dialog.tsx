import {useEffect, useMemo, useRef, useState} from 'react';
import {message, Trans, useTrans} from '../../../../i18n';
import {Checkbox, Option, type PrimitiveValue, Radio, Select, TextField, useDialogContext} from '../../../../ui';
import {useEngine} from '../../../../engine/engine-context';
import {TabLeader, TocStyle, TofStyle} from '../asc';
import {TabPane} from '../../../../shell/engine-dialog';
import {CancelButton, Label, NumberInput, PrimaryButton, readCustomLabels, RefsDialog, useDebounced} from '../ui';

export type TocKind = 'toc' | 'tof';

interface PlainToc {
  hyperlink: boolean | null;
  stylesType: number | null;
  showPages: boolean | null;
  rightTab: boolean | null;
  leader: number | undefined;
  outlineStart: number;
  outlineEnd: number;
  styles: {name: string; level: number}[];
  caption?: string | null;
  includeLabel?: boolean | null;
}

export interface TocSettingsData {
  props: PlainToc | null;
  styles: {name: string; displayName: string; headerLevel?: number}[];
}

interface StyleRow {
  name: string;
  displayName: string;
  headerLevel: number;
  checked: boolean;
  value: number | '';
}

const ALL_LEVELS = 9;

const LEADERS: [number, string][] = [
  [TabLeader.None, ''],
  [TabLeader.Dot, '....................'],
  [TabLeader.Hyphen, '-----------------'],
  [TabLeader.Underscore, '__________'],
];

const TOC_STYLES = [
  [TocStyle.Current, message('Current')],
  [TocStyle.Simple, message('Simple')],
  [TocStyle.Web, message('Online')],
  [TocStyle.Standard, message('Standard')],
  [TocStyle.Modern, message('Modern')],
  [TocStyle.Classic, message('Classic')],
] as const;

const TOF_STYLES = [
  [TofStyle.Current, message('Current')],
  [TofStyle.Simple, message('Simple')],
  [TofStyle.Web, message('Online')],
  [TofStyle.Classic, message('Classic')],
  [TofStyle.Distinctive, message('Distinctive')],
  [TofStyle.Centered, message('Centered')],
  [TofStyle.Formal, message('Formal')],
] as const;

const byDisplay = (a: {displayName: string}, b: {displayName: string}) =>
  a.displayName.toLocaleLowerCase().localeCompare(b.displayName.toLocaleLowerCase());

function initialStyleRows(data: TocSettingsData) {
  const rows: StyleRow[] = data.styles.map(style => ({
    name: style.name,
    displayName: style.displayName,
    headerLevel: style.headerLevel ?? -1,
    checked: false,
    value: '',
  }));
  const props = data.props;
  let levels = 3;
  let useStyles = false;
  if (props) {
    let start = props.outlineStart;
    let end = props.outlineEnd;
    if ((start < 0 || end < 0) && props.styles.length < 1) {
      start = 1;
      end = 9;
    }
    let disableOutlines = false;
    props.styles.forEach(style => {
      const row = rows.find(item => item.name === style.name);
      if (row) {
        row.checked = true;
        row.value = style.level;
        if (row.headerLevel !== style.level) disableOutlines = true;
      } else {
        rows.push({name: style.name, displayName: style.name, headerLevel: -1, checked: true, value: style.level});
        disableOutlines = true;
      }
    });
    if (start > 0 && end > 0) {
      for (let level = start; level <= end; level++) {
        const row = rows.find(item => item.headerLevel === level);
        if (row) {
          row.checked = true;
          row.value = level;
        }
      }
    }
    const derived = deriveRange(rows);
    if (derived.outlineEnd > 0) levels = derived.outlineEnd;
    useStyles = disableOutlines || derived.outlineStart > 1 || derived.outlineStart < 0;
    if (start < 1 && props.styles.length < 1) useStyles = false;
  } else {
    levels = ALL_LEVELS;
    for (let level = 1; level <= ALL_LEVELS; level++) {
      const row = rows.find(item => item.headerLevel === level);
      if (row) {
        row.checked = true;
        row.value = level;
      }
    }
  }
  return {rows: rows.sort(byDisplay), levels, useStyles};
}

function deriveRange(rows: StyleRow[]) {
  let start = -1;
  let end = -1;
  let emptyIndex = -1;
  for (let i = 0; i < 9; i++) {
    const row = rows.find(item => item.headerLevel === i + 1);
    if (!row) continue;
    if (row.headerLevel === row.value) {
      if (emptyIndex < 1) {
        if (start < 1) start = row.value as number;
        end = row.value as number;
      } else {
        return {outlineStart: -1, outlineEnd: -1, ok: false};
      }
    } else if (!row.checked) {
      if (start > 0) emptyIndex = i + 1;
    } else {
      return {outlineStart: -1, outlineEnd: -1, ok: false};
    }
  }
  if (start < 0 && end < 0 && !rows.some(row => row.checked)) {
    return {outlineStart: 1, outlineEnd: 9, ok: true};
  }
  return {outlineStart: start, outlineEnd: end, ok: true};
}

export function TocSettingsDialog({kind, data}: {kind: TocKind; data: TocSettingsData}) {
  const engine = useEngine();
  const {close} = useDialogContext();
  const {trans} = useTrans();
  const isFigures = kind === 'tof';
  const props = data.props;

  const [hyperlink, setHyperlink] = useState(props?.hyperlink ?? true);
  const [showPages, setShowPages] = useState(props?.showPages ?? true);
  const [rightTab, setRightTab] = useState(props?.rightTab ?? true);
  const [leader, setLeader] = useState<number>(props?.leader ?? TabLeader.Dot);
  const [stylesType, setStylesType] = useState<number>(props?.stylesType ?? (isFigures ? TofStyle.Current : TocStyle.Current));

  const initial = useMemo(() => (isFigures ? null : initialStyleRows(data)), [data, isFigures]);
  const [mode, setMode] = useState<'levels' | 'styles'>(initial?.useStyles ? 'styles' : 'levels');
  const [levels, setLevels] = useState(initial?.levels ?? 3);
  const [rows, setRows] = useState<StyleRow[]>(initial?.rows ?? []);

  const captionOptions = useMemo(() => {
    const base = [trans(message('Equation')), trans(message('Figure')), trans(message('Table'))];
    return [...readCustomLabels(), ...base].sort((a, b) => a.toLowerCase().localeCompare(b.toLowerCase()));
  }, [trans]);
  const [fromCaption, setFromCaption] = useState(props ? !!props.caption : true);
  const [caption, setCaption] = useState<string | null>(props?.caption ?? trans(message('Figure')));
  const figureStyles = useMemo(() => (isFigures ? [...data.styles].sort(byDisplay) : []), [data.styles, isFigures]);
  const [figureStyle, setFigureStyle] = useState(props?.styles?.[0]?.name ?? figureStyles[0]?.name ?? '');
  const [includeLabel, setIncludeLabel] = useState(props?.includeLabel ?? true);

  const centered = isFigures && stylesType === TofStyle.Centered;
  const alignDisabled = !showPages || centered;
  const leaderDisabled = !showPages || !rightTab || centered;

  const input = useMemo(() => {
    const common = {kind, hyperlink, showPages, rightTab: rightTab && !centered, leader, stylesType};
    if (isFigures) return {...common, fromCaption, caption, style: figureStyle, includeLabel};
    if (mode === 'levels') return {...common, styles: [], outlineStart: 1, outlineEnd: levels};
    const derived = deriveRange(rows);
    return {
      ...common,
      styles: rows.filter(row => row.checked && row.value !== '').map(row => ({name: row.name, level: row.value})),
      outlineStart: derived.outlineStart,
      outlineEnd: derived.outlineEnd,
    };
  }, [kind, hyperlink, showPages, rightTab, centered, leader, stylesType, isFigures, fromCaption, caption, figureStyle, includeLabel, mode, levels, rows]);

  const [preview, setPreview] = useState<string | null>(null);
  const previewInput = useDebounced(input, 120);
  const generation = useRef(0);
  useEffect(() => {
    const current = ++generation.current;
    void engine.client.host<{url: string} | null>('refsTocPreview', kind, previewInput).then(result => {
      if (current === generation.current) setPreview(result?.url ?? null);
    });
  }, [engine, kind, previewInput]);

  useEffect(() => {
    return () => void engine.client.host('refsTocPreviewDispose', kind).catch(() => {});
  }, [engine, kind]);

  const okDisabled = isFigures && (fromCaption ? caption === null : figureStyles.length < 1);

  const apply = async () => {
    await engine.client.host('refsTocApply', kind, input);
    close(true);
  };

  const setRowLevel = (name: string, text: string) => {
    const digit = text.replace(/[^1-9]/g, '').slice(-1);
    setRows(all => all.map(row => (row.name === name ? {...row, checked: digit !== '', value: digit === '' ? '' : Number(digit)} : row)));
  };

  const switchMode = (next: 'levels' | 'styles') => {
    setMode(next);
    if (next === 'styles') {
      setRows(all =>
        all.map(row => (row.headerLevel >= 1 && row.headerLevel <= levels ? {...row, checked: true, value: row.headerLevel} : {...row, checked: false, value: ''})),
      );
    } else {
      const derived = deriveRange(rows);
      if (derived.outlineEnd > 0) setLevels(derived.outlineEnd);
    }
  };

  return (
    <RefsDialog
      title={isFigures ? message('Table of figures') : message('Table of contents')}
      size="lg"
      footer={
        <>
          <CancelButton />
          <PrimaryButton label={message('OK')} onClick={apply} disabled={okDisabled} />
        </>
      }
    >
      <div className="grid grid-cols-2 gap-20">
        <div className="flex min-w-0 flex-col gap-10">
          <Checkbox checked={showPages} onChange={event => setShowPages(event.target.checked)}>
            <Trans message="Show page numbers" />
          </Checkbox>
          <Checkbox checked={rightTab && !centered} disabled={alignDisabled} onChange={event => setRightTab(event.target.checked)}>
            <Trans message="Right-align page numbers" />
          </Checkbox>
          <Select
            label={<Trans message="Leader" />}
            disabled={leaderDisabled}
            selectedValue={leader}
            onSelectionChange={(value: PrimitiveValue) => setLeader(Number(value))}
          >
            {LEADERS.map(([value, text]) => (
              <Option key={value} value={value}>
                {text || <Trans message="None" />}
              </Option>
            ))}
          </Select>
          <Checkbox checked={hyperlink} onChange={event => setHyperlink(event.target.checked)}>
            {isFigures ? <Trans message="Format table of figures as links" /> : <Trans message="Format table of contents as links" />}
          </Checkbox>

          {isFigures ? (
            <div className="flex flex-col gap-8">
              <Label>
                <Trans message="Build table of figures from" />
              </Label>
              <Radio name="tof-build" value="caption" checked={fromCaption} onChange={() => setFromCaption(true)}>
                <Trans message="Caption" />
              </Radio>
              <Radio name="tof-build" value="style" checked={!fromCaption} onChange={() => setFromCaption(false)}>
                <Trans message="Style" />
              </Radio>
              {fromCaption ? (
                <Select
                  aria-label={trans(message('Caption'))}
                  selectedValue={caption ?? ''}
                  onSelectionChange={(value: PrimitiveValue) => setCaption(value === '' ? null : String(value))}
                >
                  <Option value="">
                    <Trans message="None" />
                  </Option>
                  {captionOptions.map(option => (
                    <Option key={option} value={option}>
                      {option}
                    </Option>
                  ))}
                </Select>
              ) : (
                <Select aria-label={trans(message('Style'))} selectedValue={figureStyle} onSelectionChange={(value: PrimitiveValue) => setFigureStyle(String(value))}>
                  {figureStyles.map(style => (
                    <Option key={style.name} value={style.name}>
                      {style.displayName}
                    </Option>
                  ))}
                </Select>
              )}
              <Checkbox checked={!!includeLabel} onChange={event => setIncludeLabel(event.target.checked)}>
                <Trans message="Include label and number" />
              </Checkbox>
            </div>
          ) : (
            <div className="flex flex-col gap-8">
              <Label>
                <Trans message="Build table of contents from" />
              </Label>
              <Radio name="toc-build" value="levels" checked={mode === 'levels'} onChange={() => switchMode('levels')}>
                <Trans message="Outline levels" />
              </Radio>
              <Radio name="toc-build" value="styles" checked={mode === 'styles'} onChange={() => switchMode('styles')}>
                <Trans message="Selected styles" />
              </Radio>
              <div className="grid">
                <TabPane active={mode === 'levels'}>
                  <NumberInput label={<Trans message="Levels" />} value={levels} min={1} max={9} onChange={setLevels} />
                </TabPane>
                <TabPane active={mode !== 'levels'}>
                <div className="docs-scrollbar h-[176px] overflow-y-auto rounded-lg bg-chip p-8">
                  <div className="flex items-center justify-between px-4 pb-4 text-xs font-medium text-muted">
                    <Trans message="Style" />
                    <Trans message="Level" />
                  </div>
                  {rows.map(row => (
                    <div key={row.name} className="flex items-center justify-between gap-8 px-4 py-[3px]">
                      <span className={`min-w-0 truncate text-sm ${row.checked ? 'font-medium' : ''}`}>{row.displayName}</span>
                      <TextField
                        size="xs"
                        className="w-[46px] flex-shrink-0"
                        inputClassName="text-right"
                        aria-label={row.displayName}
                        value={row.value === '' ? '' : String(row.value)}
                        onChange={event => setRowLevel(row.name, event.target.value)}
                      />
                    </div>
                  ))}
                </div>
                </TabPane>
              </div>
            </div>
          )}
        </div>
        <div className="flex min-w-0 flex-col gap-10">
          <div className="docs-scrollbar h-[182px] overflow-y-auto rounded-lg bg-white p-4">
            {preview && <img src={preview} alt="" className="block max-w-full" />}
          </div>
          <Select
            label={<Trans message="Styles" />}
            selectedValue={stylesType}
            onSelectionChange={(value: PrimitiveValue) => {
              const next = Number(value);
              setStylesType(next);
              if (isFigures) setRightTab(next !== TofStyle.Centered);
            }}
          >
            {(isFigures ? TOF_STYLES : TOC_STYLES).map(([value, label]) => (
              <Option key={value} value={value}>
                <Trans {...label} />
              </Option>
            ))}
          </Select>
        </div>
      </div>
    </RefsDialog>
  );
}
