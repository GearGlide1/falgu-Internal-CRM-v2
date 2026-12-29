import * as React from 'react';
import * as DialogPrimitive from '@radix-ui/react-dialog';
import { cn } from '../../lib/utils';
import { Icon } from '../icons';

// Radix Dialog, drawn as a bottom sheet on phones and a centred dialog from 768px+.
export function BottomSheet({
  open,
  title,
  onClose,
  children,
  actions,
  className
}: {
  open: boolean;
  title: string;
  onClose: () => void;
  children?: React.ReactNode;
  actions?: React.ReactNode;
  className?: string;
}) {
  return (
    <DialogPrimitive.Root open={open} onOpenChange={o => { if (!o) onClose(); }}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-[60] bg-[var(--scrim)] data-[state=open]:animate-[fade_180ms_var(--ease)]" />
        <DialogPrimitive.Content
          aria-describedby={undefined}
          className={cn(
            'sheet-scroll fixed inset-x-0 bottom-0 z-[60] max-h-[90dvh] overflow-y-auto rounded-t-sheet bg-card px-4 pb-[calc(24px+env(safe-area-inset-bottom))] pt-2 shadow-sheet focus:outline-none',
            'data-[state=open]:animate-[sheetUp_220ms_var(--ease)]',
            'md:inset-x-auto md:bottom-auto md:left-1/2 md:top-1/2 md:w-[480px] md:-translate-x-1/2 md:-translate-y-1/2 md:rounded-sheet md:p-6 md:data-[state=open]:animate-[fade_180ms_var(--ease)]',
            className
          )}
        >
          <div className="mx-auto mb-3 mt-1 h-1 w-10 rounded-full bg-line-strong md:hidden" aria-hidden="true" />
          <div className="flex items-start justify-between gap-2">
            <DialogPrimitive.Title className="t-title text-ink">{title}</DialogPrimitive.Title>
            <DialogPrimitive.Close asChild>
              <button
                type="button"
                aria-label="Close"
                className="-mr-2 -mt-1 grid h-12 w-12 shrink-0 place-items-center rounded-full text-ink-2 active:bg-fill"
              >
                <Icon name="x" size={20} />
              </button>
            </DialogPrimitive.Close>
          </div>
          <div className="mt-3">{children}</div>
          {actions ? <div className="mt-6 flex flex-col gap-2">{actions}</div> : null}
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}

export const Sheet = BottomSheet;
