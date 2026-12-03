import {useState} from 'react';
import {message, Trans, useTrans} from '../../../i18n';
import {Button, Dialog, DialogBody, DialogFooter, DialogHeader, Option, PillTabs, Select, TextField, useDialogContext} from '../../../ui';
import {useEngine} from '../../../engine/engine-context';
import {TabPane} from '../../../shell/engine-dialog';
import {URL_TYPE} from './links';

export interface LinkInfo {
  link: {internal: boolean; url: string; sheet: string; range: string; location: string; text: string; tooltip: string} | null;
  text: string;
  lockText: boolean;
  allowInternal: boolean;
  sheets: {name: string; hidden: boolean}[];
  names: string[];
  currentSheet: number;
  maxTooltip: number;
}

const MAX_URL = 2083;

let lastInternal = false;

type Target = `sheet:${string}` | `name:${string}`;

function initialTarget(info: LinkInfo): Target | null {
  const link = info.link;
  if (link?.internal) {
    if (link.sheet) return `sheet:${link.sheet}`;
    if (link.location && info.names.includes(link.location)) return `name:${link.location}`;
  }
  const current = info.sheets[info.currentSheet];
  return current && !current.hidden ? `sheet:${current.name}` : null;
}

function targetLabel(target: Target | null, range: string) {
  if (!target) return '';
  const name = target.slice(target.indexOf(':') + 1);
  return target.startsWith('sheet:') ? `${name}${range ? `!${range}` : ''}` : name;
}

export function LinkDialog({info}: {info: LinkInfo}) {
  const engine = useEngine();
  const {close} = useDialogContext();
  const {trans} = useTrans();
  const link = info.link;
  const canInternal = info.allowInternal || !!link?.internal;
  const canExternal = info.allowInternal || !link?.internal;
  const [internal, setInternal] = useState(link ? link.internal : lastInternal && info.allowInternal);
  const [url, setUrl] = useState(link && !link.internal ? link.url.replace(/ /g, '%20') : '');
  const [urlError, setUrlError] = useState<string | undefined>();
  const [target, setTarget] = useState<Target | null>(() => initialTarget(info));
  const [range, setRange] = useState(link?.internal && link.sheet ? link.range : 'A1');
  const [rangeError, setRangeError] = useState<string | undefined>();
  const initialDisplay = info.lockText ? '' : link ? link.text : info.text;
  const [display, setDisplay] = useState(initialDisplay);
  const [tooltip, setTooltip] = useState(link?.tooltip ?? '');
  const [autoUpdate, setAutoUpdate] = useState(
    !info.lockText &&
      (initialDisplay === '' || (!!link && !link.internal && link.url === initialDisplay) || (!!link?.internal && targetLabel(initialTarget(info), link.range) === initialDisplay)),
  );

  const byName = target?.startsWith('name:') ?? false;
  const okDisabled = internal ? !target || (!byName && range.trim() === '') : url.trim() === '';

  const follow = (next: string) => {
    if (autoUpdate) setDisplay(next);
  };

  const switchKind = (toInternal: boolean) => {
    setInternal(toInternal);
    follow(toInternal ? targetLabel(target, byName ? '' : range) : url);
  };

  const apply = async () => {
    if (okDisabled) return;
    if (internal) {
      if (!byName && !(await engine.client.host<boolean>('cellLinkCheckRange', range.trim()))) {
        setRangeError(trans(message('The range is not valid.')));
        return;
      }
    } else {
      const check = await engine.client.host<{length: number; type: number}>('cellLinkCheckUrl', url);
      if (check.length > MAX_URL) {
        setUrlError(trans(message('This field is limited to 2083 characters')));
        return;
      }
      if (check.type === URL_TYPE.invalid) {
        setUrlError(trans(message('This field should be a URL in the format "http://www.example.com"')));
        return;
      }
    }
    if (!link) lastInternal = internal;
    const name = target?.slice(target.indexOf(':') + 1) ?? '';
    await engine.client.host('cellLinkApply', {
      internal,
      url,
      sheet: byName ? null : name,
      range: range.trim(),
      name: byName ? name : null,
      text: info.lockText ? null : autoUpdate && !internal ? '' : display,
      tooltip,
    });
    close(true);
  };

  const visibleSheets = info.sheets.filter(sheet => !sheet.hidden);

  return (
    <Dialog size="w-[440px]">
      <DialogHeader>
        <Trans message="Link" />
      </DialogHeader>
      <DialogBody className="flex flex-col gap-14">
        <PillTabs
          fullWidth
          size="sm"
          value={internal ? 'internal' : 'external'}
          onChange={value => switchKind(value === 'internal')}
          items={[
            {key: 'external', label: <Trans message="Web address" />, disabled: !canExternal},
            {key: 'internal', label: <Trans message="Place in this spreadsheet" />, disabled: !canInternal},
          ]}
        />
        <div className="grid">
          <TabPane active={!internal}>
            <TextField
              autoFocus={!internal}
              label={<Trans message="Link to" />}
              placeholder="https://"
              value={url}
              errorMessage={urlError}
              onChange={event => {
                setUrl(event.target.value);
                setUrlError(undefined);
                follow(event.target.value);
              }}
              onKeyDown={event => {
                if (event.key === 'Enter') void apply();
              }}
            />
          </TabPane>
          <TabPane active={internal}>
            <div className="flex gap-10">
              <Select
                className="min-w-0 flex-auto"
                label={<Trans message="Sheet or named range" />}
                selectedValue={target}
                onSelectionChange={value => {
                  const next = value as Target;
                  setTarget(next);
                  follow(targetLabel(next, next.startsWith('sheet:') ? range : ''));
                }}
              >
                {[
                  ...visibleSheets.map(sheet => (
                    <Option key={`sheet:${sheet.name}`} value={`sheet:${sheet.name}`} textLabel={sheet.name}>
                      {sheet.name}
                    </Option>
                  )),
                  ...info.names.map(name => (
                    <Option key={`name:${name}`} value={`name:${name}`} textLabel={name} description={<Trans message="Named range" />}>
                      {name}
                    </Option>
                  )),
                ]}
              </Select>
              <TextField
                className="w-[120px] flex-shrink-0"
                label={<Trans message="Cell range" />}
                value={byName ? '' : range}
                disabled={byName}
                errorMessage={rangeError}
                onChange={event => {
                  setRange(event.target.value);
                  setRangeError(undefined);
                  follow(targetLabel(target, event.target.value));
                }}
                onKeyDown={event => {
                  if (event.key === 'Enter') void apply();
                }}
              />
            </div>
          </TabPane>
        </div>
        <TextField
          label={<Trans message="Display" />}
          value={info.lockText ? trans(message('Selected cells')) : display}
          disabled={info.lockText}
          onChange={event => {
            setDisplay(event.target.value);
            setAutoUpdate(event.target.value === '');
          }}
        />
        <TextField label={<Trans message="Tooltip text" />} maxLength={info.maxTooltip} value={tooltip} onChange={event => setTooltip(event.target.value)} />
      </DialogBody>
      <DialogFooter>
        <Button variant="text" onClick={() => close()}>
          <Trans message="Cancel" />
        </Button>
        <Button variant="flat" color="primary" disabled={okDisabled} onClick={() => void apply()}>
          <Trans message="Apply" />
        </Button>
      </DialogFooter>
    </Dialog>
  );
}
