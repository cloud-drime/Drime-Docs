import {ReactNode} from 'react';
import {domAnimation, LazyMotion, MotionConfig} from 'framer-motion';
import {AvatarPaintProvider, type AvatarPaintRule} from './display/avatar';
import {DialogOutlet} from './overlays/dialog-store';
import {Toaster} from './toast/toaster';
import {type HostTooltip, HostTooltipProvider, TooltipGroup} from './tooltip/tooltip';

export interface DocsUiProviderProps {
  children: ReactNode;
  toaster?: boolean;
  tooltip?: HostTooltip;
  avatarPaint?: AvatarPaintRule;
}

export function DocsUiProvider({children, toaster = true, tooltip, avatarPaint}: DocsUiProviderProps) {
  return (
    <LazyMotion features={domAnimation}>
      <MotionConfig reducedMotion="user">
        <HostTooltipProvider value={tooltip ?? null}>
          <AvatarPaintProvider value={avatarPaint ?? null}>
            <TooltipGroup>
              {children}
              <DialogOutlet />
              {toaster && <Toaster />}
            </TooltipGroup>
          </AvatarPaintProvider>
        </HostTooltipProvider>
      </MotionConfig>
    </LazyMotion>
  );
}
