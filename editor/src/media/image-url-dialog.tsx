import {useState} from 'react';
import {Button, Dialog, DialogBody, DialogFooter, DialogHeader, TextField, useDialogContext} from '../ui';
import {message, Trans, useTrans} from '../i18n';

export function ImageUrlDialog() {
  const {close, formId} = useDialogContext();
  const {trans} = useTrans();
  const [url, setUrl] = useState('');
  const [invalid, setInvalid] = useState(false);
  const submit = () => {
    const value = url.replace(/ /g, '');
    if (!/^(https?:)?\/\/\S+$/i.test(value)) {
      setInvalid(true);
      return;
    }
    close(value);
  };
  return (
    <Dialog size="sm">
      <DialogHeader>
        <Trans message="Upload from URL" />
      </DialogHeader>
      <DialogBody>
        <form
          id={formId}
          onSubmit={event => {
            event.preventDefault();
            submit();
          }}
        >
          <TextField
            autoFocus
            label={<Trans message="Paste an image URL" />}
            placeholder={trans(message('https://example.com/image.png'))}
            value={url}
            invalid={invalid}
            errorMessage={invalid ? <Trans message="This field should be a URL" /> : undefined}
            onChange={event => {
              setUrl(event.target.value);
              setInvalid(false);
            }}
          />
        </form>
      </DialogBody>
      <DialogFooter>
        <Button onClick={() => close()}>
          <Trans message="Cancel" />
        </Button>
        <Button type="submit" form={formId} variant="flat" color="primary">
          <Trans message="Insert" />
        </Button>
      </DialogFooter>
    </Dialog>
  );
}
