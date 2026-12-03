import {createIcon} from './icon';

export const BringForwardIcon = createIcon(
  'BringForward',
  <>
    <rect x="9.5" y="9.5" width="11" height="11" rx="2" />
    <path d="M6.5 14.5H5.5A2 2 0 0 1 3.5 12.5V5.5A2 2 0 0 1 5.5 3.5H12.5A2 2 0 0 1 14.5 5.5V6.5" strokeDasharray="1.5 3" />
  </>,
);

export const CommentMarkerIcon = createIcon(
  'CommentMarker',
  <path
    fill="currentColor"
    fillRule="evenodd"
    d="M12,3C17,3,21,6.6,21,11.2C21,15.8,17,19.4,12,19.4C10.9,19.4,9.8,19.2,8.8,18.9L4.6,20.8C4.1,21,3.6,20.6,3.8,20.1L4.9,16.9C3.7,15.4,3,13.4,3,11.2C3,6.6,7,3,12,3ZM8.25,8.9H15.75A0.75,0.75,0,0,1,15.75,10.4H8.25A0.75,0.75,0,0,1,8.25,8.9ZM8.25,12.1H12.75A0.75,0.75,0,0,1,12.75,13.6H8.25A0.75,0.75,0,0,1,8.25,12.1Z"
  />,
  {stroked: false},
);

export const CompareIcon = createIcon(
  'Compare',
  <>
    <path d="M9.75 20.25H6.5a2.5 2.5 0 0 1-2.5-2.5V6.25a2.5 2.5 0 0 1 2.5-2.5h3.25" />
    <path d="M14.25 3.75h3.25a2.5 2.5 0 0 1 2.5 2.5v11.5a2.5 2.5 0 0 1-2.5 2.5h-3.25" />
    <path d="M12 2v20M7.5 12h2M14.5 12h2" />
  </>,
);

export const ConvertIcon = createIcon(
  'Convert',
  <>
    <path d="M17 11L21 15M21 15L17 19M21 15L13 15" />
    <path d="M7 13L3 9M3 9L7 5M3 9H11" />
  </>,
);

export const DeleteColumnIcon = createIcon(
  'DeleteColumn',
  <path d="M4.75 4.75h6.5v14.5h-6.5zM4.75 12h6.5M15.25 9.75l4.5 4.5M19.75 9.75l-4.5 4.5" />,
);

export const DeleteRowIcon = createIcon(
  'DeleteRow',
  <path d="M4.75 4.75h14.5v6.5H4.75zM12 4.75v6.5M9.75 15.25l4.5 4.5M14.25 15.25l-4.5 4.5" />,
);

export const DeleteTableIcon = createIcon(
  'DeleteTable',
  <path d="M4.75 4.75h10.5v10.5H4.75zM4.75 10h10.5M10 4.75v10.5M15.75 16.25l3.5 3.5M19.25 16.25l-3.5 3.5" />,
);

export const DistributeColumnsIcon = createIcon(
  'DistributeColumns',
  <path d="M4.75 4.75v14.5M19.25 4.75v14.5M12 4.75v14.5M7.25 12h2M14.75 12h2" />,
);

export const DistributeRowsIcon = createIcon(
  'DistributeRows',
  <path d="M4.75 4.75h14.5M4.75 19.25h14.5M4.75 12h14.5M12 7.25v2M12 14.75v2" />,
);

export const DropCapIcon = createIcon(
  'DropCap',
  <>
    <path d="M4 15V6h3.2c2.4 0 4 1.8 4 4.5S9.6 15 7.2 15H4Z" />
    <path d="M14 6h6.5M14 10h6.5M14 14h6.5M4 19h16.5" />
  </>,
);

export const GroupIcon = createIcon(
  'Group',
  <>
    <rect x="3.5" y="3.5" width="10" height="10" rx="2" />
    <rect x="10.5" y="10.5" width="10" height="10" rx="2" />
  </>,
);

export const HyphenationIcon = createIcon(
  'Hyphenation',
  <>
    <path d="M4 6.5H14.5" />
    <path d="M17 6.5H18.25" />
    <path d="M4 12H7.5M10.5 12H20" />
    <path d="M4 17.5H13.5" />
  </>,
);

export const InsertColumnLeftIcon = createIcon(
  'InsertColumnLeft',
  <path d="M12.75 4.75h6.5v14.5h-6.5zM12.75 12h6.5M3.75 12h5.5M6.5 9.25v5.5" />,
);

export const InsertColumnRightIcon = createIcon(
  'InsertColumnRight',
  <path d="M4.75 4.75h6.5v14.5h-6.5zM4.75 12h6.5M14.75 12h5.5M17.5 9.25v5.5" />,
);

export const InsertRowAboveIcon = createIcon(
  'InsertRowAbove',
  <path d="M4.75 12.75h14.5v6.5H4.75zM12 12.75v6.5M12 3.75v5.5M9.25 6.5h5.5" />,
);

export const InsertRowBelowIcon = createIcon(
  'InsertRowBelow',
  <path d="M4.75 4.75h14.5v6.5H4.75zM12 4.75v6.5M12 14.75v5.5M9.25 17.5h5.5" />,
);

export const LineNumbersIcon = createIcon(
  'LineNumbers',
  <>
    <path d="M8.5 3H15.5A3.75 3.75 0 0 1 19.25 6.75V17.25A3.75 3.75 0 0 1 15.5 21H8.5A3.75 3.75 0 0 1 4.75 17.25V6.75A3.75 3.75 0 0 1 8.5 3Z" />
    <path d="M8.5 6.5V10.5M7.4 7.35 8.5 6.5" />
    <path d="M7.4 14.35C7.4 13.75 7.9 13.25 8.5 13.25S9.6 13.75 9.6 14.35C9.6 15.25 7.4 16.5 7.4 17.5H9.6" />
    <path d="M12.25 8.5H16M12.25 15.4H16" />
  </>,
);

export const ListLevelIcon = createIcon(
  'ListLevel',
  <>
    <path d="M9 6h11.5M9 12h11.5M9 18h11.5" />
    <path d="m3.5 9 3-3-3-3M3.5 21l3-3-3-3" />
  </>,
);

export const MarginsIcon = createIcon(
  'Margins',
  <>
    <path d="M8.5 3H15.5A3.75 3.75 0 0 1 19.25 6.75V17.25A3.75 3.75 0 0 1 15.5 21H8.5A3.75 3.75 0 0 1 4.75 17.25V6.75A3.75 3.75 0 0 1 8.5 3Z" />
    <path d="M8.5 7.5H15.5V16.5H8.5Z" strokeDasharray="1.5 2" />
  </>,
);

export const MultilevelListIcon = createIcon(
  'MultilevelList',
  <>
    <path d="M9 5.5h11.5M12.5 12h8M16 18.5h4.5" />
    <path d="M3.5 4v3M3.5 7h1.6M3.5 7H2" />
    <path d="M7.2 10.5h2v3h-2" />
    <path d="M11 17h2M11 20h2" />
  </>,
);

export const OrientationIcon = createIcon(
  'Orientation',
  <>
    <path d="M9.75 15.75H5.75A2.25 2.25 0 0 1 3.5 13.5V6A2.25 2.25 0 0 1 5.75 3.75H9A2.25 2.25 0 0 1 11.25 6V12.25" />
    <path d="M12 12.25H18.25A2.25 2.25 0 0 1 20.5 14.5V18A2.25 2.25 0 0 1 18.25 20.25H12A2.25 2.25 0 0 1 9.75 18V14.5A2.25 2.25 0 0 1 12 12.25Z" />
    <path d="M14.5 3.75C17.4 3.75 19.75 6.1 19.75 9" />
    <path d="M18.1 7.55 19.75 9.2 21.4 7.55" />
  </>,
);

export const RepeatHeaderIcon = createIcon(
  'RepeatHeader',
  <path d="M4.75 4.75h14.5v5H4.75zM8 14.25h8M8 18.25h8M4.75 13.25v5.5M19.25 13.25v5.5" />,
);

export const RowBreakIcon = createIcon('RowBreak', <path d="M4.75 8.75V4.75h14.5v4M4.75 15.25v4h14.5v-4M3.75 12h3M10.5 12h3M17.25 12h3" />);

export const SelectAllIcon = createIcon(
  'SelectAll',
  <>
    <rect x="3.5" y="3.5" width="17" height="17" rx="3" strokeDasharray="3 3" />
    <rect x="8" y="8" width="8" height="8" rx="1.5" />
  </>,
);

export const SelectCellIcon = createIcon(
  'SelectCell',
  <>
    <path opacity="0.35" d="M5 5h14v14H5zM5 12h14M12 5v14" />
    <path d="M5 5h7v7H5z" />
  </>,
);

export const SelectColumnIcon = createIcon(
  'SelectColumn',
  <>
    <path opacity="0.35" d="M5 5h14v14H5zM5 12h14M12 5v14" />
    <path d="M8.75 4.75h6.5v14.5h-6.5z" />
  </>,
);

export const SelectRowIcon = createIcon(
  'SelectRow',
  <>
    <path opacity="0.35" d="M5 5h14v14H5zM5 12h14M12 5v14" />
    <path d="M4.75 8.75h14.5v6.5H4.75z" />
  </>,
);

export const SendBackwardIcon = createIcon(
  'SendBackward',
  <>
    <path d="M9.5 11.5V18.5A2 2 0 0 0 11.5 20.5H18.5A2 2 0 0 0 20.5 18.5V11.5A2 2 0 0 0 18.5 9.5H17" strokeDasharray="1.5 3" />
    <rect x="3.5" y="3.5" width="11" height="11" rx="2" />
  </>,
);

export const SpacingAfterIcon = createIcon(
  'SpacingAfter',
  <>
    <path d="M6 21v-8m0 8-3-3m3 3 3-3" />
    <path d="M3 3h18M3 8h18M12 13h9M12 18h9" />
  </>,
);

export const SpacingBeforeIcon = createIcon(
  'SpacingBefore',
  <>
    <path d="M6 3v8m0-8L3 6m3-3 3 3" />
    <path d="M12 6h9M12 11h9M3 16h18M3 21h18" />
  </>,
);

export const SwatchCheckIcon = createIcon(
  'SwatchCheck',
  <path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="currentColor" strokeWidth="2.25" strokeLinecap="round" strokeLinejoin="round" />,
  {stroked: false}
);

export const TableToTextIcon = createIcon(
  'TableToText',
  <path d="M4.75 4.75h6.5v6.5h-6.5zM4.75 8h6.5M8 4.75v6.5M14.75 7h4.5M14.75 10.5h4.5M4.75 14.75h14.5M4.75 18.5h9.5" />,
);

export const TextArtIcon = createIcon(
  'TextArt',
  <>
    <path d="M4.5 19.5C4.5 19.5 8 11 12 5C16 11 19.5 19.5 19.5 19.5" />
    <path d="M8 14.5H16" />
  </>,
);

export const TextHorizontalIcon = createIcon('TextHorizontal', <path d="M4.75 7.75V5.75h14.5v2M12 5.75v12.5M9.75 18.25h4.5" />);

export const TextRotateDownIcon = createIcon('TextRotateDown', <path d="M16.25 4.75h2v14.5h-2M18.25 12H5.75M5.75 9.75v4.5" />);

export const TextRotateUpIcon = createIcon('TextRotateUp', <path d="M7.75 19.25h-2V4.75h2M5.75 12h12.5M18.25 9.75v4.5" />);

export const TextToTableIcon = createIcon(
  'TextToTable',
  <path d="M4.75 6.5h14.5M4.75 10.25h9.5M12.75 12.75h6.5v6.5h-6.5zM12.75 16h6.5M16 12.75v6.5M4.75 14h4.5M4.75 17.75h4.5" />,
);

export const UngroupIcon = createIcon(
  'Ungroup',
  <>
    <rect x="3.5" y="3.5" width="8" height="8" rx="2" />
    <rect x="12.5" y="12.5" width="8" height="8" rx="2" />
  </>,
);

export const WatermarkIcon = createIcon(
  'Watermark',
  <>
    <path d="M8.5 3H15.5A3.75 3.75 0 0 1 19.25 6.75V17.25A3.75 3.75 0 0 1 15.5 21H8.5A3.75 3.75 0 0 1 4.75 17.25V6.75A3.75 3.75 0 0 1 8.5 3Z" />
    <path d="M8.75 15.25 15.25 8.75M10.5 17 16 11.5" opacity="0.5" />
  </>,
);

export const WrapBehindIcon = createIcon(
  'WrapBehind',
  <>
    <rect x="8" y="7" width="8" height="10" rx="1.5" strokeDasharray="1.5 2.5" />
    <path d="M4 5H20M4 10H20M4 15H20M4 20H20" />
  </>,
);

export const WrapBoundaryIcon = createIcon(
  'WrapBoundary',
  <>
    <path d="M5 8 11 4 19 7 20 15 13 20 5 17Z" strokeDasharray="1.5 3" />
    <rect x="9" y="9.5" width="6" height="5" rx="1" />
  </>,
);

export const WrapInFrontIcon = createIcon(
  'WrapInFront',
  <>
    <path d="M4 5H20M4 10H20M4 15H20M4 20H20" />
    <rect x="8" y="7" width="8" height="10" rx="1.5" fill="currentColor" fillOpacity="0.15" />
  </>,
);

export const WrapInlineIcon = createIcon(
  'WrapInline',
  <>
    <path d="M4 12H7M17 12H20" />
    <path d="M4 4.5H20" />
    <path d="M4 19.5H20" />
    <rect x="8.5" y="8.5" width="7" height="7" rx="1.5" />
  </>,
);

export const WrapSquareIcon = createIcon(
  'WrapSquare',
  <>
    <path d="M4 4.5H20" />
    <path d="M4 9H6M4 12H6M4 15H6M18 9H20M18 12H20M18 15H20" />
    <path d="M4 19.5H20" />
    <rect x="8.5" y="8.5" width="7" height="7" rx="1.5" />
  </>,
);

export const WrapThroughIcon = createIcon(
  'WrapThrough',
  <>
    <path d="M4 4.5H20" />
    <path d="M4 12H6.5M17.5 12H20" />
    <path d="M4 19.5H20" />
    <path d="M4 8H20M4 16H20" strokeDasharray="1 3" />
    <rect x="8.5" y="8.5" width="7" height="7" rx="1.5" />
  </>,
);

export const WrapTightIcon = createIcon(
  'WrapTight',
  <>
    <path d="M4 4.5H20M4 8H5.5M18.5 8H20M4 16H5.5M18.5 16H20" />
    <path d="M4 19.5H20" />
    <rect x="8.5" y="8.5" width="7" height="7" rx="1.5" />
  </>,
);

export const WrapTopBottomIcon = createIcon(
  'WrapTopBottom',
  <>
    <path d="M4 4.5H20" />
    <path d="M4 19.5H20" />
    <rect x="8.5" y="8.5" width="7" height="7" rx="1.5" />
  </>,
);
