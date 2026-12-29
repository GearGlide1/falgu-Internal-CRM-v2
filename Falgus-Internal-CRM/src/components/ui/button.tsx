import * as React from 'react';
import { Slot } from '@radix-ui/react-slot';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '../../lib/utils';
import { Icon, type IconName } from '../icons';

const buttonVariants = cva(
  'inline-flex items-center justify-center gap-2 rounded-full font-semibold tracking-[0.01em] transition-colors duration-fast ease-token focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue focus-visible:ring-offset-2 focus-visible:ring-offset-page disabled:pointer-events-none disabled:border-transparent disabled:bg-fill disabled:text-ink-3',
  {
    variants: {
      variant: {
        primary: 'bg-navy text-white active:bg-navy-pressed',
        secondary: 'border border-navy bg-transparent text-navy active:bg-blue-tint',
        tonal: 'bg-blue-tint text-navy active:bg-blue-tint2',
        destructive: 'border border-danger bg-transparent text-danger active:bg-danger-tint',
        'destructive-fill': 'bg-danger text-white active:opacity-90',
        text: 'bg-transparent text-blue-text active:bg-blue-tint'
      },
      size: {
        default: 'min-h-[52px] px-6 t-btn',
        md: 'min-h-[48px] px-6 t-btn',
        sm: 'min-h-[48px] px-4 text-[14px] tracking-normal',
        block: 'min-h-[52px] w-full px-6 t-btn'
      }
    },
    defaultVariants: { variant: 'primary', size: 'default' }
  }
);

export type ButtonProps = React.ButtonHTMLAttributes<HTMLButtonElement> & VariantProps<typeof buttonVariants> & {
  label?: string; loading?: boolean; icon?: IconName; disabledReason?: string; block?: boolean; small?: boolean; asChild?: boolean;
};

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  { label, variant = 'primary', size, loading, icon, disabledReason, block, small, asChild, className, children, disabled, ...props }, ref
) {
  const reasonId = React.useId();
  const resolvedSize = size ?? (block ? 'block' : small ? 'sm' : variant === 'text' ? 'md' : 'default');
  if (asChild) {
    return <Slot className={cn(buttonVariants({ variant, size: resolvedSize }), className)} {...props}>{children}</Slot>;
  }
  const isDisabled = disabled || loading;
  const body = children ?? label;
  const btn = (
    <button ref={ref} type={props.type ?? 'button'}
      className={cn(buttonVariants({ variant, size: resolvedSize }), className)}
      disabled={isDisabled}
      aria-disabled={isDisabled || undefined}
      aria-describedby={disabledReason && isDisabled ? reasonId : props['aria-describedby']}
      {...props}>
      {loading ? (
        <span className="h-[18px] w-[18px] shrink-0 animate-spin rounded-full border-2 border-current border-t-transparent opacity-80" aria-hidden="true" />
      ) : icon ? <Icon name={icon} size={20} /> : null}
      {body}
    </button>
  );
  if (!disabledReason) return btn;
  return (
    <div className={cn(block && 'w-full')}>
      {btn}
      {isDisabled ? <p id={reasonId} className="mt-1.5 t-caption text-ink-3">{disabledReason}</p> : null}
    </div>
  );
});
