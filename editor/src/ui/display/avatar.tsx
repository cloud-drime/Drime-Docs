import {ComponentPropsWithoutRef, createContext, forwardRef, useContext, useEffect, useState} from 'react';
import clsx from 'clsx';
import {Tooltip} from '../tooltip/tooltip';

export type AvatarSize = 'xs' | 'sm' | 'md' | 'lg' | 'xl';

const BOX: Record<AvatarSize, string> = {xs: 'h-18 w-18', sm: 'h-24 w-24', md: 'h-32 w-32', lg: 'h-40 w-40', xl: 'h-60 w-60'};
const INITIAL: Record<AvatarSize, number> = {xs: 8, sm: 10, md: 13, lg: 16, xl: 22};
const PALETTE_SIZE = 6;

export interface AvatarIdentity {
  name?: string;
  email?: string | null;
}

export interface AvatarPaint {
  backgroundColor: string;
  color: string;
}

export type AvatarPaintRule = (identity: AvatarIdentity) => AvatarPaint;

const AvatarPaintContext = createContext<AvatarPaintRule | null>(null);

export const AvatarPaintProvider = AvatarPaintContext.Provider;

export interface AvatarProps extends Omit<ComponentPropsWithoutRef<'span'>, 'children'> {
  src?: string | null;
  label?: string;
  firstName?: string;
  lastName?: string;
  email?: string;
  size?: AvatarSize;
  fallback?: 'initials' | 'generic';
}

export function avatarInitial(...candidates: (string | undefined)[]) {
  const source = candidates.find(candidate => candidate?.trim())?.trim().split('@')[0];
  const point = source?.codePointAt(0);
  return point ? String.fromCodePoint(point).toLocaleUpperCase() : '?';
}

function paletteSlot(identity: string) {
  let hash = 0;
  for (let index = 0; index < identity.length; index++) hash = (identity.charCodeAt(index) + ((hash << 5) - hash)) | 0;
  return (Math.abs(hash) % PALETTE_SIZE) + 1;
}

const ownPaint: AvatarPaintRule = ({name, email}) => ({
  backgroundColor: `var(--docs-avatar-${paletteSlot(name || email || '')})`,
  color: 'var(--docs-avatar-ink)',
});

export function useAvatarPaint(identity: AvatarIdentity): AvatarPaint {
  return (useContext(AvatarPaintContext) ?? ownPaint)(identity);
}

export const Avatar = forwardRef<HTMLSpanElement, AvatarProps>(function Avatar(
  {src, label, firstName, lastName, email, size = 'md', fallback = 'generic', className, style, ...props},
  ref,
) {
  const [failed, setFailed] = useState(false);
  useEffect(() => setFailed(false), [src]);
  const name = label || [firstName, lastName].filter(Boolean).join(' ');
  const showImage = !!src && !failed;
  const showInitials = !showImage && fallback === 'initials' && !!(name || email);
  const paint = useAvatarPaint({name, email});

  const avatar = (
    <span
      ref={ref}
      {...props}
      data-docs-avatar={showImage ? 'photo' : showInitials ? 'initials' : 'generic'}
      className={clsx('relative inline-flex flex-shrink-0 select-none items-center justify-center overflow-hidden rounded-[10px]', BOX[size], !showImage && !showInitials && 'bg-alt dark:bg-chip', className)}
      style={showInitials ? {...paint, ...style} : style}
    >
      {showImage ? (
        <img src={src!} alt={label ?? ''} className="block h-full w-full object-cover" onError={() => setFailed(true)} />
      ) : showInitials ? (
        <span className="font-bold leading-none" style={{fontSize: INITIAL[size]}}>
          {avatarInitial(firstName, email, label)}
        </span>
      ) : (
        <svg viewBox="0 0 48 48" className="h-full w-full text-muted" fill="currentColor" aria-hidden>
          <circle cx="24" cy="19" r="8" />
          <path d="M8 44c1.8-8.5 8.2-13 16-13s14.2 4.5 16 13z" />
        </svg>
      )}
    </span>
  );

  return label ? (
    <Tooltip label={label} placement="bottom">
      {avatar}
    </Tooltip>
  ) : (
    avatar
  );
});
