import {deferred} from '../../shell/deferred';

export const LazyLinkCard = deferred(() => import('./link-card').then(module => module.LinkCard), () => <div className="h-[44px] w-[340px] max-w-[calc(100vw-16px)]" />);
