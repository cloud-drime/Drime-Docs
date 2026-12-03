import {ReactNode, useCallback, useEffect, useId, useMemo, useState} from 'react';
import {Button, Checkbox, ComboBox, IconButton, Option, type PrimitiveValue, Select, Slider, TextField} from '../../../ui';
import {message, Trans, useTrans} from '../../../i18n';
import {ColorButton} from '../../../shell/color/color-button';
import {ChevronDownIcon, ChevronUpIcon, CloseIcon} from '@drime-docs/icons';
import {useEngine, useEngineValue} from '../../../engine/engine-context';
import {useCommandRunner} from '../../../commands/command-context';
import {CombWidthRule, FormRole, PictureScale, RefsState, SdtLock, SdtType, TextFormat, toHex, toRgb, TWIPS_PER_CM, US_ENGLISH} from './asc';
import {Label, LanguageSelect} from './ui';
import {PanelEmpty, PanelFrame, PanelSection} from '../../../shell/panels/panel-frame';

const sameJson = <T,>(a: T, b: T) => JSON.stringify(a) === JSON.stringify(b);

function CommitField({
  value,
  onCommit,
  label,
  disabled,
  placeholder,
  multiline,
}: {
  value: string;
  onCommit: (value: string) => void;
  label: ReactNode;
  disabled?: boolean;
  placeholder?: string;
  multiline?: boolean;
}) {
  const [draft, setDraft] = useState(value);
  useEffect(() => setDraft(value), [value]);
  const commit = () => {
    if (draft !== value) onCommit(draft);
  };
  return (
    <TextField
      label={label}
      disabled={disabled}
      placeholder={placeholder}
      value={draft}
      inputElementType={multiline ? 'textarea' : undefined}
      rows={multiline ? 3 : undefined}
      onChange={event => setDraft(event.target.value)}
      onBlur={commit}
      onKeyDown={event => {
        if (event.key === 'Enter' && !multiline) (event.target as HTMLInputElement).blur();
        event.stopPropagation();
      }}
    />
  );
}

export function FormSettingsPanel() {
  const engine = useEngine();
  const run = useCommandRunner();
  const {trans} = useTrans();
  const state = useEngineValue(
    'docs:refs:state',
    args => {
      const s = args[0] as RefsState | undefined;
      return s && s.isForm ? {control: s.control, inComplex: s.simpleInsideComplex, locked: s.contentLocked || s.paragraphLocked} : null;
    },
    null,
    sameJson,
  );
  const roles = useEngineValue('docs:refs:roles', args => args[0] as FormRole[], [] as FormRole[], sameJson);
  const control = state?.control;

  const update = useCallback((patch: Record<string, unknown>) => control && void engine.client.host('refsFormUpdate', control.id, patch), [control, engine]);

  if (!control || !control.form) {
    return (
      <PanelFrame title={<Trans message="Form settings" />}>
        <PanelEmpty>
          <Trans message="Place the cursor in a form field to change its settings." />
        </PanelEmpty>
      </PanelFrame>
    );
  }

  const type = control.specificType;
  const check = control.checkbox;
  const text = control.text;
  const form = control.form;
  const radio = type === SdtType.CheckBox && !!check && typeof check.groupKey === 'string';
  const checkbox = type === SdtType.CheckBox && !radio;
  const isCombo = type === SdtType.ComboBox;
  const isDropdown = type === SdtType.DropDownList;
  const list = isCombo || isDropdown;
  const textOnly = (type === SdtType.None || type === SdtType.Complex) && !!text;
  const picture = type === SdtType.Picture || type === SdtType.Signature;
  const date = type === SdtType.DateTime;
  const inComplex = !!state?.inComplex;
  const locked = !!state?.locked || control.lock === SdtLock.SdtLocked || control.lock === SdtLock.SdtContentLocked;

  const formatType = text?.formatType ?? TextFormat.None;
  const showSpell = (isCombo || textOnly) && (!text || formatType === TextFormat.None || formatType === TextFormat.Letter);
  const roleOptions = roles.length ? roles : [{name: '', color: null, fields: 0}];

  const pictureFields = picture && type !== SdtType.Signature ? control.picture : null;
  const typeFields = (textOnly && !!text) || list || date || !!pictureFields;

  return (
    <div className="contents" onKeyDown={event => event.stopPropagation()}>
      <PanelFrame
        title={<Trans message="Form settings" />}
        sections
        footer={
          <div className="flex gap-8">
            <Button variant="outline" className="min-w-0 flex-1" onClick={() => update({lock: locked ? SdtLock.Unlocked : SdtLock.SdtLocked})}>
              {locked ? <Trans message="Unlock" /> : <Trans message="Lock" />}
            </Button>
            <Button variant="outline" className="min-w-0 flex-1" disabled={locked} onClick={() => void engine.client.call('asc_RemoveContentControl', control.id)}>
              <Trans message="Delete" />
            </Button>
          </div>
        }
      >
        <PanelSection title={<FieldTitle type={type} radio={radio} control={control} />}>
          {!inComplex && (
            <div>
              <Select
                label={<Trans message="Who needs to fill this out?" />}
                disabled={locked}
                selectedValue={form.role}
                onSelectionChange={(value: PrimitiveValue) => update({role: String(value)})}
              >
                {roleOptions.map(role => (
                  <Option key={role.name} value={role.name}>
                    <span className="flex items-center gap-8">
                      <span className="h-[12px] w-[12px] rounded" style={{background: toHex(role.color) ?? 'transparent'}} />
                      {role.name || trans(message('Anyone'))}
                    </span>
                  </Option>
                ))}
              </Select>
              <Button className="mt-4" variant="text" size="2xs" onClick={() => run('references.form-roles')}>
                <Trans message="Manage roles" />
              </Button>
            </div>
          )}

          {!radio && !inComplex && <KeyField control={control} locked={locked} update={update} onDisconnect={() => void engine.client.host('refsFormDisconnect', control.id, false)} />}

          {radio && check && <RadioFields control={control} locked={locked} update={update} onDisconnect={() => void engine.client.host('refsFormDisconnect', control.id, true)} />}

          {!checkbox && !radio && <CommitField label={<Trans message="Placeholder" />} disabled={locked} value={control.placeholder.trim()} onCommit={value => update({placeholder: value})} />}

          {type !== SdtType.Signature && !inComplex && <CommitField label={<Trans message="Tag" />} disabled={locked} value={control.tag} onCommit={value => update({tag: value})} />}

          <CommitField label={<Trans message="Tip" />} multiline disabled={locked} value={form.helpText} onCommit={value => update({helpText: value})} />
        </PanelSection>

        {typeFields && (
          <PanelSection>
            {textOnly && text && !inComplex && <TextFormatFields control={control} locked={locked} update={update} />}

            {textOnly && text && <TextLimits control={control} locked={locked} update={update} onValue={value => void engine.client.call('asc_SetFormValue', value, control.id)} />}

            {list && <ListFields control={control} locked={locked} update={update} onValue={value => void engine.client.call('asc_SetFormValue', value, control.id)} />}

            {date && <DateFields control={control} locked={locked} update={update} />}

            {pictureFields && <PictureFields picture={pictureFields} locked={locked} update={update} />}
          </PanelSection>
        )}

        {(checkbox || radio || !inComplex || showSpell) && (
        <PanelSection title={<Trans message="Appearance" />}>
          {(checkbox || radio) && (
            <Checkbox checked={control.value === true} disabled={locked} onChange={event => void engine.client.call('asc_SetFormValue', event.target.checked, control.id)}>
              <Trans message="Default value" />
            </Checkbox>
          )}

          {!picture && !inComplex && (
            <Checkbox checked={form.fixed} disabled={locked} onChange={event => void engine.client.call('asc_SetFixedForm', control.id, event.target.checked)}>
              <Trans message="Fixed-size field" />
            </Checkbox>
          )}

          {!inComplex && (
            <>
              <ColorRow label={<Trans message="Border color" />} value={toHex(form.border)} disabled={locked} nullLabel={trans(message('No border'))} onChange={hex => update({border: hex ? toRgb(hex) : null})} />
              <ColorRow label={<Trans message="Background color" />} value={toHex(form.shd)} disabled={locked} nullLabel={trans(message('No fill'))} onChange={hex => update({shd: hex ? toRgb(hex) : null})} />
              <Checkbox checked={form.required} disabled={locked} onChange={event => update({required: event.target.checked})}>
                <Trans message="Required" />
              </Checkbox>
            </>
          )}

          {showSpell && (
            <Checkbox checked={form.spellCheck} disabled={locked} onChange={event => update({spellCheck: event.target.checked})}>
              <Trans message="Check spelling" />
            </Checkbox>
          )}
        </PanelSection>
        )}
      </PanelFrame>
    </div>
  );
}

function FieldTitle({type, radio, control}: {type: number; radio: boolean; control: NonNullable<RefsState['control']>}) {
  if (control.complex) return <Trans message="Complex field" />;
  if (type === SdtType.CheckBox) return radio ? <Trans message="Radio button" /> : <Trans message="Checkbox" />;
  if (type === SdtType.ComboBox) return <Trans message="Combo box" />;
  if (type === SdtType.DropDownList) return <Trans message="Dropdown" />;
  if (type === SdtType.DateTime) return <Trans message="Date and time" />;
  if (type === SdtType.Picture) return <Trans message="Image" />;
  if (type === SdtType.Signature) return <Trans message="Signature" />;
  return <Trans message="Text field" />;
}

interface FieldsProps {
  control: NonNullable<RefsState['control']>;
  locked: boolean;
  update: (patch: Record<string, unknown>) => void;
}

function ColorRow({label, value, disabled, nullLabel, onChange}: {label: ReactNode; value: string | null; disabled?: boolean; nullLabel: string; onChange: (hex: string | null) => void}) {
  const labelId = useId();
  return (
    <div className={`flex items-center justify-between gap-8 ${disabled ? 'pointer-events-none opacity-40' : ''}`}>
      <span id={labelId} className="text-sm">
        {label}
      </span>
      <ColorButton
        value={value}
        label={label}
        labelledBy={labelId}
        empty={[{kind: 'none', label: nullLabel, active: value === null, onPick: () => onChange(null)}]}
        onChange={hex => onChange(hex)}
      />
    </div>
  );
}

function KeyField({control, locked, update, onDisconnect}: FieldsProps & {onDisconnect: () => void}) {
  const form = control.form!;
  const keys = control.formKeys ?? [];
  const [input, setInput] = useState(form.key);
  useEffect(() => setInput(form.key), [form.key]);
  const connected = (control.connected ?? 0) > 1;
  return (
    <div>
      <ComboBox
        label={<Trans message="Key" />}
        disabled={locked}
        allowCustomValue
        inputValue={input}
        onInputValueChange={setInput}
        selectedValue={form.key}
        onSelectionChange={(value: PrimitiveValue) => {
          setInput(String(value));
          update({key: String(value)});
        }}
        onBlur={() => {
          if (input !== form.key) update({key: input});
        }}
      >
        {keys.map(key => (
          <Option key={key} value={key}>
            {key}
          </Option>
        ))}
      </ComboBox>
      {connected && (
        <div className="mt-4 flex items-center justify-between gap-8 text-xs text-muted">
          <Trans message=":count fields connected" values={{count: control.connected}} />
          <Button variant="link" size="2xs" disabled={locked} onClick={onDisconnect}>
            <Trans message="Disconnect" />
          </Button>
        </div>
      )}
    </div>
  );
}

function RadioFields({control, locked, update, onDisconnect}: FieldsProps & {onDisconnect: () => void}) {
  const check = control.checkbox!;
  const groups = control.groupKeys ?? [];
  const [input, setInput] = useState(check.groupKey ?? '');
  useEffect(() => setInput(check.groupKey ?? ''), [check.groupKey]);
  return (
    <>
      <div>
        <ComboBox
          label={<Trans message="Group key" />}
          allowCustomValue
          disabled={locked}
          inputValue={input}
          onInputValueChange={setInput}
          selectedValue={check.groupKey}
          onSelectionChange={(value: PrimitiveValue) => {
            setInput(String(value));
            update({groupKey: String(value)});
          }}
          onBlur={() => {
            if (input !== check.groupKey) update({groupKey: input});
          }}
        >
          {groups.map(group => (
            <Option key={group} value={group}>
              {group}
            </Option>
          ))}
        </ComboBox>
        {(control.connected ?? 0) > 1 && (
          <Button className="mt-4" variant="link" size="2xs" disabled={locked} onClick={onDisconnect}>
            <Trans message="Disconnect" />
          </Button>
        )}
      </div>
      <CommitField label={<Trans message="Choice" />} disabled={locked} value={check.choiceName ?? ''} onCommit={value => update({choiceName: value})} />
    </>
  );
}

function TextFormatFields({control, locked, update}: FieldsProps) {
  const {trans} = useTrans();
  const text = control.text!;
  const options = [
    [TextFormat.None, message('None')],
    [TextFormat.Digit, message('Digits')],
    [TextFormat.Letter, message('Letters')],
    [TextFormat.Mask, message('Arbitrary mask')],
    [TextFormat.RegExp, message('Regular expression')],
  ] as const;
  const change = (value: number) => {
    if (value === TextFormat.None) update({format: {type: 'none'}});
    else if (value === TextFormat.Digit) update({format: {type: 'digit'}});
    else if (value === TextFormat.Letter) update({format: {type: 'letter'}});
    else if (value === TextFormat.Mask) update({format: {type: 'mask', value: text.mask}});
    else update({format: {type: 'reg', value: text.regExp}});
  };
  return (
    <>
      <Select label={<Trans message="Format" />} disabled={locked} selectedValue={text.formatType} onSelectionChange={(value: PrimitiveValue) => change(Number(value))}>
        {options.map(([value, label]) => (
          <Option key={value} value={value}>
            <Trans {...label} />
          </Option>
        ))}
      </Select>
      {text.formatType === TextFormat.Mask && <CommitField label={<Trans message="Mask" />} disabled={locked} placeholder={trans(message('e.g. (999)999-9999'))} value={text.mask} onCommit={value => update({format: {type: 'mask', value}})} />}
      {text.formatType === TextFormat.RegExp && <CommitField label={<Trans message="Regular expression" />} disabled={locked} value={text.regExp} onCommit={value => update({format: {type: 'reg', value}})} />}
      <CommitField label={<Trans message="Allowed symbols" />} disabled={locked} value={text.symbols} onCommit={value => update({symbols: value})} />
    </>
  );
}

function TextLimits({control, locked, update, onValue}: FieldsProps & {onValue: (value: string) => void}) {
  const text = control.text!;
  const form = control.form!;
  const fixed = form.fixed;
  const limited = typeof text.maxChars === 'number' && text.maxChars > 0;
  const maskFormat = text.formatType === TextFormat.Mask;
  const maxCharsDisabled = locked || maskFormat;
  const widthRule = fixed ? CombWidthRule.Exact : (text.widthRule ?? CombWidthRule.Auto);
  const [widthDraft, setWidthDraft] = useState<string | null>(null);
  const widthText = widthDraft ?? (text.width ? (text.width / TWIPS_PER_CM).toFixed(2) : '');
  const commitWidth = () => {
    if (widthDraft === null) return;
    const cm = parseFloat(widthDraft.replace(',', '.'));
    update({width: cm > 0 ? Math.round(cm * TWIPS_PER_CM + 0.5) : 0, widthRule});
    setWidthDraft(null);
  };
  return (
    <>
      <div className="flex items-end gap-8">
        <Checkbox
          disabled={maxCharsDisabled}
          checked={limited}
          onChange={event => update({maxChars: event.target.checked ? (typeof text.maxChars === 'number' && text.maxChars > 0 ? text.maxChars : 10) : false, ...(event.target.checked ? {} : {comb: false})})}
        >
          <Trans message="Character limit" />
        </Checkbox>
        <CommitField label="" disabled={maxCharsDisabled || !limited} value={limited ? String(text.maxChars) : '10'} onCommit={value => update({maxChars: Number(value) || 10})} />
      </div>
      <Checkbox disabled={locked} checked={text.comb} onChange={event => update(event.target.checked ? {comb: true, maxChars: limited ? text.maxChars : 10} : {comb: false})}>
        <Trans message="Comb of characters" />
      </Checkbox>
      <div className="grid grid-cols-2 gap-8">
        <Select label={<Trans message="Cell width" />} disabled={locked || !text.comb || fixed} selectedValue={widthRule} onSelectionChange={(value: PrimitiveValue) => update({widthRule: Number(value), width: text.autoWidth ?? 0})}>
          <Option value={CombWidthRule.Auto}>
            <Trans message="Auto" />
          </Option>
          <Option value={CombWidthRule.AtLeast}>
            <Trans message="At least" />
          </Option>
          <Option value={CombWidthRule.Exact}>
            <Trans message="Exactly" />
          </Option>
        </Select>
        <TextField
          label={<Trans message="Width" />}
          disabled={locked || !text.comb || widthRule === CombWidthRule.Auto}
          endAdornment={<span className="text-xs text-muted">cm</span>}
          value={widthText}
          onChange={event => setWidthDraft(event.target.value)}
          onBlur={commitWidth}
          onKeyDown={event => event.key === 'Enter' && commitWidth()}
        />
      </div>
      <Checkbox disabled={locked || !fixed || text.comb} checked={text.multiLine} onChange={event => update({multiLine: event.target.checked})}>
        <Trans message="Multi-line field" />
      </Checkbox>
      <Checkbox disabled={locked || !fixed || text.comb} checked={text.autoFit} onChange={event => update({autoFit: event.target.checked})}>
        <Trans message="AutoFit" />
      </Checkbox>
      <CommitField label={<Trans message="Default value" />} disabled={locked} value={typeof control.value === 'string' ? control.value : ''} onCommit={onValue} />
    </>
  );
}

function ListFields({control, locked, update, onValue}: FieldsProps & {onValue: (value: string) => void}) {
  const {trans} = useTrans();
  const items = useMemo(() => (control.list ?? []).filter(item => item.value !== ''), [control.list]);
  const [newName, setNewName] = useState('');
  const [selected, setSelected] = useState<number | null>(null);
  const isCombo = control.specificType === SdtType.ComboBox;

  const commit = (next: {name: string; value: string}[]) => update({list: next});
  const add = () => {
    const name = newName.trim();
    if (!name) return;
    if (items.some(item => item.name === name)) return;
    commit([...items, {name, value: name}]);
    setNewName('');
  };
  const remove = (index: number) => {
    commit(items.filter((_, i) => i !== index));
    setSelected(null);
  };
  const move = (index: number, delta: number) => {
    const target = index + delta;
    if (target < 0 || target >= items.length) return;
    const next = [...items];
    const [item] = next.splice(index, 1);
    next.splice(target, 0, item);
    commit(next);
    setSelected(target);
  };

  return (
    <>
      <div>
        <Label>
          <Trans message="Values" />
        </Label>
        <div className="flex gap-6">
          <TextField
            className="min-w-0 flex-auto"
            aria-label={trans(message('New value'))}
            disabled={locked}
            value={newName}
            onChange={event => setNewName(event.target.value)}
            onKeyDown={event => {
              if (event.key === 'Enter') add();
            }}
          />
          <Button variant="flat" color="chip" size="sm" className="!h-42 flex-shrink-0" disabled={locked || !newName.trim()} onClick={add}>
            <Trans message="Add" />
          </Button>
        </div>
        <div className="docs-scrollbar mt-6 max-h-[130px] overflow-y-auto rounded-lg bg-chip p-4">
          {items.map((item, index) => (
            <div key={item.value} className={`group flex items-center gap-4 rounded-lg px-8 py-[3px] text-sm ${selected === index ? 'bg-selected' : 'hover:bg-hover'}`} onClick={() => setSelected(index)}>
              <span className="min-w-0 flex-auto truncate">{item.name}</span>
              {selected === index && (
                <>
                  <IconButton size="2xs" iconSize="xs" disabled={locked || index === 0} aria-label={trans(message('Up'))} onClick={() => move(index, -1)}>
                    <ChevronUpIcon />
                  </IconButton>
                  <IconButton size="2xs" iconSize="xs" disabled={locked || index === items.length - 1} aria-label={trans(message('Down'))} onClick={() => move(index, 1)}>
                    <ChevronDownIcon />
                  </IconButton>
                  <IconButton size="2xs" iconSize="xs" disabled={locked} aria-label={trans(message('Delete'))} onClick={() => remove(index)}>
                    <CloseIcon />
                  </IconButton>
                </>
              )}
            </div>
          ))}
        </div>
      </div>
      {isCombo ? (
        <CommitField label={<Trans message="Default value" />} disabled={locked} value={typeof control.value === 'string' ? control.value : ''} onCommit={onValue} />
      ) : (
        <Select
          label={<Trans message="Default value" />}
          disabled={locked || items.length < 1}
          selectedValue={typeof control.value === 'string' ? control.value : ''}
          onSelectionChange={(value: PrimitiveValue) => onValue(String(value))}
        >
          <Option value="">
            <Trans message="None" />
          </Option>
          {items.map(item => (
            <Option key={item.value} value={item.name}>
              {item.name}
            </Option>
          ))}
        </Select>
      )}
    </>
  );
}

function DateFields({control, locked, update}: FieldsProps) {
  const engine = useEngine();
  const date = control.date;
  const [lang, setLang] = useState(date?.lang || US_ENGLISH);
  const [formats, setFormats] = useState<{format: string; value: string}[]>([]);

  useEffect(() => {
    let cancelled = false;
    void engine.client
      .host('refsControlGet')
      .then(() => engine.client.host<{format: string; value: string}[]>('refsControlDateFormats', lang))
      .then(list => {
        if (!cancelled) setFormats(list ?? []);
      });
    return () => {
      cancelled = true;
    };
  }, [engine, lang, control.id]);

  if (!date) return null;
  return (
    <>
      <Select label={<Trans message="Display the date like this" />} disabled={locked} selectedValue={date.format} onSelectionChange={(value: PrimitiveValue) => update({dateFormat: String(value)})}>
        {formats.map(item => (
          <Option key={item.format} value={item.format}>
            {item.value}
          </Option>
        ))}
      </Select>
      <LanguageSelect
        value={lang}
        onChange={value => {
          setLang(value);
          update({dateLang: value});
        }}
        label={<Trans message="Language" />}
      />
      <TextField
        type="date"
        label={<Trans message="Default value" />}
        disabled={locked}
        value={date.fullDate ? new Date(date.fullDate).toISOString().slice(0, 10) : ''}
        onChange={event => {
          const value = event.target.valueAsNumber;
          if (Number.isFinite(value)) void engine.client.host('refsFormDefaultDate', control.id, value);
        }}
      />
    </>
  );
}

function PictureFields({picture, locked, update}: {picture: NonNullable<NonNullable<RefsState['control']>['picture']>; locked: boolean; update: (patch: Record<string, unknown>) => void}) {
  const options = [
    [PictureScale.Always, message('Always')],
    [PictureScale.Never, message('Never')],
    [PictureScale.Bigger, message('When the image is too big')],
    [PictureScale.Smaller, message('When the image is too small')],
  ] as const;
  const disableAspect = picture.scaleFlag === PictureScale.Never;
  const disableSliders = picture.scaleFlag === PictureScale.Always && !picture.aspect;
  return (
    <>
      <Select label={<Trans message="When to scale" />} disabled={locked} selectedValue={picture.scaleFlag} onSelectionChange={(value: PrimitiveValue) => update({scaleFlag: Number(value)})}>
        {options.map(([value, label]) => (
          <Option key={value} value={value}>
            <Trans {...label} />
          </Option>
        ))}
      </Select>
      <Checkbox disabled={locked || disableAspect} checked={picture.aspect} onChange={event => update({aspect: event.target.checked})}>
        <Trans message="Lock aspect ratio" />
      </Checkbox>
      <div>
        <Label>
          <Trans message="Select image" />
        </Label>
        <div className="flex flex-col gap-6">
          <Slider
            size="sm"
            min={0}
            max={100}
            step={1}
            value={Math.round(picture.shiftX * 100)}
            disabled={locked || disableSliders}
            aria-label="X"
            showValue={false}
            onChange={() => {}}
            onChangeEnd={value => update({shiftX: value / 100})}
          />
          <Slider
            size="sm"
            min={0}
            max={100}
            step={1}
            value={Math.round(picture.shiftY * 100)}
            disabled={locked || disableSliders}
            aria-label="Y"
            showValue={false}
            onChange={() => {}}
            onChangeEnd={value => update({shiftY: value / 100})}
          />
        </div>
      </div>
    </>
  );
}
