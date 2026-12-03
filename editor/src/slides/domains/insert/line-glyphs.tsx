import {message} from '../../../i18n';

export const LINE_PRESETS = [
  {preset: 'line', label: message('Line'), path: 'M4.5 19.5L19.5 4.5'},
  {preset: 'lineWithArrow', label: message('Arrow'), path: 'M4.5 19.5L19.5 4.5M19.5 4.5L13 5.6M19.5 4.5L18.4 11'},
  {preset: 'bentConnector5', label: message('Elbow connector'), path: 'M4 6H12V18H20'},
  {preset: 'curvedConnector3', label: message('Curved connector'), path: 'M4 6C12 6 12 18 20 18'},
  {preset: 'spline', label: message('Curve'), path: 'M3 19C6 4 11 4 13 12S19 20 21 5'},
  {preset: 'polyline2', label: message('Polyline'), path: 'M3 19L8 6L14 15L21 4'},
  {preset: 'polyline1', label: message('Scribble'), path: 'M3 16C5 8 7 8 8 13S11 20 12 13S15 5 16 11S19 17 21 8'},
];

export function LineGlyph({path}: {path: string}) {
  return (
    <svg viewBox="0 0 24 24" width={20} height={20} fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d={path} />
    </svg>
  );
}
