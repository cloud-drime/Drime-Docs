import {message, type MessageDescriptor} from '../../../i18n';

export interface EngineResult {
  ok: boolean;
  error: string | null;
}

const ERRORS: Record<string, MessageDescriptor> = {
  DataRange: message('The data range is not valid'),
  InvalidReference: message('The data range is not valid'),
  ErrorInFormula: message('The data range is not valid'),
  NoValues: message('The data range has no values'),
  NoSingleRowCol: message('Pick a single row or column'),
  MaxDataSeries: message('A chart can show at most 255 series'),
  MaxDataPoints: message('A series can have at most 4096 points'),
  StockChart: message('A stock chart needs four columns in this order: open, high, low, close'),
  ComboSeries: message('A combo chart needs at least two series'),
  SecondaryAxis: message('This series cannot move to a secondary axis'),
  LocationOrDataRange: message('The location or data range is not valid'),
  ProtectedRange: message('Objects on this sheet are protected'),
};

export function chartError(code: string | null | undefined): MessageDescriptor {
  return (code && ERRORS[code]) || message('This change could not be applied');
}
