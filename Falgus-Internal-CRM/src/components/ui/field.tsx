import * as React from 'react';
import { cn } from '../../lib/utils';
import { Icon } from '../icons';
import { Label } from './label';
import { Input } from './input';
import { Checkbox } from './checkbox';

export function Field({ label, value, onChange, type = 'text', placeholder, inputMode, autoFocus, autoComplete, help, error, maxLength, prefix, trailing, disabled, className }: {
  label: string; value: string; onChange: (v: string) => void; type?: string; placeholder?: string;
  inputMode?: 'text' | 'numeric' | 'decimal' | 'tel' | 'email' | 'search'; autoFocus?: boolean; autoComplete?: string;
  help?: string; error?: string; maxLength?: number; prefix?: React.ReactNode; trailing?: React.ReactNode; disabled?: boolean; className?: string;
}) {
  const id = React.useId();
  const msgId = `${id}-msg`;
  const hasMsg = !!(error || help);
  return (
    <div className={cn('[&+&]:mt-4', className)}>
      <Label htmlFor={id} className="mb-2">{label}</Label>
      <div className={cn((prefix || trailing) && 'relative')}>
        {prefix ? <div className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-ink-2">{prefix}</div> : null}
        <Input id={id} type={type} value={value} placeholder={placeholder} inputMode={inputMode} autoFocus={autoFocus}
          autoComplete={autoComplete} maxLength={maxLength} disabled={disabled} aria-invalid={!!error}
          aria-describedby={hasMsg ? msgId : undefined}
          onChange={e => onChange(e.target.value)} className={cn(prefix && 'pl-8', trailing && 'pr-[76px]')} />
        {trailing ? <div className="absolute right-1.5 top-1">{trailing}</div> : null}
      </div>
      {error ? <p id={msgId} className="mt-1.5 t-caption text-danger" role="alert">{error}</p>
        : help ? <p id={msgId} className="mt-1.5 t-caption text-ink-3">{help}</p> : null}
    </div>
  );
}

export function SearchField({
  value,
  onChange,
  placeholder,
  ariaLabel,
  clearLabel = 'Clear',
  autoFocus,
  className
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  ariaLabel?: string;
  clearLabel?: string;
  autoFocus?: boolean;
  className?: string;
}) {
  return (
    <div className={cn('relative flex items-center', className)}>
      <Icon name="search" size={20} className="pointer-events-none absolute left-4 text-ink-2" />
      <input
        type="search"
        inputMode="search"
        value={value}
        autoFocus={autoFocus}
        aria-label={ariaLabel || placeholder}
        placeholder={placeholder}
        onChange={e => onChange(e.target.value)}
        className={cn(
          'h-[52px] w-full rounded-full border border-line-strong bg-card pl-11 pr-12 t-body text-ink placeholder:text-ink-3',
          'transition-colors duration-fast ease-token',
          'focus-visible:border-blue focus-visible:outline-none focus-visible:shadow-[0_0_0_3px_var(--focus-ring)]'
        )}
      />
      {value ? (
        <button
          type="button"
          onClick={() => onChange('')}
          aria-label={clearLabel}
          className="absolute right-1 grid h-12 w-12 place-items-center rounded-full text-ink-2 active:bg-fill"
        >
          <Icon name="x" size={18} />
        </button>
      ) : null}
    </div>
  );
}

export function TextAreaField({ label, value, onChange, placeholder, rows = 4, help, error, maxLength, disabled, className }: {
  label: string; value: string; onChange: (v: string) => void; placeholder?: string; rows?: number;
  help?: string; error?: string; maxLength?: number; disabled?: boolean; className?: string;
}) {
  const id = React.useId();
  const msgId = `${id}-msg`;
  const hasMsg = !!(error || help);
  return (
    <div className={cn('[&+&]:mt-4', className)}>
      <Label htmlFor={id} className="mb-2">{label}</Label>
      <textarea id={id} rows={rows} value={value} placeholder={placeholder} maxLength={maxLength} disabled={disabled}
        aria-invalid={!!error} aria-describedby={hasMsg ? msgId : undefined}
        onChange={e => onChange(e.target.value)}
        className="w-full rounded-field border border-line-strong bg-card px-3.5 py-3 t-body text-ink placeholder:text-ink-3 focus-visible:border-blue focus-visible:outline-none focus-visible:shadow-[0_0_0_3px_var(--focus-ring)] disabled:border-line disabled:bg-fill disabled:text-ink-3 aria-[invalid=true]:border-danger" />
      {error ? <p id={msgId} className="mt-1.5 t-caption text-danger" role="alert">{error}</p>
        : help ? <p id={msgId} className="mt-1.5 t-caption text-ink-3">{help}</p> : null}
    </div>
  );
}

export function CheckRow({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  const id = React.useId();
  return (
    <label htmlFor={id} className="flex min-h-[52px] cursor-pointer select-none items-center gap-3">
      <Checkbox id={id} checked={checked} onCheckedChange={v => onChange(v === true)} />
      <span className="t-body text-ink">{label}</span>
    </label>
  );
}

export function FilterChips<V extends string>({
  options,
  value,
  onChange,
  ariaLabel,
  className
}: {
  options: { v: V; label: string; count?: number }[];
  value: V;
  onChange: (v: V) => void;
  ariaLabel?: string;
  className?: string;
}) {
  return (
    <div role="group" aria-label={ariaLabel} className={cn('flex flex-wrap gap-2', className)}>
      {options.map(o => {
        const active = o.v === value;
        return (
          <button
            key={o.v}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(o.v)}
            className={cn(
              'inline-flex min-h-[48px] items-center gap-2 rounded-full border px-4 t-label font-semibold transition-colors duration-fast ease-token',
              active
                ? 'border-navy bg-navy text-white'
                : 'border-line bg-card text-ink active:bg-fill'
            )}
          >
            <span>{o.label}</span>
            {typeof o.count === 'number' ? (
              <span
                className={cn(
                  'rounded-full px-2 py-0.5 t-caption font-semibold num',
                  active ? 'bg-white/20 text-white' : 'bg-fill text-ink-2'
                )}
              >
                {o.count}
              </span>
            ) : null}
          </button>
        );
      })}
    </div>
  );
}

export const Chips = FilterChips;
