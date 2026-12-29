import * as React from 'react';
import * as CheckboxPrimitive from '@radix-ui/react-checkbox';
import { Check } from 'lucide-react';
import { cn } from '../../lib/utils';

export const Checkbox = React.forwardRef<HTMLButtonElement, React.ComponentPropsWithoutRef<typeof CheckboxPrimitive.Root>>(function Checkbox({ className, ...props }, ref) {
  return (
    <CheckboxPrimitive.Root ref={ref}
      className={cn('grid h-6 w-6 shrink-0 place-items-center rounded-md border border-line-strong bg-card',
        'data-[state=checked]:border-navy data-[state=checked]:bg-navy focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue focus-visible:ring-offset-2', className)}
      {...props}>
      <CheckboxPrimitive.Indicator><Check size={16} strokeWidth={2.5} className="text-white" /></CheckboxPrimitive.Indicator>
    </CheckboxPrimitive.Root>
  );
});
