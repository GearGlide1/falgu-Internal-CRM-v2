import * as React from 'react';
import { cn } from '../../lib/utils';
import { Icon, type IconName } from '../icons';

export function Card({ children, flush, className, style }: { children: React.ReactNode; flush?: boolean; className?: string; style?: React.CSSProperties }) {
  return (
    <div className={cn('rounded-card border border-line bg-card', flush ? 'overflow-hidden p-0' : 'p-4', className)} style={style}>
      {children}
    </div>
  );
}

export function Hero({
  label,
  value,
  sub,
  badge,
  action,
  tone = 'navy',
  className,
  children
}: {
  label: React.ReactNode;
  value: React.ReactNode;
  sub?: React.ReactNode;
  badge?: React.ReactNode;
  action?: React.ReactNode;
  tone?: 'navy' | 'surface';
  className?: string;
  children?: React.ReactNode;
}) {
  const isNavy = tone === 'navy';
  return (
    <section
      className={cn(
        'rounded-hero p-6 shadow-hero',
        isNavy ? 'bg-navy text-ink-inv' : 'border border-line bg-card text-ink',
        className
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <span className={cn('t-label', isNavy ? 'text-white/85' : 'text-ink-2')}>{label}</span>
        {badge}
      </div>
      <div className="mt-2 t-display num">{value}</div>
      {sub ? <div className={cn('mt-2 t-caption', isNavy ? 'text-white/80' : 'text-ink-2')}>{sub}</div> : null}
      {action ? <div className="mt-4">{action}</div> : null}
      {children}
    </section>
  );
}

export function Avatar({
  name,
  size = 'md',
  tone = 'blue',
  className
}: {
  name: string;
  size?: 'sm' | 'md' | 'lg';
  tone?: 'blue' | 'navy' | 'green' | 'amber';
  className?: string;
}) {
  const letters = (name || '')
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map(w => w[0] || '')
    .join('')
    .toUpperCase() || 'F';
  const sizes = {
    sm: 'h-9 w-9 text-[13px]',
    md: 'h-11 w-11 text-[14px]',
    lg: 'h-14 w-14 text-[18px]'
  } as const;
  const tones = {
    blue: 'bg-blue-tint text-navy',
    navy: 'bg-navy text-white',
    green: 'bg-green-tint text-green-text',
    amber: 'bg-warn-tint text-warn-text'
  } as const;
  return (
    <span
      aria-hidden="true"
      className={cn(
        'inline-grid shrink-0 place-items-center rounded-full font-semibold leading-none select-none',
        sizes[size],
        tones[tone],
        className
      )}
    >
      {letters}
    </span>
  );
}

export function Section({ title, action, children, className }: { title?: string; action?: React.ReactNode; children: React.ReactNode; className?: string }) {
  return (
    <section className={cn('mt-6', className)}>
      {title || action ? (
        <div className="mb-2 flex min-h-[40px] items-center justify-between gap-2">
          {title ? <h2 className="m-0 t-section text-ink">{title}</h2> : <span />}
          {action}
        </div>
      ) : null}
      {children}
    </section>
  );
}

export function ListRow({
  leading,
  title,
  sub,
  value,
  onClick,
  chevron,
  right,
  className
}: {
  leading?: React.ReactNode;
  title: React.ReactNode;
  sub?: React.ReactNode;
  value?: React.ReactNode;
  onClick?: () => void;
  chevron?: boolean;
  right?: React.ReactNode;
  className?: string;
}) {
  const inner = (
    <>
      {leading ? <span className="shrink-0">{leading}</span> : null}
      <span className="min-w-0 flex-1">
        <span className="block truncate t-strong text-ink">{title}</span>
        {sub ? <span className="mt-0.5 block truncate t-caption text-ink-2">{sub}</span> : null}
      </span>
      {right ? <span className="shrink-0">{right}</span> : null}
      {value ? <span className="shrink-0 whitespace-nowrap t-strong num text-ink">{value}</span> : null}
      {chevron ? <Icon name="chevron-right" size={20} className="shrink-0 text-ink-2" /> : null}
    </>
  );
  const cls = cn('flex min-h-[68px] w-full items-center gap-3 border-t border-line px-4 py-3 text-left first:border-t-0', className);
  if (!onClick) return <div className={cls}>{inner}</div>;
  return (
    <button type="button" onClick={onClick} className={cn(cls, 'transition-colors duration-fast ease-token active:bg-fill')}>
      {inner}
    </button>
  );
}

export function MoneyLine({ k, v, tone, money, note }: { k: string; v: string; tone?: 'due' | 'ok'; money?: boolean; note?: string }) {
  if (money) {
    return (
      <div className="flex items-start justify-between gap-[18px] border-b border-[#e2e9ec] py-[14px] last:border-b-0">
        <div className="min-w-0">
          <div className="t-label font-[550] text-ink-2">{k}</div>
          {note ? <div className="mt-0.5 text-[12px] font-normal leading-4 text-ink-3">{note}</div> : null}
        </div>
        <span
          className={cn(
            'shrink-0 whitespace-nowrap text-[16px] font-bold leading-6 num text-ink sm:text-[18px]',
            tone === 'due' && 'text-warn-text',
            tone === 'ok' && 'text-green-text'
          )}
        >
          {v}
        </span>
      </div>
    );
  }
  return (
    <div className="flex items-baseline justify-between gap-3 border-t border-line py-3 first:border-t-0 first:pt-0 last:pb-0">
      <span className="t-label text-ink-2">{k}</span>
      <span className={cn('t-strong num text-ink', tone === 'due' && 'text-[18px] text-warn-text', tone === 'ok' && 'text-green-text')}>{v}</span>
    </div>
  );
}

export function ErrorBanner({
  tone = 'danger',
  icon,
  children,
  onRetry,
  retryLabel,
  className
}: {
  tone?: 'info' | 'warn' | 'danger' | 'success';
  icon?: IconName;
  children: React.ReactNode;
  onRetry?: () => void;
  retryLabel?: string;
  className?: string;
}) {
  const tones = {
    info: 'bg-blue-tint text-blue-text',
    warn: 'bg-warn-tint text-warn-text',
    danger: 'bg-danger-tint text-danger',
    success: 'bg-green-tint text-green-text'
  } as const;
  const defaultIcons: Record<typeof tone, IconName> = {
    info: 'alert',
    warn: 'alert',
    danger: 'alert',
    success: 'check-circle'
  };
  const resolvedIcon = icon ?? defaultIcons[tone];
  return (
    <div
      role={tone === 'danger' ? 'alert' : 'status'}
      className={cn('flex items-center gap-3 rounded-card px-4 py-3 t-label', tones[tone], className)}
    >
      <Icon name={resolvedIcon} size={20} className="shrink-0" />
      <div className="min-w-0 flex-1">{children}</div>
      {onRetry ? (
        <button
          type="button"
          onClick={onRetry}
          className="inline-flex min-h-[48px] shrink-0 items-center gap-1.5 rounded-full px-3 t-label font-semibold underline underline-offset-2 active:opacity-80"
        >
          <Icon name="refresh" size={16} />
          <span>{retryLabel || 'Retry'}</span>
        </button>
      ) : null}
    </div>
  );
}

export const Banner = ErrorBanner;

export function EmptyState({
  icon = 'inbox',
  title,
  text,
  action,
  className
}: {
  icon?: IconName;
  title?: string;
  text: string;
  action?: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn('flex flex-col items-center gap-2 px-4 py-8 text-center', className)}>
      <span className="grid h-14 w-14 place-items-center rounded-full bg-fill text-ink-2">
        <Icon name={icon} size={28} />
      </span>
      {title ? <p className="m-0 mt-1 t-section text-ink">{title}</p> : null}
      <p className="m-0 max-w-[280px] t-body text-ink-2">{text}</p>
      {action ? <div className="mt-2">{action}</div> : null}
    </div>
  );
}

export const Empty = EmptyState;

export function Skeleton({ rows = 3, hero, avatar }: { rows?: number; hero?: boolean; avatar?: boolean }) {
  return (
    <div className="rounded-card border border-line bg-card p-4" aria-hidden="true">
      {hero ? <div className="mb-4 h-6 w-[44%] rounded-lg bg-fill" /> : null}
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="my-3 flex items-center gap-3 first:mt-0 last:mb-0">
          {avatar ? <div className="h-11 w-11 shrink-0 rounded-full bg-fill" /> : null}
          <div className="flex-1 space-y-2">
            <div className="h-4 rounded-lg bg-fill" style={{ width: i % 2 ? '64%' : '86%' }} />
            <div className="h-3 rounded-lg bg-fill" style={{ width: i % 2 ? '40%' : '52%' }} />
          </div>
        </div>
      ))}
    </div>
  );
}

export const Skel = Skeleton;
