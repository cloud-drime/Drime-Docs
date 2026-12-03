import type {EngineHandle} from '../../../../engine/engine-context';
import {imgProps} from '../../../../media/wire';

export function applyImage(engine: EngineHandle, fields: Record<string, unknown>) {
  return engine.client.call('ImgApply', imgProps(fields));
}
