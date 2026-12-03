import {deferred, placeholder} from '../shell/deferred';

const galleries = () => import('./galleries');

export const ShapesGallery = deferred(() => galleries().then(module => module.ShapesGallery), () => placeholder(288, 320));

export const TextArtGallery = deferred(() => galleries().then(module => module.TextArtGallery), () => placeholder(248));

export const TextArtTransformGallery = deferred(() => galleries().then(module => module.TextArtTransformGallery), () => placeholder(264));

export function preloadMediaGalleries() {
  [ShapesGallery, TextArtGallery, TextArtTransformGallery].forEach(part => part.preload());
}
