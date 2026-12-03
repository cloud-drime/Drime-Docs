import {createSvgIcon} from '../../../ui';

const stroke = {fill: 'none', stroke: 'currentColor', strokeWidth: 1.5, strokeLinecap: 'round', strokeLinejoin: 'round'} as const;

export const TracePrecedentsIcon = createSvgIcon(
  <g {...stroke}>
    <circle cx="6.5" cy="17.5" r="1.75" />
    <path d="M8 16 17.25 6.75m0 0h-5m5 0v5" />
  </g>,
  'TracePrecedents',
);

export const TraceDependentsIcon = createSvgIcon(
  <g {...stroke}>
    <circle cx="17.5" cy="6.5" r="1.75" />
    <path d="M16 8 6.75 17.25m0 0h5m-5 0v-5" />
  </g>,
  'TraceDependents',
);

export const RemoveArrowsIcon = createSvgIcon(
  <g {...stroke}>
    <path d="M5.25 15.75 14.25 6.75m0 0h-4.5m4.5 0v4.5" />
    <path d="m15.25 15.25 4 4m0-4-4 4" />
  </g>,
  'RemoveArrows',
);

export const ShowFormulasIcon = createSvgIcon(
  <g {...stroke}>
    <rect x="4.75" y="4.75" width="14.5" height="14.5" rx="3.5" />
    <path d="M9.25 10.5h5.5M9.25 13.75h5.5" />
  </g>,
  'ShowFormulas',
);

export const RangeSelectIcon = createSvgIcon(
  <g {...stroke}>
    <path d="M4.75 8.25v-1.5a2 2 0 0 1 2-2h1.5M15.75 4.75h1.5a2 2 0 0 1 2 2v1.5M19.25 15.75v1.5a2 2 0 0 1-2 2h-1.5M8.25 19.25h-1.5a2 2 0 0 1-2-2v-1.5" />
    <rect x="8.75" y="8.75" width="6.5" height="6.5" rx="1.25" />
  </g>,
  'RangeSelect',
);
