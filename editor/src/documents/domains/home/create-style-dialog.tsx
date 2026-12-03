import {useState} from 'react';
import {message, Trans, useTrans} from '../../../i18n';
import {Button, Dialog, DialogBody, DialogFooter, DialogHeader, Option, type PrimitiveValue, Select, TextField, useDialogContext} from '../../../ui';
import {EngineHandle, useEngine} from '../../../engine/engine-context';
import {openEngineDialog} from '../../../shell/engine-dialog';
import {type EngineStyle, StyleName} from './style-controls';

function CreateStyleDialog({styles}: {styles: EngineStyle[]}) {
  const {close, formId} = useDialogContext();
  const {trans} = useTrans();
  const engine = useEngine();
  const [title, setTitle] = useState('');
  const [next, setNext] = useState<string>('');
  const [error, setError] = useState(false);

  const submit = () => {
    const trimmed = title.trim();
    if (!trimmed) {
      setError(true);
      return;
    }
    void engine.client.host('homeStyleCreate', trimmed, next || null);
    close(true);
  };

  return (
    <Dialog size="sm">
      <DialogHeader>
        <Trans message="Create new style" />
      </DialogHeader>
      <DialogBody>
        <form
          id={formId}
          className="flex flex-col gap-16"
          onSubmit={event => {
            event.preventDefault();
            submit();
          }}
        >
          <TextField
            autoFocus
            label={<Trans message="Title" />}
            value={title}
            invalid={error}
            errorMessage={error ? trans(message('This field is required.')) : undefined}
            onChange={event => {
              setTitle(event.target.value);
              setError(false);
            }}
          />
          <Select label={<Trans message="Next paragraph style" />} selectedValue={next} onSelectionChange={(value: PrimitiveValue) => setNext(String(value))}>
            <Option value="">
              <Trans message="Same as the new style" />
            </Option>
            {styles.map(style => (
              <Option key={style.name} value={style.name}>
                <StyleName name={style.name} />
              </Option>
            ))}
          </Select>
        </form>
      </DialogBody>
      <DialogFooter>
        <Button variant="text" onClick={() => close(false)}>
          <Trans message="Cancel" />
        </Button>
        <Button variant="flat" color="primary" type="submit" form={formId}>
          <Trans message="Create" />
        </Button>
      </DialogFooter>
    </Dialog>
  );
}

export function openCreateStyleDialog(engine: EngineHandle) {
  const styles = (engine.store.get('docs:home:styles')?.[0] as EngineStyle[] | undefined) ?? [];
  return openEngineDialog(engine, CreateStyleDialog, {styles});
}
