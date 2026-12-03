import {useEffect} from 'react';
import {type EngineDocumentType, useDocsHost} from '../host';

export function useDocumentFavicon(product: EngineDocumentType) {
  const href = useDocsHost().ui?.favicons?.[product];

  useEffect(() => {
    if (!href || typeof document === 'undefined') return;
    const links = Array.from(document.head.querySelectorAll<HTMLLinkElement>('link[rel~="icon"]'));
    const saved = links.map(link => ({link, href: link.getAttribute('href'), type: link.getAttribute('type')}));
    const added = links.length ? null : document.head.appendChild(Object.assign(document.createElement('link'), {rel: 'icon'}));
    [...links, ...(added ? [added] : [])].forEach(link => {
      link.setAttribute('href', href);
      link.setAttribute('type', href.startsWith('data:image/svg') || href.endsWith('.svg') ? 'image/svg+xml' : 'image/png');
    });
    return () => {
      added?.remove();
      saved.forEach(({link, href: previous, type}) => {
        if (previous === null) link.removeAttribute('href');
        else link.setAttribute('href', previous);
        if (type === null) link.removeAttribute('type');
        else link.setAttribute('type', type);
      });
    };
  }, [href]);
}
