import * as React from 'react';
import { CalendarDays } from 'lucide-react';
import { cn } from '../../lib/utils';
import { day } from '../../lib/format';
import { Label } from './label';

// A date the app draws itself: the field reads "31 Dec 2026" in the app's own type,
// and the phone's date picker opens on tap. No mm/dd/yyyy, no blue segment highlight.
export function DateField({ label, value, onChange, chips, help, error, min, max, className }: {
  label: string; value: string; onChange: (v: string) => void;
  chips?: { label: string; value: string }[]; help?: string; error?: string; min?: string; max?: string; className?: string;
}) {
  const id = React.useId();
  const msgId = `${id}-msg`;
  const ref = React.useRef<HTMLInputElement>(null);

  function openPicker() {
    const el = ref.current;
    if (!el) return;
    const anyEl = el as HTMLInputElement & { showPicker?: () => void };
    if (anyEl.showPicker) { try { anyEl.showPicker(); } catch { /* tap already reached input */ } }
  }

  return (
    <div className={className}>
      <Label htmlFor={id} className="mb-2">{label}</Label>
      <div className="relative h-[52px]">
        <div className={cn('flex h-full w-full items-center justify-between rounded-field border bg-card px-3.5',
          error ? 'border-danger' : 'border-line-strong')}>
          <span className={cn('t-body', value ? 'text-ink' : 'text-ink-3')}>{value ? day(value) : '—'}</span>
          <CalendarDays size={20} strokeWidth={1.75} className="text-ink-2" aria-hidden="true" />
        </div>
        <input id={id} ref={ref} type="date" value={value} min={min} max={max}
          aria-describedby={error || help ? msgId : undefined}
          onChange={e => onChange(e.target.value)} onClick={openPicker}
          className="absolute inset-0 h-full w-full cursor-pointer rounded-field opacity-0" />
      </div>
      {chips && chips.length ? (
        <div role="group" aria-label={label} className="mt-2 flex flex-wrap gap-2">
          {chips.map(c => (
            <button key={c.value + c.label} type="button" onClick={() => onChange(c.value)} aria-pressed={c.value === value}
              className={cn('min-h-[44px] rounded-full border border-line bg-card px-4 t-label font-medium text-ink transition-colors duration-[80ms] active:bg-fill',
                c.value === value && 'border-blue bg-blue-tint text-navy')}>
              {c.label}
            </button>
          ))}
        </div>
      ) : null}
      {error ? <p id={msgId} className="mt-1.5 t-caption text-danger" role="alert">{error}</p>
        : help ? <p id={msgId} className="mt-1.5 t-caption text-ink-3">{help}</p> : null}
    </div>
  );
}
