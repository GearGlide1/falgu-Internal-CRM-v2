import * as React from 'react';
import { cn } from '../../lib/utils';

export const Input = React.forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>(function Input({ className, ...props }, ref) {
  return (
    <input ref={ref}
      className={cn('h-[52px] w-full rounded-field border border-line-strong bg-card px-3.5 t-body text-ink placeholder:text-ink-3',
        'focus-visible:border-blue focus-visible:outline-none focus-visible:shadow-[0_0_0_3px_var(--focus-ring)]',
        'disabled:bg-fill disabled:text-ink-3 disabled:border-line aria-[invalid=true]:border-danger', className)}
      {...props} />
  );
});
