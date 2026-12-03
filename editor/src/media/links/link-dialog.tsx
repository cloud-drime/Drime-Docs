import {useState} from 'react';
import {Button, Dialog, DialogBody, DialogFooter, DialogHeader, Option, PillTabs, type PrimitiveValue, Select, TextField, useDialogContext} from '../../ui';
import {message, Trans, useTrans} from '../../i18n';

export interface LinkDialogValue {
  adding: boolean;
  text: string;
  value: string;
  tooltip: string;
  count: number;
}

export interface LinkDialogResult {
  value: string;
  tooltip: string;
  text: string | null;
}

const PREFIX = 'ppaction://hlink';
const JUMPS = [
  {value: 'showjump?jump=nextslide', label: message('Next slide')},
  {value: 'showjump?jump=previousslide', label: message('Previous slide')},
  {value: 'showjump?jump=firstslide', label: message('First slide')},
  {value: 'showjump?jump=lastslide', label: message('Last slide')},
];

const withScheme = (url: string) => (/^(https?|ftp):\/\/|^mailto:/i.test(url) ? url : /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(url) ? `mailto:${url}` : `https://${url}`);

export function LinkDialog({link}: {link: LinkDialogValue}) {
  const {close, formId} = useDialogContext();
  const {trans} = useTrans();
  const internal = link.value.startsWith(PREFIX);
  const [kind, setKind] = useState<'web' | 'slide'>(internal ? 'slide' : 'web');
  const [url, setUrl] = useState(internal ? '' : link.value);
  const [jump, setJump] = useState(internal ? link.value.slice(PREFIX.length) : JUMPS[0].value);
  const [text, setText] = useState(link.text);
  const [tooltip, setTooltip] = useState(link.tooltip);
  const [invalid, setInvalid] = useState(false);
  const slides = Array.from({length: link.count}, (_, index) => ({value: `sldjumpslide${index}`, label: message('Slide :n', {values: {n: index + 1}})}));
  const targets = [...JUMPS, ...slides];

  const submit = () => {
    if (kind === 'web') {
      const value = url.trim();
      if (!value) {
        setInvalid(true);
        return;
      }
      const full = withScheme(value);
      close({value: full, tooltip, text: link.adding ? text.trim() || full : null} satisfies LinkDialogResult);
      return;
    }
    const target = targets.find(entry => entry.value === jump) ?? targets[0];
    close({value: `${PREFIX}${target.value}`, tooltip: tooltip || trans(target.label), text: link.adding ? text.trim() || trans(target.label) : null} satisfies LinkDialogResult);
  };

  return (
    <Dialog size="sm">
      <DialogHeader>{link.value ? <Trans message="Edit link" /> : <Trans message="Insert link" />}</DialogHeader>
      <DialogBody>
        <form
          id={formId}
          className="flex flex-col gap-16"
          data-slide-link=""
          onSubmit={event => {
            event.preventDefault();
            submit();
          }}
        >
          {link.count > 0 && (
            <PillTabs
              fullWidth
              size="sm"
              value={kind}
              onChange={setKind}
              items={[
                {key: 'web', label: <Trans message="Web address" />},
                {key: 'slide', label: <Trans message="Slide in this presentation" />},
              ]}
            />
          )}
          {kind === 'web' ? (
            <TextField
              autoFocus
              label={<Trans message="Link" />}
              placeholder={trans(message('https://example.com'))}
              value={url}
              invalid={invalid}
              errorMessage={invalid ? <Trans message="Enter a link" /> : undefined}
              onChange={event => {
                setUrl(event.target.value);
                setInvalid(false);
              }}
            />
          ) : (
            <Select label={<Trans message="Slide in this presentation" />} selectedValue={jump} onSelectionChange={(value: PrimitiveValue) => setJump(String(value))}>
              {targets.map(target => (
                <Option key={target.value} value={target.value}>
                  <Trans {...target.label} />
                </Option>
              ))}
            </Select>
          )}
          {link.adding && <TextField label={<Trans message="Text to display" />} value={text} onChange={event => setText(event.target.value)} />}
          <TextField label={<Trans message="Tooltip" />} value={tooltip} onChange={event => setTooltip(event.target.value)} />
        </form>
      </DialogBody>
      <DialogFooter>
        <Button onClick={() => close()}>
          <Trans message="Cancel" />
        </Button>
        <Button type="submit" form={formId} variant="flat" color="primary">
          <Trans message="Apply" />
        </Button>
      </DialogFooter>
    </Dialog>
  );
}
