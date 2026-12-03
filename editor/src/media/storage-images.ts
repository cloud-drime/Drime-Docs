import type {FilePickRequest, PickedFiles} from '../host';
import type {EngineHandle} from '../engine/engine-context';

export async function pickStorageImages(engine: EngineHandle, request: Omit<FilePickRequest, 'kind' | 'maxBytes'> = {}): Promise<PickedFiles | null> {
  const pick = engine.host.files.pick;
  if (!pick) return null;
  const limit = await engine.client.host<number | null>('imageUploadLimit').catch(() => null);
  return pick({...request, kind: 'image', maxBytes: typeof limit === 'number' && limit > 0 ? limit : undefined});
}
