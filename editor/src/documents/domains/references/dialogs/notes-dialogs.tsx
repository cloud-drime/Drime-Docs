import {useMemo, useState} from 'react';
import {message, Trans, useTrans} from '../../../../i18n';
import {Button, Checkbox, IconButton, Option, type PrimitiveValue, Radio, Select, TextField, useDialogContext} from '../../../../ui';
import {ChevronDownIcon, ChevronUpIcon} from '@drime-docs/icons';
import {useEngine} from '../../../../engine/engine-context';
import {NUM_FORMAT, NUMBER_SAMPLES} from '../../layout/number-formats';
import {EndnotePos, FootnotePos, FootnoteRestart} from '../asc';
import {CancelButton, Label, PrimaryButton, RefsDialog} from '../ui';

const ROMAN: [string, number][] = [
  ['M', 1000],
  ['CM', 900],
  ['D', 500],
  ['CD', 400],
  ['C', 100],
  ['XC', 90],
  ['L', 50],
  ['XL', 40],
  ['X', 10],
  ['IX', 9],
  ['V', 5],
  ['IV', 4],
  ['I', 1],
];

function toFormatted(value: number, format: number): string {
  if (format === NUM_FORMAT.upperLetter || format === NUM_FORMAT.lowerLetter) {
    const count = Math.ceil(value / 26);
    const letter = String.fromCharCode(((value - 1) % 26) + 65).repeat(count);
    return format === NUM_FORMAT.lowerLetter ? letter.toLowerCase() : letter;
  }
  if (format === NUM_FORMAT.upperRoman || format === NUM_FORMAT.lowerRoman) {
    let rest = value;
    let out = '';
    for (const [digit, amount] of ROMAN) {
      while (rest >= amount) {
        out += digit;
        rest -= amount;
      }
    }
    return format === NUM_FORMAT.lowerRoman ? out.toLowerCase() : out;
  }
  return String(value);
}

function fromFormatted(text: string, format: number): number {
  const upper = text.trim().toUpperCase();
  if (format === NUM_FORMAT.upperLetter || format === NUM_FORMAT.lowerLetter) {
    if (!/^[A-Z]+$/.test(upper) || [...upper].some(letter => letter !== upper[0])) return 1;
    return upper.charCodeAt(0) - 65 + 1 + 26 * (upper.length - 1);
  }
  if (format === NUM_FORMAT.upperRoman || format === NUM_FORMAT.lowerRoman) {
    if (!/^[IVXLCDM]+$/.test(upper)) return 1;
    const digits: Record<string, number> = {I: 1, V: 5, X: 10, L: 50, C: 100, D: 500, M: 1000};
    let result = digits[upper[upper.length - 1]];
    let previous = result;
    for (let i = upper.length - 2; i >= 0; i--) {
      let value = digits[upper[i]];
      if (value < previous) {
        if (previous / value > 10) return 1;
        value = -value;
      }
      result += value;
      previous = Math.abs(value);
    }
    return result;
  }
  return Number(upper) || 1;
}

const MIN_START = 1;
const MAX_START = 16383;

function StartAt({value, format, onChange, disabled}: {value: number; format: number; onChange: (value: number) => void; disabled?: boolean}) {
  const {trans} = useTrans();
  const shown = toFormatted(value, format);
  const [draft, setDraft] = useState<string | null>(null);
  const clamp = (next: number) => Math.max(MIN_START, Math.min(MAX_START, Math.round(next)));
  const commit = () => {
    if (draft !== null) {
      onChange(clamp(fromFormatted(draft, format)));
      setDraft(null);
    }
  };
  return (
    <TextField
      label={<Trans message="Start at" />}
      value={draft ?? shown}
      disabled={disabled}
      onChange={event => setDraft(event.target.value)}
      onBlur={commit}
      onKeyDown={event => {
        if (event.key === 'Enter') commit();
        if (event.key === 'ArrowUp') onChange(clamp(value + 1));
        if (event.key === 'ArrowDown') onChange(clamp(value - 1));
      }}
      endAdornment={
        <div className="-mr-[6px] flex h-full flex-col justify-center">
          <IconButton size="2xs" iconSize="xs" disabled={disabled} aria-label={trans(message('Increase'))} onClick={() => onChange(clamp(value + 1))}>
            <ChevronUpIcon />
          </IconButton>
          <IconButton size="2xs" iconSize="xs" disabled={disabled} aria-label={trans(message('Decrease'))} onClick={() => onChange(clamp(value - 1))}>
            <ChevronDownIcon />
          </IconButton>
        </div>
      }
    />
  );
}

interface NoteProps {
  Pos?: number;
  NumFormat?: number;
  NumStart?: number;
  NumRestart?: number;
}

interface NoteSettingsDialogProps {
  isEndNote: boolean;
  hasSections: boolean;
  footnote: NoteProps;
  endnote: NoteProps;
}

let lastWasEndnote = false;
export const lastNoteTypeWasEndnote = () => lastWasEndnote;

export function NoteSettingsDialog({isEndNote: initialIsEnd, hasSections, footnote, endnote}: NoteSettingsDialogProps) {
  const engine = useEngine();
  const {close} = useDialogContext();
  const {trans} = useTrans();
  const [isEndNote, setIsEndNote] = useState(initialIsEnd);
  const [footnotePos, setFootnotePos] = useState<number>(footnote.Pos ?? FootnotePos.PageBottom);
  const [endnotePos, setEndnotePos] = useState<number>(endnote.Pos ?? EndnotePos.DocEnd);
  const [states, setStates] = useState({
    footnote: {format: footnote.NumFormat ?? NUM_FORMAT.decimal, start: footnote.NumStart ?? 1, numbering: footnote.NumRestart ?? FootnoteRestart.Continuous},
    endnote: {format: endnote.NumFormat ?? NUM_FORMAT.lowerRoman, start: endnote.NumStart ?? 1, numbering: endnote.NumRestart ?? FootnoteRestart.Continuous},
  });
  const [custom, setCustom] = useState('');
  const [applyAll, setApplyAll] = useState(!hasSections);

  const key = isEndNote ? 'endnote' : 'footnote';
  const current = states[key];
  const patch = (next: Partial<typeof current>) => setStates(all => ({...all, [key]: {...all[key], ...next}}));

  const numberingOptions = useMemo(() => {
    const options = [
      {value: FootnoteRestart.Continuous, label: message('Continuous')},
      {value: FootnoteRestart.EachSect, label: message('Restart each section')},
      {value: FootnoteRestart.EachPage, label: message('Restart each page')},
    ];
    return isEndNote ? options.slice(0, 2) : options;
  }, [isEndNote]);

  const hasCustom = custom !== '';

  const finish = async (result: 'insert' | 'apply') => {
    const props: Record<string, unknown> = {
      __c: 'Asc.CAscFootnotePr',
      __new: true,
      Pos: isEndNote ? endnotePos : footnotePos,
      NumRestart: current.numbering,
    };
    if (!hasCustom) {
      props.NumFormat = current.format;
      props.NumStart = current.start;
    }
    lastWasEndnote = isEndNote;
    await engine.client.call(isEndNote ? 'asc_SetEndnoteProps' : 'asc_SetFootnoteProps', props, applyAll);
    close(true);
    if (result === 'insert') {
      window.setTimeout(() => {
        void engine.client.call(isEndNote ? 'asc_AddEndnote' : 'asc_AddFootnote', hasCustom ? custom : undefined);
      }, 1);
    }
  };

  return (
    <RefsDialog
      title={message('Notes settings')}
      size="sm"
      startAction={<CancelButton />}
      footer={
        <>
          <Button variant="text" disabled={hasCustom} onClick={() => void finish('apply')}>
            <Trans message="Apply" />
          </Button>
          <PrimaryButton label={message('Insert')} onClick={() => void finish('insert')} />
        </>
      }
    >
      <div className="flex flex-col gap-14">
        <div className="flex flex-col gap-8">
          <Label>
            <Trans message="Location" />
          </Label>
          <div className="grid grid-cols-[auto_1fr] items-center gap-8">
            <Radio name="note-type" value="foot" checked={!isEndNote} onChange={() => setIsEndNote(false)}>
              <Trans message="Footnote" />
            </Radio>
            <Select aria-label={trans(message('Footnote'))} disabled={isEndNote} selectedValue={footnotePos} onSelectionChange={(value: PrimitiveValue) => setFootnotePos(Number(value))}>
              <Option value={FootnotePos.PageBottom}>
                <Trans message="Bottom of page" />
              </Option>
              <Option value={FootnotePos.BeneathText}>
                <Trans message="Below text" />
              </Option>
            </Select>
            <Radio name="note-type" value="end" checked={isEndNote} onChange={() => setIsEndNote(true)}>
              <Trans message="Endnote" />
            </Radio>
            <Select aria-label={trans(message('Endnote'))} disabled={!isEndNote} selectedValue={endnotePos} onSelectionChange={(value: PrimitiveValue) => setEndnotePos(Number(value))}>
              <Option value={EndnotePos.SectEnd}>
                <Trans message="End of section" />
              </Option>
              <Option value={EndnotePos.DocEnd}>
                <Trans message="End of document" />
              </Option>
            </Select>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-10">
          <Select
            label={<Trans message="Number format" />}
            disabled={hasCustom}
            selectedValue={current.format}
            onSelectionChange={(value: PrimitiveValue) => patch({format: Number(value)})}
          >
            {NUMBER_SAMPLES.map(({value, label}) => (
              <Option key={value} value={value}>
                {label}
              </Option>
            ))}
          </Select>
          <StartAt
            value={current.start}
            format={current.format}
            disabled={hasCustom}
            onChange={value => patch(value > 1 && current.numbering !== FootnoteRestart.Continuous ? {start: value, numbering: FootnoteRestart.Continuous} : {start: value})}
          />
          <Select
            label={<Trans message="Numbering" />}
            selectedValue={current.numbering}
            onSelectionChange={(value: PrimitiveValue) => {
              const numbering = Number(value);
              patch(numbering === FootnoteRestart.Continuous ? {numbering} : {numbering, start: 1});
            }}
          >
            {numberingOptions.map(option => (
              <Option key={option.value} value={option.value}>
                <Trans {...option.label} />
              </Option>
            ))}
          </Select>
          <TextField label={<Trans message="Custom mark" />} value={custom} onChange={event => setCustom(event.target.value)} />
        </div>

        <Select
          label={<Trans message="Apply changes to" />}
          selectedValue={applyAll ? 1 : 0}
          onSelectionChange={(value: PrimitiveValue) => setApplyAll(Number(value) === 1)}
        >
          {hasSections && (
            <Option value={0}>
              <Trans message="Current section" />
            </Option>
          )}
          <Option value={1}>
            <Trans message="Whole document" />
          </Option>
        </Select>
      </div>
    </RefsDialog>
  );
}

export function NotesRemoveDialog() {
  const engine = useEngine();
  const {close} = useDialogContext();
  const [footnote, setFootnote] = useState(true);
  const [endnote, setEndnote] = useState(true);

  const apply = async () => {
    if (footnote || endnote) await engine.client.call('asc_RemoveAllFootnotes', footnote, endnote);
    close(true);
  };

  return (
    <RefsDialog
      title={message('Delete notes')}
      size="xs"
      footer={
        <>
          <CancelButton />
          <PrimaryButton label={message('OK')} onClick={apply} />
        </>
      }
    >
      <div className="flex flex-col gap-10">
        <Checkbox checked={footnote} onChange={event => setFootnote(event.target.checked)}>
          <Trans message="Delete all footnotes" />
        </Checkbox>
        <Checkbox checked={endnote} onChange={event => setEndnote(event.target.checked)}>
          <Trans message="Delete all endnotes" />
        </Checkbox>
      </div>
    </RefsDialog>
  );
}
