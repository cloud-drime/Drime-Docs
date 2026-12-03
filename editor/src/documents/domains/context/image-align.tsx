import {AlignCenterIcon, AlignLeftIcon, AlignRightIcon, WrapBehindIcon, WrapInFrontIcon, WrapInlineIcon, WrapSquareIcon, WrapTopBottomIcon} from '@drime-docs/icons';
import {message} from '../../../i18n';
import {WRAP} from '../../../media/constants';

export const IMAGE_ALIGN = [
  {side: 'left', label: message('Align left'), icon: <AlignLeftIcon size="sm" />},
  {side: 'center', label: message('Align center'), icon: <AlignCenterIcon size="sm" />},
  {side: 'right', label: message('Align right'), icon: <AlignRightIcon size="sm" />},
] as const;

export function imageAlignCommand(wrap: number | null, side: (typeof IMAGE_ALIGN)[number]['side']) {
  return wrap === WRAP.Inline ? `align-${side}` : `media.align-${side}`;
}

export const IMAGE_WRAP = [
  {id: 'media.wrap-inline', icon: <WrapInlineIcon size="sm" />},
  {id: 'media.wrap-square', icon: <WrapSquareIcon size="sm" />},
  {id: 'media.wrap-top-bottom', icon: <WrapTopBottomIcon size="sm" />},
  {id: 'media.wrap-behind', icon: <WrapBehindIcon size="sm" />},
  {id: 'media.wrap-in-front', icon: <WrapInFrontIcon size="sm" />},
];
