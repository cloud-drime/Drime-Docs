import type {SlidesDomain} from '../domain';
import {LazyLinkCard} from '../../../media/links/lazy';
import {SlideLinks} from './slide-links';

export const linksDomain: SlidesDomain = {
  commands: [],
  subscriptions: [],
  runtime: SlideLinks,
  preload: () => LazyLinkCard.preload(),
};
