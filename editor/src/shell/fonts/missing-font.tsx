import {useEffect, useState} from 'react';
import clsx from 'clsx';
import {InfoCircleIcon} from '@drime-docs/icons';
import {message, Trans, useTrans} from '../../i18n';
import {Tooltip} from '../../ui';
import {useEngine, type EngineHandle} from '../../engine/engine-context';
import {useFontModel} from './font-catalogue';

function fontFamilies(name: string): string[] {
  return name
    .split(/[;,]/)
    .map(part => part.trim().replace(/^['"]+|['"]+$/g, ''))
    .filter(Boolean);
}

export function firstFontFamily(name: string): string {
  return fontFamilies(name)[0] ?? name;
}

const substitutes = new WeakMap<EngineHandle, Map<string, Promise<string | null>>>();

export function useFontSubstitute(name: string) {
  const engine = useEngine();
  const [substitute, setSubstitute] = useState<string | null>(null);
  useEffect(() => {
    if (!name) {
      setSubstitute(null);
      return;
    }
    let cache = substitutes.get(engine);
    if (!cache) {
      cache = new Map();
      substitutes.set(engine, cache);
    }
    let job = cache.get(name);
    if (!job) {
      job = engine.client.host<string | null>('fontSubstitute', name).catch(() => null);
      cache.set(name, job);
    }
    let live = true;
    void job.then(found => live && setSubstitute(found));
    return () => {
      live = false;
    };
  }, [engine, name]);
  return substitute;
}

export function useMetricSubstitute(name: string) {
  const substitute = useFontSubstitute(name);
  const {substitutes} = useFontModel();
  const declared = substitutes[firstFontFamily(name)];
  return declared?.metric && substitute === declared.family ? substitute : null;
}

function useMissingFontText(name: string) {
  const substitute = useFontSubstitute(name);
  const metric = useMetricSubstitute(name);
  const families = fontFamilies(name);
  const lead = metric
    ? message(':missing is shown with :font, which has the same metrics, so line breaks and pages stay as in the original.', {values: {missing: firstFontFamily(name), font: metric}})
    : substitute
      ? message("This font is not available. :font is shown instead.", {values: {font: substitute}})
      : message("This font is not available. A similar font is shown instead.");
  const chain = families.length > 1 ? message('Fonts set in the document: :fonts', {values: {fonts: families.join(', ')}}) : null;
  return {lead, chain, metric: !!metric};
}

export function MissingFontMarker({name, className}: {name: string; className?: string}) {
  const {trans} = useTrans();
  const {lead, chain, metric} = useMissingFontText(name);
  return (
    <Tooltip
      placement="bottom"
      label={
        <span className="flex max-w-[260px] flex-col gap-2">
          <span>
            <Trans {...lead} />
          </span>
          {chain && (
            <span className="opacity-80">
              <Trans {...chain} />
            </span>
          )}
        </span>
      }
    >
      <span
        role="img"
        tabIndex={0}
        aria-label={[trans(lead), chain && trans(chain)].filter(Boolean).join(' ')}
        data-missing-font={name}
        data-metric-substitute={metric || undefined}
        className={clsx('flex flex-shrink-0 items-center justify-center rounded-full outline-none focus-visible:ring-2 focus-visible:ring-primary/50', className)}
        onMouseDown={event => event.preventDefault()}
        onClick={event => event.stopPropagation()}
      >
        <InfoCircleIcon size="xs" />
      </span>
    </Tooltip>
  );
}
