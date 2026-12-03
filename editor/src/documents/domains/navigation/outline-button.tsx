import {Trans, useTrans} from '../../../i18n';
import {ChromeIconButton} from '../../../shell/chrome-icon-button';
import {useCommand, useEditorMode} from '../../../commands/command-context';
import {OutlineIcon} from '@drime-docs/icons';
import {useViewFlag} from '../view/view-state';

export function OutlineButton() {
  const {label, checked, run} = useCommand('doc-tabs.panel');
  const {trans} = useTrans();
  const rulersOn = useViewFlag('rulers');
  const rulers = useEditorMode() !== 'view' && rulersOn;
  return (
    <div className="absolute z-10 max-md:hidden" style={{left: rulers ? 28 : 12, top: rulers ? 38 : 14}}>
      <ChromeIconButton size="xs" active={checked === true} label={<Trans {...label} />} ariaLabel={trans(label)} tooltipPlacement="right" data-command="doc-tabs.panel" onClick={() => run()}>
        <OutlineIcon size="sm" />
      </ChromeIconButton>
    </div>
  );
}
