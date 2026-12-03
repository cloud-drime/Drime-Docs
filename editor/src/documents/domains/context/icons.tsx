import {createSvgIcon} from '../../../ui';

export const LineWeightIcon = createSvgIcon(
  <g fill="none" stroke="currentColor" strokeLinecap="round">
    <path d="M4.75 6.5h14.5" strokeWidth={1} />
    <path d="M4.75 11.75h14.5" strokeWidth={2} />
    <path d="M4.75 17.5h14.5" strokeWidth={3.25} />
  </g>,
  'LineWeight',
);

export const LineDashIcon = createSvgIcon(
  <g fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round">
    <path d="M4.75 6.5h14.5" />
    <path d="M4.75 12h3.5M10.25 12h3.5M15.75 12h3.5" />
    <path d="M4.75 17.5h.01M8.375 17.5h.01M12 17.5h.01M15.625 17.5h.01M19.25 17.5h.01" strokeWidth={2} />
  </g>,
  'LineDash',
);
