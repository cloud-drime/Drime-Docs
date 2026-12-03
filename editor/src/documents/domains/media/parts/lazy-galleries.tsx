import {deferred, placeholder} from '../../../../shell/deferred';
import {preloadMediaGalleries} from '../../../../media/lazy-galleries';

const galleries = () => import('./galleries');

export const ChartsGallery = deferred(() => galleries().then(module => module.ChartsGallery), () => placeholder(160, 420));

export const SmartArtGallery = deferred(() => galleries().then(module => module.SmartArtGallery), () => placeholder(280));

export const EquationGroupGallery = deferred(
  () => import('./equation-gallery').then(module => module.EquationGroupGallery),
  ({main}) => placeholder(main === 0x00 ? 300 : 336),
);

export function preloadGalleries() {
  preloadMediaGalleries();
  [ChartsGallery, SmartArtGallery, EquationGroupGallery].forEach(part => part.preload());
}
