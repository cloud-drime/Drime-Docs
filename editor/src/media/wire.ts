import {COLOR, FILL} from './constants';
import type {WireColor} from './drawing';

export const obj = (name: string, fields: Record<string, unknown> = {}) => ({__c: `Asc.${name}`, __new: true, ...fields});

export const imgProps = (fields: Record<string, unknown>) => obj('asc_CImgProperty', fields);
export const shapeProps = (fields: Record<string, unknown>) => obj('asc_CShapeProperty', fields);

export const hexToRgb = (hex: string) => {
  let value = hex.replace('#', '');
  if (value.length === 3) value = value.replace(/(.)/g, '$1$1');
  const n = parseInt(value, 16);
  return {r: n >> 16, g: (n >> 8) & 0xff, b: n & 0xff};
};

export function colorFromHex(hex: string) {
  const {r, g, b} = hexToRgb(hex);
  return obj('asc_CColor', {Type: COLOR.Srgb, R: r, G: g, B: b, A: 255});
}

export function hexFromWire(color: WireColor | null | undefined): string | null {
  if (!color || color.R === undefined) return null;
  const channel = (n?: number) => (n ?? 0).toString(16).padStart(2, '0');
  return `#${channel(color.R)}${channel(color.G)}${channel(color.B)}`;
}

export function solidFill(hex: string) {
  return obj('asc_CShapeFill', {Type: FILL.Solid, Fill: obj('asc_CFillSolid', {Color: colorFromHex(hex)})});
}

export const noFill = () => obj('asc_CShapeFill', {Type: FILL.NoFill});

export const MM_PER_CM = 10;
export const mmToCm = (mm: number | null | undefined) => (mm === null || mm === undefined ? 0 : mm / MM_PER_CM);
export const cmToMm = (cm: number) => cm * MM_PER_CM;
export const PT_PER_MM = 72 / 25.4;
export const mmToPt = (mm: number) => mm * PT_PER_MM;
export const ptToMm = (pt: number) => pt / PT_PER_MM;
const DEG_PER_RAD = 180 / 3.14159265358979;
export const radToDeg = (rad: number) => (rad || 0) * DEG_PER_RAD;
export const degToRad = (deg: number) => deg / DEG_PER_RAD;
