import {useEffect, useMemo, useRef, useState} from 'react';
import {Button, Checkbox, Option, type PrimitiveValue, Select, TextField, useDialogContext} from '../../../../ui';
import {message, Trans, useTrans} from '../../../../i18n';
import {useEngine} from '../../../../engine/engine-context';
import {openEngineDialog} from '../../../../shell/engine-dialog';
import {NUM_FORMAT, NUMBER_SAMPLES} from '../../layout/number-formats';
import {ObjectType} from '../asc';
import {CancelButton, PrimaryButton, readCustomLabels, RefsDialog, writeCustomLabels} from '../ui';

interface Remembered {
  label?: string;
  before?: boolean;
  exclude?: boolean;
  format?: number;
  chapter?: boolean;
  headingLevel?: number;
  separator?: string;
}

const remembered: Remembered = {};

const SEPARATORS: [string, ReturnType<typeof message>][] = [
  ['-', message('hyphen')],
  ['.', message('period')],
  [':', message('colon')],
  ['—', message('em dash')],
  ['–', message('en dash')],
];

export function CaptionDialog({objectType}: {objectType: number | null}) {
  const engine = useEngine();
  const {close} = useDialogContext();
  const {trans} = useTrans();

  const base = useMemo(() => [trans(message('Equation')), trans(message('Figure')), trans(message('Table'))], [trans]);
  const [custom, setCustom] = useState<string[]>(readCustomLabels);
  const labels = useMemo(() => [...custom, ...base], [custom, base]);

  const defaultLabel = objectType === ObjectType.Math ? base[0] : objectType === ObjectType.Image ? base[1] : base[2];
  const [label, setLabel] = useState(remembered.label && [...custom, ...base].includes(remembered.label) ? remembered.label : defaultLabel);
  const [before, setBefore] = useState(remembered.before ?? false);
  const [exclude, setExclude] = useState(remembered.exclude ?? false);
  const [format, setFormat] = useState<number>(remembered.format ?? NUM_FORMAT.decimal);
  const [chapter, setChapter] = useState(remembered.chapter ?? false);
  const [headingLevel, setHeadingLevel] = useState(remembered.headingLevel ?? 0);
  const [separator, setSeparator] = useState(remembered.separator ?? '-');

  const input = useMemo(() => ({before, label, exclude, format, chapter, headingLevel, separator}), [before, label, exclude, format, chapter, headingLevel, separator]);

  const [prefix, setPrefix] = useState('');
  const [additional, setAdditional] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let cancelled = false;
    void engine.client.host<string>('refsCaptionName', input).then(name => {
      if (!cancelled) setPrefix(name ?? '');
    });
    return () => {
      cancelled = true;
    };
  }, [engine, input]);

  const clampCaret = () => {
    const el = inputRef.current;
    if (el && (el.selectionStart ?? 0) < prefix.length) el.selectionStart = prefix.length;
  };

  const addLabel = async () => {
    const created = await openEngineDialog<{}, string>(engine, AddLabelDialog, {});
    if (!created) return;
    if (labels.includes(created)) {
      setLabel(created);
      return;
    }
    const next = [created, ...custom];
    setCustom(next);
    writeCustomLabels(next);
    setLabel(created);
  };

  const removeLabel = () => {
    const next = custom.filter(item => item !== label);
    setCustom(next);
    writeCustomLabels(next);
    setLabel(base[0]);
  };

  const apply = async () => {
    Object.assign(remembered, {label, before, exclude, format, chapter, headingLevel, separator});
    await engine.client.host('refsCaptionInsert', {...input, additional});
    close(true);
  };

  const headings = useMemo(() => Array.from({length: 9}, (_, level) => level), []);

  return (
    <RefsDialog
      title={message('Insert caption')}
      size="md"
      footer={
        <>
          <CancelButton />
          <PrimaryButton label={message('Insert')} onClick={apply} />
        </>
      }
      bodyClassName="flex flex-col gap-14"
    >
      <TextField
        autoFocus
        inputRef={inputRef}
        label={<Trans message="Caption" />}
        value={prefix + additional}
        onChange={event => {
          const value = event.target.value;
          if (value.startsWith(prefix)) setAdditional(value.slice(prefix.length));
        }}
        onClick={clampCaret}
        onKeyUp={clampCaret}
      />
      <div className="grid grid-cols-2 gap-10">
        <Select
          label={<Trans message="Insert" />}
          disabled={objectType === null}
          selectedValue={before ? 1 : 0}
          onSelectionChange={(value: PrimitiveValue) => setBefore(Number(value) === 1)}
        >
          <Option value={1}>
            <Trans message="Before" />
          </Option>
          <Option value={0}>
            <Trans message="After" />
          </Option>
        </Select>
        <Select label={<Trans message="Label" />} selectedValue={label} onSelectionChange={(value: PrimitiveValue) => setLabel(String(value))}>
          {labels.map(item => (
            <Option key={item} value={item}>
              {item}
            </Option>
          ))}
        </Select>
      </div>
      <div className="flex items-center gap-8">
        <Button variant="text" size="xs" onClick={() => void addLabel()}>
          <Trans message="Add label" />
        </Button>
        <Button variant="text" size="xs" disabled={!custom.includes(label)} onClick={removeLabel}>
          <Trans message="Delete label" />
        </Button>
      </div>
      <Checkbox checked={exclude} onChange={event => setExclude(event.target.checked)}>
        <Trans message="Exclude label from caption" />
      </Checkbox>
      <Select label={<Trans message="Numbering" />} selectedValue={format} onSelectionChange={(value: PrimitiveValue) => setFormat(Number(value))}>
        {NUMBER_SAMPLES.map(({value, label: text}) => (
          <Option key={value} value={value}>
            {text}
          </Option>
        ))}
      </Select>
      <Checkbox checked={chapter} onChange={event => setChapter(event.target.checked)}>
        <Trans message="Include chapter number" />
      </Checkbox>
      <div className="grid grid-cols-2 gap-10">
        <Select
          label={<Trans message="Chapter starts with style" />}
          disabled={!chapter}
          selectedValue={headingLevel}
          onSelectionChange={(value: PrimitiveValue) => setHeadingLevel(Number(value))}
        >
          {headings.map(level => (
            <Option key={level} value={level}>
              <Trans message="Heading :level" values={{level: level + 1}} />
            </Option>
          ))}
        </Select>
        <Select label={<Trans message="Use separator" />} disabled={!chapter} selectedValue={separator} onSelectionChange={(value: PrimitiveValue) => setSeparator(String(value))}>
          {SEPARATORS.map(([value, text]) => (
            <Option key={value} value={value}>
              {value} (<Trans {...text} />)
            </Option>
          ))}
        </Select>
      </div>
      <div className="text-xs text-muted">
        <Trans message="Examples: Table 2-A, Image 1.IV" />
      </div>
    </RefsDialog>
  );
}

function AddLabelDialog() {
  const {close} = useDialogContext();
  const {trans} = useTrans();
  const [value, setValue] = useState('');
  const [error, setError] = useState<string | undefined>();
  const apply = () => {
    if (!value) {
      setError(trans(message('The label must not be empty.')));
      return;
    }
    close(value);
  };
  return (
    <RefsDialog
      title={message('Add label')}
      size="xs"
      footer={
        <>
          <CancelButton />
          <PrimaryButton label={message('OK')} onClick={apply} />
        </>
      }
    >
      <TextField
        autoFocus
        label={<Trans message="Label" />}
        value={value}
        errorMessage={error}
        onChange={event => {
          setValue(event.target.value);
          setError(undefined);
        }}
        onKeyDown={event => {
          if (event.key === 'Enter') apply();
        }}
      />
    </RefsDialog>
  );
}
