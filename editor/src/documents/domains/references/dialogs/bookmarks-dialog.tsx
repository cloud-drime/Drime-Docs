import {useCallback, useEffect, useMemo, useState} from 'react';
import {Button, Checkbox, Radio, TextField, useDialogContext} from '../../../../ui';
import {message, Trans, useTrans} from '../../../../i18n';
import {useEngine, useEngineValue} from '../../../../engine/engine-context';
import {copyPlaceLink, showPlace} from '../../../../shell/place-url';
import {CancelButton, Label, PickList, PrimaryButton, RefsDialog} from '../ui';

interface BookmarkItem {
  name: string;
  location: number;
}

const remembered = {hidden: false, byLocation: false};

export function BookmarksDialog() {
  const engine = useEngine();
  const {close} = useDialogContext();
  const {trans} = useTrans();
  const version = useEngineValue('docs:refs:bookmarks', args => args[0] as number, 0);
  const [name, setName] = useState('');
  const [items, setItems] = useState<BookmarkItem[]>([]);
  const [selected, setSelected] = useState<string | null>(null);
  const [showHidden, setShowHidden] = useState(remembered.hidden);
  const [byLocation, setByLocation] = useState(remembered.byLocation);
  const [check, setCheck] = useState({valid: false, exists: false});

  useEffect(() => {
    remembered.hidden = showHidden;
    remembered.byLocation = byLocation;
  }, [showHidden, byLocation]);

  const refresh = useCallback(async () => {
    const list = await engine.client.host<BookmarkItem[]>('refsBookmarks', showHidden);
    setItems(list);
    setSelected(current => (current && list.some(item => item.name === current) ? current : null));
  }, [engine, showHidden]);

  useEffect(() => {
    void refresh();
  }, [refresh, version]);

  useEffect(() => {
    let cancelled = false;
    void engine.client.host<{valid: boolean; exists: boolean}>('refsBookmarkCheck', name).then(result => {
      if (!cancelled) setCheck(result);
    });
    return () => {
      cancelled = true;
    };
  }, [engine, name, version]);

  const sorted = useMemo(
    () => [...items].sort((a, b) => (byLocation ? a.location - b.location : a.name.localeCompare(b.name))),
    [items, byLocation],
  );

  const target = selected ?? (check.exists ? name : null);
  const invalid = !check.valid && !check.exists && name !== '';

  const add = async () => {
    await engine.client.host('refsBookmarkAdd', name);
    close(true);
  };

  const visit = (bookmark: string) => {
    void engine.client.host('refsBookmarkGoto', bookmark);
    showPlace({}, {bookmark: `id.${bookmark}`});
  };

  const goTo = () => {
    if (target) visit(target);
  };

  const remove = async () => {
    if (!selected) return;
    await engine.client.host('refsBookmarkRemove', selected);
    setSelected(null);
    setName('');
    void refresh();
  };

  return (
    <RefsDialog
      title={message('Bookmarks')}
      size="sm"
      footer={<CancelButton label={message('Close')} />}
      bodyClassName="flex flex-col gap-14"
    >
      <div className="flex items-end gap-8">
        <TextField
          autoFocus
          className="min-w-0 flex-auto"
          maxLength={40}
          label={<Trans message="Bookmark name" />}
          value={name}
          errorMessage={invalid ? trans(message('A bookmark name can contain only letters, digits and underscores, and must begin with a letter.')) : undefined}
          onChange={event => {
            const value = event.target.value;
            setName(value);
            setSelected(items.some(item => item.name === value) ? value : null);
          }}
        />
        <PrimaryButton label={message('Add')} disabled={!check.valid && !check.exists} onClick={add} />
      </div>
      <div className="flex items-center gap-16 text-sm">
        <span className="font-medium">
          <Trans message="Sort by" />
        </span>
        <Radio name="bookmarks-sort" value="name" checked={!byLocation} onChange={() => setByLocation(false)}>
          <Trans message="Name" />
        </Radio>
        <Radio name="bookmarks-sort" value="location" checked={byLocation} onChange={() => setByLocation(true)}>
          <Trans message="Location" />
        </Radio>
      </div>
      <div>
        <Label>
          <Trans message="Bookmarks" />
        </Label>
        <PickList
          height={150}
          items={sorted.map(item => ({key: item.name, label: item.name}))}
          selected={selected}
          onSelect={key => {
            setSelected(key);
            setName(key);
          }}
          onActivate={visit}
        />
      </div>
      <div className="flex items-center justify-between gap-8">
        <div className="flex items-center gap-8">
          <Button variant="text" size="xs" disabled={!target} onClick={goTo}>
            <Trans message="Go to" />
          </Button>
          <Button variant="text" size="xs" disabled={!target} onClick={() => target && void copyPlaceLink({}, {bookmark: `id.${target}`})}>
            <Trans message="Copy link" />
          </Button>
        </div>
        <Button variant="text" size="xs" disabled={!selected} onClick={() => void remove()}>
          <Trans message="Delete" />
        </Button>
      </div>
      <Checkbox checked={showHidden} onChange={event => setShowHidden(event.target.checked)}>
        <Trans message="Hidden bookmarks" />
      </Checkbox>
    </RefsDialog>
  );
}
