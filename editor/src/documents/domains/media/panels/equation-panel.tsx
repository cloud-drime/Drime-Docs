import {message, Trans} from '../../../../i18n';
import {FIELD_FILL, FIELD_FILL_HOVER} from '../../../../ui';
import {cmd, MenuNode} from '../../../../commands/command';
import {useCommand, useCommandRunner} from '../../../../commands/command-context';
import {useEngine} from '../../../../engine/engine-context';
import {MenuRows} from '../../../../shell/menus/menu-rows';
import {ToolDropdown} from '../../../../shell/toolbar/toolbar-kit';
import {EquationGroupGallery} from '../parts/lazy-galleries';
import {EQUATION_GROUPS} from '../lib/equation-groups';
import {useInEquation} from '../lib/selection';
import {MediaPanelFrame} from '../../../../media/panels/shared';
import {Section, TextAction} from '../../../../media/parts';

const VIEW_NODES: MenuNode[] = [cmd('media.equation-linear'), cmd('media.equation-professional'), cmd('media.equation-all-linear'), cmd('media.equation-all-professional')];

const GROUP_TRIGGER = `!h-34 !rounded-lg !pl-6 !pr-8 ${FIELD_FILL} ${FIELD_FILL_HOVER}`;

function NewEquation() {
  const {enabled, run} = useCommand('media.insert-equation');
  return (
    <TextAction disabled={!enabled} onClick={() => run()}>
      <Trans message="Insert new equation" />
    </TextAction>
  );
}

export function EquationPanel() {
  const inEquation = useInEquation();
  const engine = useEngine();
  const run = useCommandRunner();
  return (
    <MediaPanelFrame title={message('Equation settings')}>
      <Section>
        <NewEquation />
        {!inEquation && (
          <p className="text-center text-sm text-muted">
            <Trans message="Place the cursor in an equation to edit it." />
          </p>
        )}
      </Section>
      <Section title={<Trans message="Structures" />}>
        <div className="flex flex-wrap gap-6">
          {EQUATION_GROUPS.map(group => (
            <ToolDropdown
              key={group.name}
              label={<Trans {...group.label} />}
              triggerClassName={GROUP_TRIGGER}
              width={group.main === 0x00 ? 320 : 356}
              trigger={
                <span className="px-4 text-sm">
                  <Trans {...group.label} />
                </span>
              }
            >
              {close => (
                <EquationGroupGallery
                  main={group.main}
                  onPick={id => {
                    close();
                    run('media.equation-symbol', id);
                    engine.focus();
                  }}
                />
              )}
            </ToolDropdown>
          ))}
        </div>
      </Section>
      <Section title={<Trans message="View" />}>
        <MenuRows nodes={VIEW_NODES} close={() => engine.focus()} />
      </Section>
    </MediaPanelFrame>
  );
}
