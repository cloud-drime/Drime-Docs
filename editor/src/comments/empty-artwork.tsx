import {useDocsHost} from '../host';

export function EmptyArtwork() {
  const src = useDocsHost().ui?.emptyCommentsArtwork;
  if (!src) return null;
  return <img src={src} alt="" aria-hidden className="pointer-events-none mb-14 select-none object-contain" style={{width: 140, height: 140}} draggable={false} />;
}
