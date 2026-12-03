import {message} from '../../../i18n';
import type {OfficeCommand} from '../../../commands/command';
import type {DocsDomain} from '../domain';
import {OutlineIcon} from '@drime-docs/icons';
import {useIsPanelOpen} from '../view/view-state';

export {OutlineButton} from './outline-button';
export {HeadingPlace} from './heading-place';

const NAVIGATION_COMMANDS: OfficeCommand[] = [
  {
    id: 'navigation.toggle',
    label: message('Show tabs & outlines'),
    icon: <OutlineIcon size="sm" />,
    upstream: 'ViewTab.btnNavigation',
    useCommandState: () => ({checked: useIsPanelOpen('navigation')}),
    run: ({engine, open}) => {
      open('panel:navigation');
      engine.focus();
    },
  },
];

export const navigationDomain: DocsDomain = {
  commands: NAVIGATION_COMMANDS,
  subscriptions: [],
};
