import {cloneElement, ComponentType, createContext, forwardRef, HTMLAttributes, ReactElement, ReactNode, Ref, useContext, useMemo, useState} from 'react';
import clsx from 'clsx';
import {
  autoUpdate,
  flip,
  FloatingDelayGroup,
  FloatingPortal,
  offset,
  Placement,
  shift,
  useDelayGroup,
  useDismiss,
  useFloating,
  useFocus,
  useHover,
  useInteractions,
  useRole,
  useTransitionStatus,
} from '@floating-ui/react';
import {I18nProvider, message, type MessageDescriptor, useI18n, useTrans} from '../../i18n';
import {usePortalRoot} from '../overlays/portal-root';
import {mergeProps, mergeRefs} from '../utils';

const GroupedContext = createContext(false);

export function TooltipGroup({children}: {children: ReactNode}) {
  return (
    <FloatingDelayGroup delay={{open: 600, close: 0}} timeoutMs={300}>
      <GroupedContext.Provider value>{children}</GroupedContext.Provider>
    </FloatingDelayGroup>
  );
}

export interface TooltipProps extends Omit<HTMLAttributes<HTMLElement>, 'children'> {
  label: ReactNode;
  children: ReactElement;
  placement?: Placement;
  delay?: number;
  offset?: number;
  isDisabled?: boolean;
}

export type HostTooltipProps = TooltipProps & {ref?: Ref<Element>};
export type HostTooltip = ComponentType<HostTooltipProps>;

const HostTooltipContext = createContext<HostTooltip | null>(null);

export const HostTooltipProvider = HostTooltipContext.Provider;

export const Tooltip = forwardRef<Element, TooltipProps>(function Tooltip(props, ref) {
  const Hosted = useContext(HostTooltipContext);
  return Hosted ? <RoutedTooltip {...props} host={Hosted} ref={ref} /> : <OwnTooltip {...props} ref={ref} />;
});

// The host draws the bubble in its own tree, outside the editor's providers.
const RoutedTooltip = forwardRef<Element, TooltipProps & {host: HostTooltip}>(function RoutedTooltip({host: Host, children, label, isDisabled, ...rest}, ref) {
  const {locale, translate} = useI18n();
  const childRef = (children as {ref?: Ref<Element>}).ref;
  const merged = useMemo(() => mergeRefs(ref, childRef), [ref, childRef]);
  const handlers = Object.fromEntries(Object.entries(children.props as Record<string, unknown>).filter(([key]) => /^on[A-Z]/.test(key)));
  const bridged =
    label == null || typeof label === 'string' || typeof label === 'number' ? label : (
      <I18nProvider locale={locale} translate={translate}>
        {label}
      </I18nProvider>
    );
  return (
    <Host {...(mergeProps(rest as Record<string, unknown>, handlers) as Partial<HostTooltipProps>)} ref={merged} label={bridged} isDisabled={isDisabled || label == null || label === ''}>
      {children}
    </Host>
  );
});

const OwnTooltip = forwardRef<Element, TooltipProps>(function OwnTooltip(
  {label, children, placement = 'top', delay = 600, offset: distance = 6, isDisabled, className, ...rest},
  ref,
) {
  const [open, setOpen] = useState(false);
  const grouped = useContext(GroupedContext);
  const portalRoot = usePortalRoot();
  const enabled = !isDisabled && label != null && label !== '';
  const {refs, floatingStyles, context, isPositioned} = useFloating({
    open: open && enabled,
    onOpenChange: setOpen,
    placement,
    strategy: 'fixed',
    transform: false,
    whileElementsMounted: autoUpdate,
    middleware: [offset(distance), flip({padding: 8}), shift({padding: 8})],
  });
  const group = useDelayGroup(context, {enabled: grouped});
  const {getReferenceProps, getFloatingProps} = useInteractions([
    useHover(context, {enabled, move: false, delay: grouped && group.isInstantPhase ? group.delay : {open: delay, close: 0}}),
    useFocus(context, {enabled, visibleOnly: true}),
    useDismiss(context, {referencePress: true}),
    useRole(context, {role: 'tooltip'}),
  ]);
  const {isMounted, status} = useTransitionStatus(context, {duration: {open: 0, close: 60}});
  const childRef = (children as {ref?: unknown}).ref;
  const props = mergeProps(rest as Record<string, unknown>, children.props as Record<string, unknown>);

  return (
    <>
      {cloneElement(children, getReferenceProps({...props, ref: mergeRefs(refs.setReference, ref, childRef as never)}))}
      {isMounted && enabled && (
        <FloatingPortal root={portalRoot}>
          <div
            ref={refs.setFloating}
            style={{...floatingStyles, visibility: isPositioned ? undefined : 'hidden'}}
            {...getFloatingProps()}
            data-status={status}
            className={clsx(
              'docs-tooltip docs-floating pointer-events-none z-tooltip max-w-240 break-words rounded-[10px] px-10 py-5 text-xs font-medium leading-[18px] shadow-lg',
              className,
            )}
          >
            {label}
          </div>
        </FloatingPortal>
      )}
    </>
  );
});

export interface ShortcutCombo {
  key: string;
  mod?: boolean;
  alt?: boolean;
  shift?: boolean;
}

const isMacPlatform = () => typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);

export type ModifierNames = Record<'mod' | 'alt' | 'shift', string>;

const PC_MODIFIERS: ModifierNames = {mod: 'Ctrl', alt: 'Alt', shift: 'Shift'};
const MAC_MODIFIERS: ModifierNames = {mod: '⌘', alt: '⌥', shift: '⇧'};

export function modifierNames(trans: (descriptor: MessageDescriptor) => string): ModifierNames {
  return isMacPlatform() ? MAC_MODIFIERS : {mod: trans(message('Ctrl')), alt: trans(message('Alt')), shift: trans(message('Shift'))};
}

export function useModifierNames(): ModifierNames {
  const {trans} = useTrans();
  return useMemo(() => modifierNames(trans), [trans]);
}

export function shortcutKeys(combo: ShortcutCombo, names: ModifierNames = isMacPlatform() ? MAC_MODIFIERS : PC_MODIFIERS): string[] {
  const keys: string[] = [];
  if (combo.mod) keys.push(names.mod);
  if (combo.alt) keys.push(names.alt);
  if (combo.shift) keys.push(names.shift);
  keys.push(combo.key.length === 1 ? combo.key.toUpperCase() : combo.key);
  return keys;
}

export function TooltipShortcut({label, combo}: {label: ReactNode; combo?: ShortcutCombo | null}) {
  const names = useModifierNames();
  if (!combo) return <>{label}</>;
  return (
    <span className="flex items-center gap-8">
      <span>{label}</span>
      <kbd className="font-sans text-[12px] font-normal opacity-60">{shortcutKeys(combo, names).join(isMacPlatform() ? '' : '+')}</kbd>
    </span>
  );
}
