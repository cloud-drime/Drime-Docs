import {useState} from 'react';
import {Button, Dialog, DialogBody, DialogFooter, DialogHeader, TextField, useDialogContext} from '../../../ui';
import {Trans} from '../../../i18n';

export function AltTextDialog({title, description}: {title: string; description: string}) {
  const {close, formId} = useDialogContext();
  const [values, setValues] = useState({title, description});
  return (
    <Dialog size="sm">
      <DialogHeader>
        <Trans message="Alt text" />
      </DialogHeader>
      <DialogBody>
        <form
          id={formId}
          className="flex flex-col gap-16"
          onSubmit={event => {
            event.preventDefault();
            close(values);
          }}
        >
          <p className="text-sm text-muted">
            <Trans message="Alt text describes an object to people who use screen readers." />
          </p>
          <TextField autoFocus label={<Trans message="Title" />} value={values.title} onChange={event => setValues({...values, title: event.target.value})} />
          <TextField inputElementType="textarea" rows={4} label={<Trans message="Description" />} value={values.description} onChange={event => setValues({...values, description: event.target.value})} />
        </form>
      </DialogBody>
      <DialogFooter>
        <Button onClick={() => close()}>
          <Trans message="Cancel" />
        </Button>
        <Button type="submit" form={formId} variant="flat" color="primary">
          <Trans message="Save" />
        </Button>
      </DialogFooter>
    </Dialog>
  );
}
