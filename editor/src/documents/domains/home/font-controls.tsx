import {useEngineCall, useEngineValue} from '../../../engine/engine-context';
import {useEditorMode} from '../../../commands/command-context';
import {FontNameField, FontSizeField} from '../../../shell/fonts/font-fields';
import {textLocked, useHomeState} from './home-state';

function useTextDisabled() {
  const locked = useHomeState(textLocked);
  const editorMode = useEditorMode();
  return locked || editorMode === 'view';
}

export function FontNameControl() {
  const family = useEngineValue('asc_onFontFamily', args => (args[0] as {Name?: string} | undefined)?.Name ?? '', '');
  const mixedFont = useHomeState(state => state.mixed.font);
  const bold = useEngineValue('asc_onBold', args => !!args[0], false);
  const italic = useEngineValue('asc_onItalic', args => !!args[0], false);
  const call = useEngineCall();
  return (
    <FontNameField
      name={mixedFont ? '' : family}
      bold={bold}
      italic={italic}
      disabled={useTextDisabled()}
      onPick={(name, style) => {
        void call('put_TextPrFontName', name);
        if (style?.bold !== undefined && style.bold !== bold) void call('put_TextPrBold', style.bold);
        if (style?.italic !== undefined && style.italic !== italic) void call('put_TextPrItalic', style.italic);
      }}
    />
  );
}

export function FontSizeControl() {
  const reported = useEngineValue('asc_onFontSize', args => (typeof args[0] === 'number' ? (args[0] as number) : null), null);
  const mixedSize = useHomeState(state => state.mixed.size);
  const call = useEngineCall();
  return (
    <FontSizeField
      size={mixedSize ? null : reported}
      disabled={useTextDisabled()}
      onSize={size => void call('put_TextPrFontSize', size)}
      onStep={direction => void call(direction > 0 ? 'FontSizeIn' : 'FontSizeOut')}
    />
  );
}
