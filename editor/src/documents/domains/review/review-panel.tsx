import {ReactNode} from 'react';
import clsx from 'clsx';
import {PillTabs, Switch} from '../../../ui';
import {message, Trans} from '../../../i18n';
import {CheckIcon, ReviewIcon} from '@drime-docs/icons';
import {useCommand, useCommandRunner} from '../../../commands/command-context';
import {PanelHeader} from '../../../shell/panels/panel-header';
import {useReviewState} from './review-store';

function Section({title, children}: {title: ReactNode; children: ReactNode}) {
  return (
    <section className="flex flex-col gap-2 px-8 pb-12">
      <h3 className="px-10 pb-4 text-xs font-medium text-muted">{title}</h3>
      {children}
    </section>
  );
}

function CommandRow({id}: {id: string}) {
  const {command, enabled, checked, label, run} = useCommand(id);
  return (
    <button type="button" data-command={id} disabled={!enabled} className="flex h-40 w-full items-center gap-12 rounded-[10px] px-10 text-left text-sm text-main enabled:hover:bg-hover disabled:opacity-40" onClick={() => run()}>
      <span className="flex h-20 w-20 flex-shrink-0 items-center justify-center">{command.icon}</span>
      <span className="min-w-0 flex-auto truncate">
        <Trans {...label} />
      </span>
      {checked === true && <CheckIcon size="sm" className="flex-shrink-0" />}
    </button>
  );
}

function TrackRow() {
  const {enabled, checked, run} = useCommand('review.track');
  return (
    <div className="flex h-40 items-center px-10">
      <Switch checked={checked === true} disabled={!enabled} onChange={() => run()}>
        <span className="text-sm">
          <Trans message="Track changes" />
        </span>
      </Switch>
    </div>
  );
}

function TrackScope() {
  const state = useReviewState();
  const run = useCommandRunner();
  const {enabled} = useCommand('review.track');
  return (
    <div className={clsx('px-10 pb-4', !enabled && 'pointer-events-none opacity-40')}>
      <PillTabs<'me' | 'everyone'>
        size="sm"
        fullWidth
        value={state.trackGlobal ? 'everyone' : 'me'}
        onChange={scope => run(`review.track-${state.track ? 'on' : 'off'}-${scope}`)}
        items={[
          {key: 'me', label: <Trans message="Just for me" />},
          {key: 'everyone', label: <Trans message="For everyone" />},
        ]}
      />
    </div>
  );
}

export function ReviewPanel() {
  const run = useCommandRunner();
  return (
    <div className="flex h-full min-h-0 flex-auto flex-col text-main">
      <PanelHeader icon={<ReviewIcon size="sm" />} title={<Trans message="Review" />} closeLabel={message('Close review')} onClose={() => run('review.panel')} />
      <div className="docs-scrollbar min-h-0 flex-auto overflow-y-auto pt-8">
        <Section title={<Trans message="Track changes" />}>
          <TrackRow />
          <TrackScope />
        </Section>
        <Section title={<Trans message="Show" />}>
          <CommandRow id="review.display-markup" />
          <CommandRow id="review.display-simple" />
          <CommandRow id="review.display-final" />
          <CommandRow id="review.display-original" />
        </Section>
        <Section title={<Trans message="Changes" />}>
          <CommandRow id="review.previous-change" />
          <CommandRow id="review.next-change" />
          <CommandRow id="review.accept-current" />
          <CommandRow id="review.accept-all" />
          <CommandRow id="review.reject-current" />
          <CommandRow id="review.reject-all" />
        </Section>
        <Section title={<Trans message="Compare" />}>
          <CommandRow id="review.compare" />
          <CommandRow id="review.combine" />
          <CommandRow id="review.compare-settings" />
        </Section>
        <Section title={<Trans message="Protection" />}>
          <CommandRow id="file.protect-document" />
        </Section>
      </div>
    </div>
  );
}
