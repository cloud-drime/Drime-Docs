const list = (shapes: string) => shapes.split(',');

export const SHAPE_PRESET_GROUPS: {id: string; shapes: string[]}[] = [
  {id: 'basic', shapes: list('textRect,rect,ellipse,triangle,rtTriangle,parallelogram,trapezoid,diamond,pentagon,hexagon,heptagon,octagon,decagon,dodecagon,pie,chord,teardrop,frame,halfFrame,corner,diagStripe,plus,plaque,can,cube,bevel,donut,noSmoking,blockArc,foldedCorner,smileyFace,heart,lightningBolt,sun,moon,cloud,arc,bracePair,leftBracket,rightBracket,leftBrace,rightBrace')},
  {id: 'lines', shapes: list('line,lineWithArrow,lineWithTwoArrows,bentConnector5,bentConnector5WithArrow,bentConnector5WithTwoArrows,curvedConnector3,curvedConnector3WithArrow,curvedConnector3WithTwoArrows,spline,polyline1,polyline2')},
  {id: 'arrows', shapes: list('rightArrow,leftArrow,upArrow,downArrow,leftRightArrow,upDownArrow,quadArrow,leftRightUpArrow,bentArrow,uturnArrow,leftUpArrow,bentUpArrow,curvedRightArrow,curvedLeftArrow,curvedUpArrow,curvedDownArrow,stripedRightArrow,notchedRightArrow,homePlate,chevron,rightArrowCallout,downArrowCallout,leftArrowCallout,upArrowCallout,leftRightArrowCallout,quadArrowCallout,circularArrow')},
  {id: 'callouts', shapes: list('wedgeRectCallout,wedgeRoundRectCallout,wedgeEllipseCallout,cloudCallout,borderCallout1,borderCallout2,borderCallout3,accentCallout1,accentCallout2,accentCallout3,callout1,callout2,callout3,accentBorderCallout1,accentBorderCallout2,accentBorderCallout3')},
  {id: 'rectangles', shapes: list('rect,roundRect,snip1Rect,snip2SameRect,snip2DiagRect,snipRoundRect,round1Rect,round2SameRect,round2DiagRect')},
  {id: 'stars', shapes: list('irregularSeal1,irregularSeal2,star4,star5,star6,star7,star8,star10,star12,star16,star24,star32,ribbon2,ribbon,ellipseRibbon2,ellipseRibbon,verticalScroll,horizontalScroll,wave,doubleWave')},
  {id: 'flowchart', shapes: list('flowChartProcess,flowChartAlternateProcess,flowChartDecision,flowChartInputOutput,flowChartPredefinedProcess,flowChartInternalStorage,flowChartDocument,flowChartMultidocument,flowChartTerminator,flowChartPreparation,flowChartManualInput,flowChartManualOperation,flowChartConnector,flowChartOffpageConnector,flowChartPunchedCard,flowChartPunchedTape,flowChartSummingJunction,flowChartOr,flowChartCollate,flowChartSort,flowChartExtract,flowChartMerge,flowChartOnlineStorage,flowChartDelay,flowChartMagneticTape,flowChartMagneticDisk,flowChartMagneticDrum,flowChartDisplay')},
  {id: 'math', shapes: list('mathPlus,mathMinus,mathMultiply,mathDivide,mathEqual,mathNotEqual')},
  {id: 'buttons', shapes: list('actionButtonBackPrevious,actionButtonForwardNext,actionButtonBeginning,actionButtonEnd,actionButtonHome,actionButtonInformation,actionButtonReturn,actionButtonMovie,actionButtonDocument,actionButtonSound,actionButtonHelp,actionButtonBlank')},
];

const ARROW_END = 'M 21 19L 17.5 16.5M 21 19L 17.5 21.5';
const ARROW_START = 'M 3 5L 6.5 2.5M 3 5L 6.5 7.5';
const BENT = 'M 3 5L 12 5L 12 19L 21 19';
const CURVED = 'M 3 5C 12 5 12 19 21 19';

export const TILE_GLYPHS: Record<string, string> = {
  textRect: 'M 2 2L 22 2L 22 22L 2 22ZM 7.5 8L 16.5 8M 12 8L 12 17',
  lineWithArrow: 'M 3 3L 21 21M 21 21L 13.5 19.5M 21 21L 19.5 13.5',
  lineWithTwoArrows: 'M 3 3L 21 21M 21 21L 13.5 19.5M 21 21L 19.5 13.5M 3 3L 10.5 4.5M 3 3L 4.5 10.5',
  bentConnector5WithArrow: `${BENT}${ARROW_END}`,
  bentConnector5WithTwoArrows: `${BENT}${ARROW_END}${ARROW_START}`,
  curvedConnector3WithArrow: `${CURVED}${ARROW_END}`,
  curvedConnector3WithTwoArrows: `${CURVED}${ARROW_END}${ARROW_START}`,
  spline: 'M 3 19C 6 4 11 4 13 12S 19 20 21 5',
  polyline1: 'M 3 16C 5 8 7 8 8 13S 11 20 12 13S 15 5 16 11S 19 17 21 8',
  polyline2: 'M 3 19L 8 6L 14 15L 21 4',
};
