import {useCallback, useEffect, useMemo, useState} from 'react';
import {message, MessageDescriptor, Trans, useTrans} from '../../../../i18n';
import {Checkbox, Option, type PrimitiveValue, Select, TextField, toast} from '../../../../ui';
import {useEngine, useEngineValue} from '../../../../engine/engine-context';
import {RefTo, RefsState} from '../asc';
import {CancelButton, Label, PickList, PrimaryButton, readCustomLabels, RefsDialog} from '../ui';

type RefKind = 'numbered' | 'heading' | 'bookmark' | 'footnote' | 'endnote' | 'caption';

interface RefOption {
  value: number;
  label: MessageDescriptor;
}

const opt = (value: number, label: MessageDescriptor): RefOption => ({value, label});

const CAPTION_REFS = [
  opt(RefTo.Text, message('Entire caption')),
  opt(RefTo.OnlyLabelAndNumber, message('Only label and number')),
  opt(RefTo.OnlyCaptionText, message('Only caption text')),
  opt(RefTo.PageNum, message('Page number')),
  opt(RefTo.AboveBelow, message('Above/below')),
];

const REFS: Record<Exclude<RefKind, 'caption'>, RefOption[]> = {
  numbered: [
    opt(RefTo.PageNum, message('Page number')),
    opt(RefTo.ParaNum, message('Paragraph number')),
    opt(RefTo.ParaNumNoContext, message('Paragraph number (no context)')),
    opt(RefTo.ParaNumFullContext, message('Paragraph number (full context)')),
    opt(RefTo.Text, message('Paragraph text')),
    opt(RefTo.AboveBelow, message('Above/below')),
  ],
  heading: [
    opt(RefTo.Text, message('Heading text')),
    opt(RefTo.PageNum, message('Page number')),
    opt(RefTo.ParaNum, message('Heading number')),
    opt(RefTo.ParaNumNoContext, message('Heading number (no context)')),
    opt(RefTo.ParaNumFullContext, message('Heading number (full context)')),
    opt(RefTo.AboveBelow, message('Above/below')),
  ],
  bookmark: [
    opt(RefTo.Text, message('Bookmark text')),
    opt(RefTo.PageNum, message('Page number')),
    opt(RefTo.ParaNum, message('Paragraph number')),
    opt(RefTo.ParaNumNoContext, message('Paragraph number (no context)')),
    opt(RefTo.ParaNumFullContext, message('Paragraph number (full context)')),
    opt(RefTo.AboveBelow, message('Above/below')),
  ],
  footnote: [
    opt(RefTo.NoteNumber, message('Footnote number')),
    opt(RefTo.PageNum, message('Page number')),
    opt(RefTo.AboveBelow, message('Above/below')),
    opt(RefTo.NoteNumberFormatted, message('Footnote number (formatted)')),
  ],
  endnote: [
    opt(RefTo.NoteNumber, message('Endnote number')),
    opt(RefTo.PageNum, message('Page number')),
    opt(RefTo.AboveBelow, message('Above/below')),
    opt(RefTo.NoteNumberFormatted, message('Endnote number (formatted)')),
  ],
};

const WHICH: Record<RefKind, MessageDescriptor> = {
  numbered: message('For which numbered item'),
  heading: message('For which heading'),
  bookmark: message('For which bookmark'),
  footnote: message('For which footnote'),
  endnote: message('For which endnote'),
  caption: message('For which caption'),
};

let last: {type: string; refType: number} | undefined;

export function CrossReferenceDialog() {
  const engine = useEngine();
  const {trans} = useTrans();
  const version = useEngineValue('docs:refs:end-calculate', args => args[0] as number, 0);
  const locked = useEngineValue(
    'docs:refs:state',
    args => {
      const s = args[0] as RefsState | undefined;
      return !s || s.paragraphLocked || s.headerLocked || s.controlPlain || s.richEditLock || s.plainEditLock || s.contentLocked;
    },
    false,
  );

  const typeOptions = useMemo(() => {
    const captions = [message('Equation'), message('Figure'), message('Table')].map(descriptor => {
      const label = trans(descriptor);
      return {value: `caption:${label}`, kind: 'caption' as RefKind, label, display: label};
    });
    const custom = readCustomLabels().map(label => ({value: `caption:${label}`, kind: 'caption' as RefKind, label, display: label}));
    const fixed = [
      {value: 'numbered', kind: 'numbered' as RefKind, label: '', display: trans(message('Numbered item'))},
      {value: 'heading', kind: 'heading' as RefKind, label: '', display: trans(message('Heading'))},
      {value: 'bookmark', kind: 'bookmark' as RefKind, label: '', display: trans(message('Bookmark'))},
      {value: 'footnote', kind: 'footnote' as RefKind, label: '', display: trans(message('Footnote'))},
      {value: 'endnote', kind: 'endnote' as RefKind, label: '', display: trans(message('Endnote'))},
    ];
    const extra = [...custom, ...captions].sort((a, b) => a.display.toLowerCase().localeCompare(b.display.toLowerCase()));
    return [...fixed, ...extra];
  }, [trans]);

  const [type, setType] = useState(() => (last && typeOptions.some(option => option.value === last!.type) ? last.type : 'numbered'));
  const option = typeOptions.find(candidate => candidate.value === type)!;
  const kind = option.kind;
  const refOptions = kind === 'caption' ? CAPTION_REFS : REFS[kind];
  const [refType, setRefType] = useState(() => (last && refOptions.some(item => item.value === last!.refType) ? last.refType : refOptions[0].value));
  const [items, setItems] = useState<string[]>([]);
  const [selected, setSelected] = useState<number | null>(null);
  const [insertAsLink, setInsertAsLink] = useState(true);
  const [below, setBelow] = useState(false);
  const [useSeparator, setUseSeparator] = useState(false);
  const [separator, setSeparator] = useState('');

  useEffect(() => {
    if (!refOptions.some(item => item.value === refType)) setRefType(refOptions[0].value);
  }, [refOptions, refType]);

  const refresh = useCallback(
    async (keepIndex: boolean) => {
      const list = await engine.client.host<string[]>('refsCrossRefList', kind, option.label);
      setItems(list ?? []);
      setSelected(current => {
        if (!list?.length) return null;
        return keepIndex && current !== null && current < list.length ? current : 0;
      });
    },
    [engine, kind, option.label],
  );

  useEffect(() => {
    void refresh(false);
  }, [refresh]);

  useEffect(() => {
    if (version) void refresh(true);
  }, [refresh, version]);

  useEffect(() => {
    last = {type, refType};
  }, [type, refType]);

  const belowDisabled =
    kind === 'heading' ||
    (kind === 'caption' && refType !== RefTo.PageNum) ||
    (kind !== 'caption' && (refType === RefTo.Text || refType === RefTo.AboveBelow));
  const separatorDisabled = !(kind === 'numbered' || kind === 'bookmark') || refType !== RefTo.ParaNumFullContext;

  useEffect(() => {
    if (kind === 'heading') setBelow(false);
  }, [kind]);

  const canInsert = items.length > 0 && selected !== null && !locked;

  const insert = async () => {
    if (!canInsert) return;
    const result = await engine.client.host<{empty: boolean}>('refsCrossRefInsert', {
      kind,
      index: selected,
      name: kind === 'bookmark' ? items[selected!] : undefined,
      label: option.label,
      refType,
      link: insertAsLink,
      below: !belowDisabled && below,
      separator: !separatorDisabled && useSeparator ? separator : undefined,
    });
    if (result?.empty) toast.danger(message('The requested reference is empty.'));
  };

  return (
    <RefsDialog
      title={message('Cross-reference')}
      size="md"
      footer={
        <>
          <CancelButton label={message('Close')} />
          <PrimaryButton label={message('Insert')} onClick={insert} disabled={!canInsert} />
        </>
      }
      bodyClassName="flex flex-col gap-14"
    >
      <div className="grid grid-cols-2 gap-10">
        <Select label={<Trans message="Reference type" />} selectedValue={type} onSelectionChange={(value: PrimitiveValue) => setType(String(value))}>
          {typeOptions.map(item => (
            <Option key={item.value} value={item.value}>
              {item.display}
            </Option>
          ))}
        </Select>
        <Select label={<Trans message="Insert reference to" />} selectedValue={refType} onSelectionChange={(value: PrimitiveValue) => setRefType(Number(value))}>
          {refOptions.map(item => (
            <Option key={item.value} value={item.value}>
              <Trans {...item.label} />
            </Option>
          ))}
        </Select>
      </div>
      <Checkbox checked={insertAsLink} onChange={event => setInsertAsLink(event.target.checked)}>
        <Trans message="Insert as link" />
      </Checkbox>
      <Checkbox checked={below && !belowDisabled} disabled={belowDisabled} onChange={event => setBelow(event.target.checked)}>
        <Trans message="Include above/below" />
      </Checkbox>
      <div className="flex items-center gap-10">
        <Checkbox checked={useSeparator && !separatorDisabled} disabled={separatorDisabled} onChange={event => setUseSeparator(event.target.checked)}>
          <Trans message="Separate numbers with" />
        </Checkbox>
        <TextField
          aria-label={trans(message('Separator'))}
          className="w-[52px]"
          disabled={separatorDisabled || !useSeparator}
          value={separator}
          onChange={event => setSeparator(event.target.value)}
        />
      </div>
      <div>
        <Label>
          <Trans {...WHICH[kind]} />
        </Label>
        <PickList
          height={170}
          items={items.map((text, index) => ({key: index, label: text.replace(/\s+$/, '')}))}
          selected={selected}
          onSelect={setSelected}
          onActivate={() => void insert()}
        />
      </div>
    </RefsDialog>
  );
}
