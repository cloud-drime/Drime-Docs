import type {ReactNode} from 'react';
import {createSvgIcon} from '../../../ui';

const stroke = (artwork: ReactNode, name: string) =>
  createSvgIcon(
    <g fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round">
      {artwork}
    </g>,
    name,
  );

export const LaserIcon = stroke(
  <>
    <circle cx="9" cy="15" r="2.25" />
    <path d="M10.8 13.2L19.5 4.5" />
    <path d="M9 9.25V7.5" />
    <path d="M4.75 15H3" />
    <path d="M5.05 11.05L3.9 9.9" />
    <path d="M5.05 18.95L3.9 20.1" />
    <path d="M12.95 18.95L14.1 20.1" />
  </>,
  'Laser',
);

export const StopIcon = stroke(<rect x="6.5" y="6.5" width="11" height="11" rx="2.5" />, 'Stop');

export const ClickStartIcon = stroke(
  <>
    <path d="M9.5 3.5V5.5" />
    <path d="M4.6 5.6L6 7" />
    <path d="M3.5 10.5H5.5" />
    <path d="M10 10L19.5 13.5L15.5 15.5L13.5 19.5L10 10Z" />
  </>,
  'ClickStart',
);

export const WithStartIcon = stroke(
  <>
    <rect x="3.5" y="5.5" width="17" height="5" rx="2" />
    <rect x="3.5" y="13.5" width="17" height="5" rx="2" />
  </>,
  'WithStart',
);

export const AfterStartIcon = stroke(
  <>
    <rect x="3.5" y="5.5" width="9" height="5" rx="2" />
    <rect x="11.5" y="13.5" width="9" height="5" rx="2" />
    <path d="M8 10.5V14.5C8 15.6 8.9 16 10 16H11.5" />
  </>,
  'AfterStart',
);
