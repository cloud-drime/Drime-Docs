import {useEffect, useRef} from 'react';
import {useCommandRunner} from '../../../commands/command-context';
import {HeaderFooterChip} from './header-footer-chip';
import {useLayout} from './state';

export function LayoutRuntime() {
  const inHeader = useLayout(state => state.inHeader);
  const runCommand = useCommandRunner();
  const previous = useRef(false);

  useEffect(() => {
    if (previous.current === inHeader) return;
    previous.current = inHeader;
    runCommand('layout.headerfooter-panel', inHeader);
  }, [inHeader, runCommand]);

  return <HeaderFooterChip />;
}
