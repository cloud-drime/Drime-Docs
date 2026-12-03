import {useDocsHost} from '../../../host';
import {normalizeEngineUrl} from '../../../engine/engine-session';
import {ENGINE_NAME} from './notices';

const LOGO_PATH = '/web-apps/apps/common/main/resources/img/about/';

export function OnlyofficeLogo() {
  const {isDarkMode: dark, engine} = useDocsHost();
  const engineUrl = normalizeEngineUrl(engine.url);
  if (!engineUrl) return null;
  return (
    <img
      src={`${engineUrl}${LOGO_PATH}${dark ? 'logo-white_s.svg' : 'logo_s.svg'}`}
      alt={ENGINE_NAME}
      width={147}
      height={27}
      draggable={false}
      className="block select-none"
    />
  );
}
