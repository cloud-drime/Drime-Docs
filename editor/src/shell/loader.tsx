import {Spinner} from '../ui';
import {useDocsHost} from '../host';

export function Loader({size = 'md'}: {size?: 'sm' | 'md' | 'lg'}) {
  const host = useDocsHost();
  return <>{host.ui?.renderLoader?.(size) ?? <Spinner size={size} />}</>;
}
