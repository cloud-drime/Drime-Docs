import {useState} from 'react';
import {Button, Checkbox, Dialog, DialogBody, DialogFooter, DialogHeader, Switch, TextField, useDialogContext} from '../../../ui';
import {Trans} from '../../../i18n';

export interface HeaderFooterValues {
  slideNumber: boolean;
  onTitle: boolean;
  footer: boolean;
  footerText: string;
  date: boolean;
  fixedDate: string;
}

export function SlideNumbersDialog({values}: {values: HeaderFooterValues}) {
  const {close} = useDialogContext();
  const [draft, setDraft] = useState<HeaderFooterValues>({...values, slideNumber: values.slideNumber || (!values.footer && !values.date)});
  const set = (change: Partial<HeaderFooterValues>) => setDraft(current => ({...current, ...change}));
  return (
    <Dialog size="sm">
      <DialogHeader>
        <Trans message="Slide numbers" />
      </DialogHeader>
      <DialogBody>
        <div className="flex flex-col gap-16" data-slide-numbers="">
          <Switch checked={draft.slideNumber} onChange={event => set({slideNumber: event.target.checked})}>
            <Trans message="Show slide numbers" />
          </Switch>
          <Switch checked={draft.footer} onChange={event => set({footer: event.target.checked})}>
            <Trans message="Show footer" />
          </Switch>
          {draft.footer && <TextField autoFocus label={<Trans message="Footer text" />} value={draft.footerText} onChange={event => set({footerText: event.target.value})} />}
          <Switch checked={draft.date} onChange={event => set({date: event.target.checked})}>
            <Trans message="Show date" />
          </Switch>
          {draft.date && (
            <TextField
              label={<Trans message="Fixed date" />}
              description={<Trans message="Leave empty to update the date automatically" />}
              value={draft.fixedDate}
              onChange={event => set({fixedDate: event.target.value})}
            />
          )}
          <Checkbox checked={!draft.onTitle} onChange={event => set({onTitle: !event.target.checked})}>
            <Trans message="Skip title slides" />
          </Checkbox>
        </div>
      </DialogBody>
      <DialogFooter>
        <Button onClick={() => close()}>
          <Trans message="Cancel" />
        </Button>
        <Button variant="outline" onClick={() => close({values: draft, all: false})}>
          <Trans message="Apply" />
        </Button>
        <Button variant="flat" color="primary" onClick={() => close({values: draft, all: true})}>
          <Trans message="Apply to all" />
        </Button>
      </DialogFooter>
    </Dialog>
  );
}
