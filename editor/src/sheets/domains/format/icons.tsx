import {createSvgIcon} from '../../../ui';

const STROKE = {fill: 'none', stroke: 'currentColor', strokeWidth: 1.5, strokeLinecap: 'round', strokeLinejoin: 'round'} as const;

export const DecimalDecreaseIcon = createSvgIcon(
  <g {...STROKE}>
    <path d="M4 12.5v.01" />
    <rect x="7.5" y="4.5" width="5" height="8" rx="2.5" />
    <path d="M20 18h-8.5m0 0 2.5-2.5M11.5 18l2.5 2.5" />
  </g>,
  'DecimalDecrease',
);

export const DecimalIncreaseIcon = createSvgIcon(
  <g {...STROKE}>
    <path d="M3.5 12.5v.01" />
    <rect x="6.25" y="4.5" width="4.5" height="8" rx="2.25" />
    <rect x="13.25" y="4.5" width="4.5" height="8" rx="2.25" />
    <path d="M7 18h12.5m0 0L17 15.5m2.5 2.5L17 20.5" />
  </g>,
  'DecimalIncrease',
);

export const NumberFormatIcon = createSvgIcon(
  <g {...STROKE}>
    <path d="M3.5 9.25 5.75 7.5v9" />
    <path d="M9.5 9a2.25 2.25 0 0 1 4.1-1.15c.65 1.05-.15 2.2-.95 3.05L9.5 16.5h4.25" />
    <path d="M16.5 7.5h3.75l-2.25 3.25a2.6 2.6 0 1 1-1.9 4.75" />
  </g>,
  'NumberFormat',
);

export const WrapOverflowIcon = createSvgIcon(
  <g {...STROKE}>
    <path d="M4 5h16M4 17h5" />
    <path d="M4 11h16m0 0-2-2m2 2-2 2" />
  </g>,
  'WrapOverflow',
);

export const WrapClipIcon = createSvgIcon(
  <g {...STROKE}>
    <path d="M4 5h12M4 11h12M4 17h5M20 3v18" />
  </g>,
  'WrapClip',
);

export const TiltUpIcon = createSvgIcon(
  <g {...STROKE}>
    <path d="M4 20h16" />
    <path d="M6 16 17 5m0 0h-5m5 0v5" />
  </g>,
  'TiltUp',
);

export const TiltDownIcon = createSvgIcon(
  <g {...STROKE}>
    <path d="M4 4h16" />
    <path d="m6 8 11 11m0 0h-5m5 0v-5" />
  </g>,
  'TiltDown',
);

export const StackVerticalIcon = createSvgIcon(
  <g {...STROKE}>
    <path d="M9.5 3.75h5M12 3.75v5M9.5 11h5M12 11v5" />
    <path d="M12 19v1.5" />
  </g>,
  'StackVertical',
);

export const BorderDiagonalDownIcon = createSvgIcon(
  <g {...STROKE}>
    <rect x="3.75" y="3.75" width="16.5" height="16.5" rx="2.5" strokeDasharray="0.01 3" />
    <path d="m4.5 4.5 15 15" />
  </g>,
  'BorderDiagonalDown',
);

export const BorderDiagonalUpIcon = createSvgIcon(
  <g {...STROKE}>
    <rect x="3.75" y="3.75" width="16.5" height="16.5" rx="2.5" strokeDasharray="0.01 3" />
    <path d="m4.5 19.5 15-15" />
  </g>,
  'BorderDiagonalUp',
);

export const AlternatingColorsIcon = createSvgIcon(
  <g {...STROKE}>
    <rect x="3.5" y="4" width="17" height="16" rx="3" />
    <path d="M3.5 9.5h17M3.5 14.5h17" />
    <path d="M6 12h12" strokeWidth="3" opacity="0.35" />
  </g>,
  'AlternatingColors',
);

export const CellStylesIcon = createSvgIcon(
  <g {...STROKE}>
    <rect x="3.5" y="4.5" width="7.5" height="6" rx="1.5" />
    <rect x="13" y="4.5" width="7.5" height="6" rx="1.5" />
    <rect x="3.5" y="13.5" width="7.5" height="6" rx="1.5" />
    <path d="M16.75 13.5v6M13.75 16.5h6" />
  </g>,
  'CellStyles',
);

export const ConditionalFormatIcon = createSvgIcon(
  <g {...STROKE}>
    <rect x="3.5" y="3.5" width="12" height="12" rx="2.5" />
    <path d="M3.5 9.5h12M9.5 3.5v12" />
    <path d="M14.5 20.5h6v-6" />
    <path d="M18.5 12.5v-1" />
  </g>,
  'ConditionalFormat',
);
