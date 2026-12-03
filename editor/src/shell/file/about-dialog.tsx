import {ReactNode, useEffect, useState} from 'react';
import {Trans} from '../../i18n';
import {Button, Dialog, DialogBody, DialogFooter, DialogHeader, useDialogContext} from '../../ui';
import {useDocsHost} from '../../host';
import {useEngine} from '../../engine/engine-context';
import {openEngineDialog} from '../engine-dialog';
import {useBrandName} from './brand';
import {ASCENSIO_CONTACT, COPYRIGHT_LINES, ENGINE_BUILD, ENGINE_NAME, ENGINE_VERSION, LAST_MODIFIED, FONT_LICENSES, THIRD_PARTY, TRADEMARK_NOTICE, UPSTREAM_SOURCES} from './legal/notices';
import {groupByYear, isWebAddress, resolveLegal} from './legal/host-legal';
import {OnlyofficeLogo} from './legal/onlyoffice-logo';

const LINK = 'block w-full rounded-lg px-10 py-8 text-left text-sm text-main hover:bg-hover';

const useLegal = () => resolveLegal(useDocsHost().legal);

function SourceLink() {
  const url = useLegal().sourceUrl;
  if (!isWebAddress(url)) return <span className="break-all font-medium">{url}</span>;
  return (
    <a className="break-all font-medium underline" href={url} target="_blank" rel="noreferrer noopener">
      {url.replace(/^https?:\/\//i, '')}
    </a>
  );
}

export function AboutDialog() {
  const {close} = useDialogContext();
  const engine = useEngine();
  const name = useBrandName();
  const open = (panel: Panel) => void openEngineDialog(engine, LegalPanelDialog, {panel});

  return (
    <Dialog size="w-[560px]">
      <DialogHeader>
        <Trans message="About :name" values={{name}} />
      </DialogHeader>
      <DialogBody>
        <div className="flex flex-col gap-10 text-sm text-main">
          <OnlyofficeLogo />
          <p>
            <Trans message=":name is a modified version of :engine. It is based on the original ONLYOFFICE software developed by Ascensio System SIA, the original developer. It is not the original software, and it is not provided, sponsored or endorsed by Ascensio System SIA." values={{name, engine: ENGINE_NAME}} />
          </p>
          <p>
            {COPYRIGHT_LINES.join('. ')}. <Trans message="Last modified in :year." values={{year: LAST_MODIFIED}} />
          </p>
          <p className="text-muted">
            <Trans message="Engine: :engine :version, build :build." values={{engine: ENGINE_NAME, version: ENGINE_VERSION, build: ENGINE_BUILD}} />
          </p>
          <p>
            <Trans message="This editor and its document engine are free software, licensed under the GNU Affero General Public License version 3 together with additional terms. You may convey them under that license. They come with no warranty, to the extent permitted by law." />
          </p>
          <p>
            <Trans message="Source code:" /> <SourceLink />
          </p>
          <p>{TRADEMARK_NOTICE}</p>
        </div>
        <div className="mt-14 flex flex-col">
          <button type="button" className={LINK} onClick={() => open('license')}>
            <Trans message="View the license and additional terms" />
          </button>
          <button type="button" className={LINK} onClick={() => open('source')}>
            <Trans message="Get the source code" />
          </button>
          <button type="button" className={LINK} onClick={() => open('modifications')}>
            <Trans message="List of modifications" />
          </button>
          <button type="button" className={LINK} onClick={() => open('thirdParty')}>
            <Trans message="Third-party notices" />
          </button>
        </div>
      </DialogBody>
      <DialogFooter>
        <Button variant="flat" color="primary" onClick={() => close()}>
          <Trans message="Close" />
        </Button>
      </DialogFooter>
    </Dialog>
  );
}

type Panel = 'license' | 'source' | 'modifications' | 'thirdParty';

function LegalPanelDialog({panel}: {panel: Panel}) {
  const {close} = useDialogContext();
  return (
    <Dialog size="w-[680px]">
      <DialogHeader>
        {panel === 'license' && <Trans message="License and additional terms" />}
        {panel === 'source' && <Trans message="Source code" />}
        {panel === 'modifications' && <Trans message="List of modifications" />}
        {panel === 'thirdParty' && <Trans message="Third-party notices" />}
      </DialogHeader>
      <DialogBody>
        <div className="docs-scrollbar max-h-[min(560px,64vh)] overflow-y-auto text-sm text-main">
          {panel === 'license' && <LicenseText />}
          {panel === 'source' && <SourcePanel />}
          {panel === 'modifications' && <ModificationsPanel />}
          {panel === 'thirdParty' && <ThirdPartyPanel />}
        </div>
      </DialogBody>
      <DialogFooter>
        <Button variant="flat" color="primary" onClick={() => close()}>
          <Trans message="Close" />
        </Button>
      </DialogFooter>
    </Dialog>
  );
}

function LicenseText() {
  const [text, setText] = useState('');
  useEffect(() => {
    void import('./legal/agpl-3.0-with-additional-terms.txt?raw').then(module => setText(module.default));
  }, []);
  return <pre className="whitespace-pre-wrap break-words font-mono text-xs text-main">{text}</pre>;
}

function SourcePanel() {
  return (
    <div className="flex flex-col gap-12">
      <p>
        <Trans message="The complete source code of this editor and of its engine host is available at no charge:" /> <SourceLink />
      </p>
      <p>
        <Trans message="The source of the engine at the exact revisions in use is available below, at no charge." />
      </p>
      <dl className="flex flex-col gap-6">
        {UPSTREAM_SOURCES.map(source => (
          <div key={source.name}>
            <dt className="font-medium">{source.name}</dt>
            <dd className="break-all text-xs">
              <a className="underline" href={source.url} target="_blank" rel="noreferrer noopener">
                {source.url}
              </a>
            </dd>
          </div>
        ))}
      </dl>
      <p className="text-xs text-muted">{ASCENSIO_CONTACT}</p>
    </div>
  );
}

function ModificationsPanel() {
  const groups = groupByYear(useLegal().modifications);
  return (
    <div className="flex flex-col gap-16">
      {groups.map(group => (
        <section key={group.year} className="flex flex-col gap-8">
          <p className="font-medium">
            <Trans message="Modified in :year. The main changes:" values={{year: group.year}} />
          </p>
          <ul className="flex list-disc flex-col gap-8 pl-18">
            {group.rows.map((row, index) => (
              <li key={index}>
                <div>{row.what}</div>
                {row.where && <div className="break-words text-xs text-muted">{row.where}</div>}
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

function ThirdPartyPanel() {
  return (
    <div className="flex flex-col gap-10">
      <p>
        <Trans message="The engine includes third-party components under their own licenses, among them:" />
      </p>
      <ul className="grid grid-cols-1 gap-x-16 gap-y-2 sm:grid-cols-2">
        {THIRD_PARTY.map(([name, license]) => (
          <Item key={name} name={name} license={license} />
        ))}
      </ul>
      <p className="text-xs text-muted">
        <Trans message="The complete list is in the 3rd-Party.txt file of the engine release. The components of this editor are listed in the THIRD_PARTY_NOTICES file of its source code." />
      </p>
      <p>
        <Trans message="Font licenses: the fonts the editor offers are open fonts, each under its own license:" />
      </p>
      <ul className="grid grid-cols-1 gap-x-16 gap-y-2 sm:grid-cols-2">
        {FONT_LICENSES.map(([name, license]) => (
          <Item key={name} name={name} license={license} />
        ))}
      </ul>
      <p className="text-xs text-muted">
        <Trans message="Every family, its license and its source are listed in the NOTICE file of the font pack, served with the engine beside the full license texts." />
      </p>
    </div>
  );
}

function Item({name, license}: {name: ReactNode; license: ReactNode}) {
  return (
    <li className="flex justify-between gap-10">
      <span>{name}</span>
      <span className="text-muted">{license}</span>
    </li>
  );
}
