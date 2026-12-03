import type {ComponentType} from 'react';
import {BorderAllIcon, BorderBottomIcon, BorderInnerHorizontalIcon, BorderInnerIcon, BorderInnerVerticalIcon, BorderLeftIcon, BorderNoneIcon, BorderOuterIcon, BorderRightIcon, BorderTopIcon, type IconProps} from '@drime-docs/icons';
import {message} from '../../../i18n';

interface BorderPosition {
  id: string;
  letters: string;
  label: ReturnType<typeof message>;
  Icon: ComponentType<IconProps>;
}

export const BORDER_POSITIONS: BorderPosition[] = [
  {id: 'left', letters: 'l', label: message('Set outer left border only'), Icon: BorderLeftIcon},
  {id: 'inner-vertical', letters: 'c', label: message('Set vertical inner lines only'), Icon: BorderInnerVerticalIcon},
  {id: 'right', letters: 'r', label: message('Set outer right border only'), Icon: BorderRightIcon},
  {id: 'top', letters: 't', label: message('Set outer top border only'), Icon: BorderTopIcon},
  {id: 'inner-horizontal', letters: 'm', label: message('Set horizontal inner lines only'), Icon: BorderInnerHorizontalIcon},
  {id: 'bottom', letters: 'b', label: message('Set outer bottom border only'), Icon: BorderBottomIcon},
  {id: 'inner', letters: 'cm', label: message('Set inner lines only'), Icon: BorderInnerIcon},
  {id: 'outer', letters: 'lrtb', label: message('Set outer border only'), Icon: BorderOuterIcon},
  {id: 'all', letters: 'lrtbcm', label: message('Set outer border and all inner lines'), Icon: BorderAllIcon},
  {id: 'none', letters: '', label: message('Set no borders'), Icon: BorderNoneIcon},
];
