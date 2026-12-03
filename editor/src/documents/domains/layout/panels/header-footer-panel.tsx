import {ReactNode, useEffect, useState} from 'react';
import {CalendarIcon, CloseSquareIcon, DeleteIcon, DocumentIcon, EditSquareIcon, HashtagIcon, SquareBracketsIcon} from '@drime-docs/icons';
import {Button, Checkbox, openDialog, Option, type PrimitiveValue, Select} from '../../../../ui';
import {Trans} from '../../../../i18n';
import {useCommand} from '../../../../commands/command-context';
import {useEngine, useEngineCall} from '../../../../engine/engine-context';
import {PanelActionRow, PanelFrame, PanelSection} from '../../../../shell/panels/panel-frame';
import {HEADER_FOOTER_PANEL_OPEN} from '../commands';
import {MAX_START_PAGE} from '../constants';
import {useLayout} from '../state';
import {fromMM, toMM, useDocumentUnit} from '../units';
import {Choice, LengthField, NumberField} from '../ui';
import {PageNumberDiagram} from '../menus';
import {isKnownFormat, MORE_TYPES, rememberNumberFormat, useNumberFormats} from '../number-formats';
import {NumberTypesDialog} from '../dialogs/number-types-dialog';

const HDR_FTR_FOOTER = 2;
const MAX_DISTANCE_MM = 558.8;

function CommandRow({id, icon}: {id: string; icon: ReactNode}) {
  const {enabled, label, run} = useCommand(id);
  return (
    <PanelActionRow icon={icon} disabled={!enabled} onClick={() => run()}>
      <Trans {...label} />
    </PanelActionRow>
  );
}

function NumberingSection({startPageNumber, numFormat, disabled}: {startPageNumber: number; numFormat: number; disabled: boolean}) {
  const engine = useEngine();
  const call = useEngineCall();
  const continues = startPageNumber < 0;
  const [from, setFrom] = useState(startPageNumber >= 0 ? startPageNumber : 1);
  const known = isKnownFormat(numFormat);
  const formats = useNumberFormats(known ? numFormat : undefined);

  useEffect(() => {
    if (startPageNumber >= 0) setFrom(startPageNumber);
  }, [startPageNumber]);

  const applyFormat = (format: number) => {
    rememberNumberFormat(format);
    void call('asc_SetSectionPageNumFormat', format);
  };

  const chooseFormat = async (value: number) => {
    if (value === MORE_TYPES) {
      const picked = (await openDialog(NumberTypesDialog, {engine, current: known ? numFormat : undefined})) as number | undefined;
      if (picked !== undefined) applyFormat(picked);
    } else {
      applyFormat(value);
    }
    engine.focus();
  };

  const setStart = (value: number) => {
    void call('asc_SetSectionStartPage', value);
  };

  return (
    <PanelSection title={<Trans message="Page numbering" />}>
      <Choice
        name="header-numbering"
        checked={continues}
        disabled={disabled}
        onSelect={() => {
          setStart(-1);
          engine.focus();
        }}
      >
        <Trans message="Continue from previous section" />
      </Choice>
      <div className="flex items-center justify-between gap-8">
        <Choice
          name="header-numbering"
          checked={!continues}
          disabled={disabled}
          onSelect={() => {
            setStart(from);
            engine.focus();
          }}
        >
          <Trans message="Start at" />
        </Choice>
        <NumberField
          className="w-[112px]"
          value={from}
          min={0}
          max={MAX_START_PAGE}
          step={1}
          decimals={0}
          disabled={disabled}
          onChange={value => {
            setFrom(value);
            setStart(value);
          }}
        />
      </div>
      <Select
        label={<Trans message="Number format" />}
        disabled={disabled}
        selectedValue={known ? numFormat : ''}
        onSelectionChange={(value: PrimitiveValue) => void chooseFormat(Number(value))}
      >
        {formats.map(entry => (
          <Option key={entry.value} value={entry.value}>
            {entry.label}
          </Option>
        ))}
        <Option value={MORE_TYPES}>
          <Trans message="More types" />
        </Option>
      </Select>
    </PanelSection>
  );
}

function NotInHeader() {
  const engine = useEngine();
  const edit = (footer: boolean) => {
    void engine.client.host('layoutEditHeaderFooter', footer);
    engine.focus();
  };
  return (
    <PanelSection>
      <p className="text-sm text-muted">
        <Trans message="Click in a header or footer to change its settings." />
      </p>
      <div className="flex flex-col gap-2">
        <PanelActionRow icon={<EditSquareIcon size="sm" />} onClick={() => edit(false)}>
          <Trans message="Edit header" />
        </PanelActionRow>
        <PanelActionRow icon={<EditSquareIcon size="sm" />} onClick={() => edit(true)}>
          <Trans message="Edit footer" />
        </PanelActionRow>
      </div>
    </PanelSection>
  );
}

function HeaderFooterSettings() {
  const engine = useEngine();
  const call = useEngineCall();
  const unit = useDocumentUnit();
  const header = useLayout(state => state.header);
  const headerLocked = useLayout(state => state.headerLocked);

  if (!header) return <NotInHeader />;

  const headerDistance = header.headerMargin ?? header.position ?? 0;
  const footerDistance = header.footerMargin ?? header.position ?? 0;
  const disabled = header.locked || headerLocked;

  const toggle = (method: string, checked: boolean) => {
    void call(method, checked);
    engine.focus();
  };

  return (
    <>
      <PanelSection title={<Trans message="Page numbers" />}>
        <div className="flex flex-col gap-8">
          <span className="text-xs text-muted">
            <Trans message="Select position" />
          </span>
          <PageNumberDiagram />
        </div>
        <div className="flex flex-col gap-2">
          <CommandRow id="layout.page-number-current" icon={<HashtagIcon size="sm" />} />
          <CommandRow id="layout.page-count" icon={<DocumentIcon size="sm" />} />
        </div>
      </PanelSection>

      <NumberingSection startPageNumber={header.startPageNumber} numFormat={header.numFormat} disabled={disabled} />

      <PanelSection title={<Trans message="Insert" />}>
        <div className="flex flex-col gap-2">
          <CommandRow id="references.datetime" icon={<CalendarIcon size="sm" />} />
          <CommandRow id="layout.insert-field" icon={<SquareBracketsIcon size="sm" />} />
        </div>
      </PanelSection>

      <PanelSection title={<Trans message="Options" />}>
        <Checkbox checked={!!header.differentFirst} disabled={disabled} onChange={event => toggle('HeadersAndFooters_DifferentFirstPage', event.target.checked)}>
          <Trans message="Different first page" />
        </Checkbox>
        <Checkbox checked={!!header.differentEvenOdd} disabled={disabled} onChange={event => toggle('HeadersAndFooters_DifferentOddandEvenPage', event.target.checked)}>
          <Trans message="Different odd and even pages" />
        </Checkbox>
        <Checkbox
          checked={!!header.linkToPrevious}
          disabled={disabled || header.linkToPrevious === null}
          onChange={event => toggle('HeadersAndFooters_LinkToPrevious', event.target.checked)}
        >
          <Trans message="Link to previous" />
        </Checkbox>
      </PanelSection>

      <PanelSection title={<Trans message="Position" />}>
        <LengthField
          label={<Trans message="Header from top" />}
          value={fromMM(headerDistance, unit)}
          min={0}
          max={fromMM(MAX_DISTANCE_MM, unit)}
          step={unit === 'pt' ? 1 : 0.01}
          disabled={disabled}
          onChange={value => void call('put_HeadersAndFootersDistance', toMM(value, unit), true)}
        />
        <LengthField
          label={<Trans message="Footer from bottom" />}
          value={fromMM(footerDistance, unit)}
          min={0}
          max={fromMM(MAX_DISTANCE_MM, unit)}
          step={unit === 'pt' ? 1 : 0.01}
          disabled={disabled}
          onChange={value => void call('put_HeadersAndFootersDistance', toMM(value, unit), false)}
        />
      </PanelSection>
    </>
  );
}

function HeaderFooterActions() {
  const engine = useEngine();
  const header = useLayout(state => state.header);
  const close = useCommand('layout.close-header-footer');
  if (!header) return null;
  const isFooter = header.type === HDR_FTR_FOOTER;
  return (
    <>
      <Button variant="outline" className="w-full" startIcon={<DeleteIcon size="sm" />} onClick={() => void engine.client.host('layoutRemoveHeaderFooter', isFooter)}>
        {isFooter ? <Trans message="Remove footer" /> : <Trans message="Remove header" />}
      </Button>
      <Button variant="flat" color="chip" className="w-full" startIcon={<CloseSquareIcon size="sm" />} disabled={!close.enabled} onClick={() => close.run()}>
        <Trans {...close.label} />
      </Button>
    </>
  );
}

export function HeaderFooterPanel() {
  const engine = useEngine();
  const panel = useCommand('layout.headerfooter-panel');
  const inHeader = useLayout(state => !!state.header);

  useEffect(() => {
    engine.store.set(HEADER_FOOTER_PANEL_OPEN, true);
    return () => engine.store.set(HEADER_FOOTER_PANEL_OPEN, false);
  }, [engine]);

  return (
    <PanelFrame
      title={<Trans message="Headers and footers" />}
      onClose={() => {
        panel.run(false);
        engine.focus();
      }}
      footer={inHeader ? <HeaderFooterActions /> : undefined}
      sections
    >
      <HeaderFooterSettings />
    </PanelFrame>
  );
}
