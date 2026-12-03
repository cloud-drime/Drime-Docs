import {act, forwardRef, type ReactNode} from 'react';
import {createRoot, type Root} from 'react-dom/client';
import {afterEach, beforeEach, describe, expect, it, vi} from 'vitest';
import {I18nProvider, Trans} from '../../../src/i18n';
import {DocsUiProvider} from '../../../src/ui/docs-ui-provider';
import {type HostTooltip, Tooltip, TooltipShortcut} from '../../../src/ui/tooltip/tooltip';

(globalThis as {IS_REACT_ACT_ENVIRONMENT?: boolean}).IS_REACT_ACT_ENVIRONMENT = true;

const GERMAN: Record<string, string> = {Bold: 'Fett', Ctrl: 'Strg', Shift: 'Umschalt'};
const translate = ({message}: {message: string}) => GERMAN[message] ?? message;

let roots: Root[] = [];
let bubble: HTMLElement;
let labels: ReactNode[] = [];

const HostBubble: HostTooltip = forwardRef(function HostBubble({label, children}, _ref) {
  labels.push(label);
  return children;
});

function renderInto(element: HTMLElement, node: ReactNode) {
  const root = createRoot(element);
  roots.push(root);
  act(() => root.render(node));
}

beforeEach(() => {
  labels = [];
  bubble = document.createElement('div');
  document.body.append(bubble);
});

afterEach(() => {
  act(() => roots.forEach(root => root.unmount()));
  roots = [];
  document.body.innerHTML = '';
  vi.unstubAllGlobals();
});

describe('a tooltip drawn by the host', () => {
  it('keeps the editor language when the host renders the label in its own tree', () => {
    vi.stubGlobal('navigator', {platform: 'Win32', userAgent: ''});
    const trigger = document.createElement('div');
    document.body.append(trigger);
    renderInto(
      trigger,
      <I18nProvider locale="de" translate={translate}>
        <DocsUiProvider toaster={false} tooltip={HostBubble}>
          <Tooltip label={<TooltipShortcut label={<Trans message="Bold" />} combo={{key: 'B', mod: true, shift: true}} />}>
            <button type="button">B</button>
          </Tooltip>
        </DocsUiProvider>
      </I18nProvider>,
    );
    renderInto(bubble, <>{labels.at(-1)}</>);
    expect(bubble.textContent).toBe('FettStrg+Umschalt+B');
  });

  it('passes a plain text label through unchanged', () => {
    const trigger = document.createElement('div');
    document.body.append(trigger);
    renderInto(
      trigger,
      <DocsUiProvider toaster={false} tooltip={HostBubble}>
        <Tooltip label="report.docx">
          <button type="button">name</button>
        </Tooltip>
      </DocsUiProvider>,
    );
    expect(labels.at(-1)).toBe('report.docx');
  });
});
