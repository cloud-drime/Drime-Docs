import {useEffect, useState} from 'react';
import {Trans} from '../../../i18n';
import {useEngine} from '../../../engine/engine-context';
import {OptionRow} from '../../../shell/menus/option-row';
import {listMacros, type MacroList} from './macros-store';
import {openMacros, runMacroWithConsent} from './run';

export function RunMacroRows({close}: {close: () => void}) {
  const engine = useEngine();
  const [list, setList] = useState<MacroList | null>(null);

  useEffect(() => {
    let live = true;
    void listMacros(engine).then(found => live && setList(found));
    return () => {
      live = false;
    };
  }, [engine]);

  if (!list) return <div className="h-40" />;

  if (!list.macros.length) {
    return (
      <OptionRow
        label={<Trans message="No macros yet. Create one…" />}
        onSelect={() => {
          close();
          void openMacros(engine);
        }}
      />
    );
  }

  return (
    <div>
      {list.macros.map(macro => (
        <OptionRow
          key={macro.guid}
          label={macro.name.trim() || <Trans message="Macro" />}
          disabled={!list.canEdit}
          dataValue={macro.guid}
          onSelect={() => {
            close();
            void runMacroWithConsent(engine, macro);
          }}
        />
      ))}
    </div>
  );
}
