import React from 'react';
import { useNavigate } from 'react-router-dom';
import { useSession } from '../lib/session';
import { cn } from '../lib/utils';
import { Icon, type IconName } from './icons';
import { Avatar, ErrorBanner } from './ui/primitives';

export function TopBar({
  title,
  sub,
  onBack,
  actions
}: {
  title: string;
  sub?: string;
  onBack?: () => void;
  actions?: React.ReactNode;
}) {
  const { t } = useSession();
  return (
    <header className="sticky top-0 z-30 border-b border-line bg-page/95 pt-[env(safe-area-inset-top)] backdrop-blur-sm">
      <div className="mx-auto flex min-h-[60px] max-w-[560px] items-center gap-2 px-4 lg:max-w-[1120px] lg:px-8">
        {onBack ? (
          <button
            type="button"
            onClick={onBack}
            aria-label={t('back')}
            className="-ml-2 grid h-12 w-12 shrink-0 place-items-center rounded-full text-ink transition-colors duration-fast ease-token active:bg-fill"
          >
            <Icon name="arrow-left" size={24} />
          </button>
        ) : null}
        <div className="min-w-0 flex-1 py-1">
          <h1 className="m-0 truncate t-title text-ink">{title}</h1>
          {sub ? <div className="truncate t-caption text-ink-2">{sub}</div> : null}
        </div>
        {actions ? <div className="flex shrink-0 items-center gap-1">{actions}</div> : null}
      </div>
    </header>
  );
}

export const AppBar = TopBar;

export function SearchButton() {
  const nav = useNavigate();
  const { t } = useSession();
  return (
    <button
      type="button"
      aria-label={t('search')}
      onClick={() => nav('/search')}
      className="grid h-10 w-10 place-items-center rounded-full border border-line bg-card text-ink-2 transition-colors duration-fast ease-token hover:bg-fill/70 active:bg-fill"
    >
      <Icon name="search" size={20} />
    </button>
  );
}

export function AvatarButton() {
  const nav = useNavigate();
  const { user, t } = useSession();
  return (
    <button
      type="button"
      aria-label={t('profile')}
      onClick={() => nav('/me')}
      className="grid h-10 w-10 shrink-0 place-items-center rounded-full transition-colors duration-fast ease-token active:bg-fill"
    >
      <Avatar name={user?.name || 'F'} size="sm" tone="blue" />
    </button>
  );
}

export type NavKey = 'home' | 'orders' | 'farmers' | 'reports' | 'activity' | 'users' | 'settings' | 'me';

function useRoleNav() {
  const { user } = useSession();
  const team = user?.team || 'sales';
  return {
    team,
    isAdmin: team === 'admin',
    isOps: team === 'ops',
    centre: team === 'ops'
      ? { label: 'scan', to: '/scan', icon: 'scan' as const, filled: false }
      : team === 'admin'
        ? { label: 'reports', to: '/reports', icon: 'chart' as const, filled: false }
        : { label: 'newOrder', to: '/orders/new', icon: 'plus' as const, filled: true }
  };
}

export function TabBar({ active }: { active: NavKey }) {
  const nav = useNavigate();
  const { t } = useSession();
  const { isAdmin, centre } = useRoleNav();
  const tab = (key: NavKey, icon: IconName, label: string, to: string) => (
    <button
      type="button"
      onClick={() => nav(to)}
      aria-current={active === key ? 'page' : undefined}
      className={cn(
        'flex min-h-[48px] flex-col items-center justify-center gap-0.5 rounded-xl t-caption text-ink-3 transition-colors duration-fast ease-token active:bg-fill',
        active === key && 'font-semibold text-navy'
      )}
    >
      <Icon name={icon} size={22} />
      <span>{label}</span>
    </button>
  );
  return (
    <nav aria-label={t('mainNav')} className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-card pb-[env(safe-area-inset-bottom)] lg:hidden">
      <div className="mx-auto grid h-16 max-w-[560px] grid-cols-4 items-center px-1">
        {tab('home', 'home', t('home'), '/')}
        {tab('orders', 'list', t('orders'), '/orders')}
        {isAdmin ? (
          <>
            {tab('reports', 'chart', t('reports'), '/reports')}
            {tab('farmers', 'users', t('farmers'), '/farmers')}
          </>
        ) : (
          <button
            type="button"
            onClick={() => nav(centre.to)}
            aria-label={t(centre.label)}
            className={cn(
              'mx-auto flex min-h-[52px] w-full max-w-[96px] flex-col items-center justify-center gap-0.5 rounded-[14px] px-2 t-caption leading-[16px] transition-colors duration-fast ease-token active:opacity-90',
              centre.filled ? 'bg-navy font-semibold text-white' : 'bg-blue-tint font-semibold text-navy'
            )}
          >
            <Icon name={centre.icon} size={20} />
            <span className="max-w-full whitespace-nowrap">{t(centre.label)}</span>
          </button>
        )}
        {isAdmin ? null : tab('farmers', 'users', t('farmers'), '/farmers')}
      </div>
    </nav>
  );
}

export function Rail({ active }: { active: NavKey }) {
  const nav = useNavigate();
  const { t, user } = useSession();
  const { isAdmin, isOps, centre } = useRoleNav();
  const item = (key: NavKey, icon: IconName, label: string, to: string) => (
    <button
      type="button"
      onClick={() => nav(to)}
      aria-current={active === key ? 'page' : undefined}
      className={cn(
        'flex min-h-[58px] w-[72px] flex-col items-center justify-center gap-1 rounded-xl t-caption text-ink-3 transition-colors duration-fast ease-token hover:bg-fill/70',
        active === key && 'bg-blue-tint font-semibold text-navy hover:bg-blue-tint'
      )}
    >
      <Icon name={icon} size={22} />
      <span className="max-w-full truncate px-1">{label}</span>
    </button>
  );
  return (
    <nav aria-label={t('mainNav')} className="fixed bottom-0 left-0 top-0 z-40 hidden w-[88px] flex-col items-center gap-1 border-r border-line bg-card px-2 py-3.5 lg:flex">
      <img className="mb-3 mt-0.5 h-10 w-10 rounded-full" src="/icons/logo.png" alt="Falgu's" />
      {item('home', 'home', t('home'), '/')}
      {item('orders', 'list', t('orders'), '/orders')}
      {!isAdmin ? (
        <button
          type="button"
          onClick={() => nav(centre.to)}
          className={cn(
            'my-1.5 flex min-h-[56px] w-[72px] flex-col items-center justify-center gap-0.5 rounded-[12px] px-1 t-caption leading-[16px] font-semibold transition-colors duration-fast ease-token',
            centre.filled ? 'bg-navy text-white hover:bg-navy-pressed' : 'bg-blue-tint text-navy hover:bg-blue-tint2'
          )}
        >
          <Icon name={centre.icon} size={20} />
          <span className="max-w-full truncate px-1">{t(centre.label)}</span>
        </button>
      ) : (
        item('reports', 'chart', t('reports'), '/reports')
      )}
      {item('farmers', 'users', t('farmers'), '/farmers')}
      {isOps || isAdmin ? item('activity', 'history', t('auditShort'), '/activity') : null}
      {isAdmin ? (
        <>
          {item('users', 'user-cog', t('usersShort'), '/users')}
          {item('settings', 'settings', t('settingsShort'), '/settings')}
        </>
      ) : null}
      <div className="flex-1" />
      <button
        type="button"
        onClick={() => nav('/me')}
        aria-current={active === 'me' ? 'page' : undefined}
        className={cn(
          'flex min-h-[58px] w-[72px] flex-col items-center justify-center gap-1 rounded-xl t-caption text-ink-3 transition-colors duration-fast ease-token hover:bg-fill/70',
          active === 'me' && 'bg-blue-tint font-semibold text-navy'
        )}
      >
        <Avatar name={user?.name || 'F'} size="sm" tone="blue" />
        <span>{t('profile')}</span>
      </button>
    </nav>
  );
}

export function BottomActionBar({ children, solo, className }: { children: React.ReactNode; solo?: boolean; className?: string }) {
  return (
    <div
      className={cn(
        'fixed inset-x-0 z-[45] border-t border-line bg-card px-4 py-3 shadow-sheet',
        solo ? 'bottom-0 pb-[calc(12px+env(safe-area-inset-bottom))]' : 'bottom-[calc(64px+env(safe-area-inset-bottom))]',
        'lg:bottom-0 lg:left-[88px] lg:bg-page lg:px-8 lg:py-3 lg:pb-3 lg:shadow-none',
        className
      )}
    >
      <div
        className={cn(
          'mx-auto flex max-w-[560px] flex-col gap-2',
          solo ? 'lg:max-w-[720px]' : 'lg:max-w-[1120px]',
          'lg:flex-row lg:items-center lg:justify-end lg:gap-3'
        )}
      >
        {children}
      </div>
    </div>
  );
}

export const ActionBar = BottomActionBar;

export function OfflineBanner() {
  const { online, t } = useSession();
  if (online) return null;
  return (
    <ErrorBanner tone="warn" icon="wifi-off" className="mb-3">
      {t('noInternet')}
    </ErrorBanner>
  );
}
