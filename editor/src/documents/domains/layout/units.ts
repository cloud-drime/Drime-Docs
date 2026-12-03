import {message, useTrans} from '../../../i18n';
import {useEngineValue} from '../../../engine/engine-context';
import {MM_PER_CM} from '../../../media/wire';

type DocUnit = 'cm' | 'pt' | 'in';

const UNIT_EVENT = 'docs:units';

function readUnit(value: unknown): DocUnit {
  return value === 'pt' || value === 'in' ? value : 'cm';
}

export function useDocumentUnit(): DocUnit {
  return useEngineValue(UNIT_EVENT, args => readUnit(args[0]), 'cm');
}

export function useUnitLabel(unit: DocUnit): string {
  const {trans} = useTrans();
  if (unit === 'in') return '"';
  return unit === 'pt' ? trans(message('pt')) : trans(message('cm'));
}

const MM_PER_INCH = 25.4;
const PT_PER_INCH = 72;
const TWIPS_PER_PT = 20;

export function toMM(value: number, unit: DocUnit): number {
  switch (unit) {
    case 'pt':
      return (value * MM_PER_INCH) / PT_PER_INCH;
    case 'in':
      return value * MM_PER_INCH;
    default:
      return value * MM_PER_CM;
  }
}

export function fromMM(mm: number, unit: DocUnit): number {
  switch (unit) {
    case 'pt':
      return parseFloat(((mm * PT_PER_INCH) / MM_PER_INCH).toFixed(3));
    case 'in':
      return parseFloat((mm / MM_PER_INCH).toFixed(3));
    default:
      return parseFloat((mm / MM_PER_CM).toFixed(4));
  }
}

export const TWIPS_PER_MM = (PT_PER_INCH * TWIPS_PER_PT) / MM_PER_INCH;

export function formatLength(mm: number, unit: DocUnit, suffix: string): string {
  return `${parseFloat(fromMM(mm, unit).toFixed(2))} ${suffix}`;
}
