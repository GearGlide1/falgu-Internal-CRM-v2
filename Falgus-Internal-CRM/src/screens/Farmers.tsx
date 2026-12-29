import React, { useMemo, useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { useSession } from '../lib/session';
import { formatPhone, rs } from '../lib/format';
import { balanceOf } from '../lib/orders';
import { AvatarButton, OfflineBanner, Rail, TabBar, TopBar } from '../components/shell';
import { Avatar, Button, Card, EmptyState, ErrorBanner, FilterChips, SearchField, Skeleton } from '../components/ui';
import { Icon } from '../components/icons';

const AVATAR_TONES = ['blue', 'navy', 'green', 'amber'] as const;
function toneFor(name: string): (typeof AVATAR_TONES)[number] {
  let h = 0;
  for (let i = 0; i < name.length; i++) h = (h * 31 + name.charCodeAt(i)) | 0;
  return AVATAR_TONES[Math.abs(h) % AVATAR_TONES.length];
}

export default function Farmers() {
  const nav = useNavigate();
  const { ready, user, data, error, t, lang, refresh } = useSession();
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState<'all' | 'owes'>('all');

  const balanceByMobile = useMemo(() => {
    const map = new Map<string, number>();
    for (const o of data?.orders ?? []) {
      map.set(o.farmer.mobile, (map.get(o.farmer.mobile) || 0) + balanceOf(o));
    }
    return map;
  }, [data]);

  const farmers = data?.farmers ?? [];
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return farmers
      .filter(f => {
        if (q && ![f.name, f.mobile, f.village, f.district].join(' ').toLowerCase().includes(q)) return false;
        if (filter === 'owes') return (balanceByMobile.get(f.mobile) || 0) > 0.001;
        return true;
      })
      .sort((a, b) => {
        if (filter === 'owes') return (balanceByMobile.get(b.mobile) || 0) - (balanceByMobile.get(a.mobile) || 0);
        return a.name.localeCompare(b.name);
      });
  }, [farmers, query, filter, balanceByMobile]);

  if (ready && !user) return <Navigate to="/login" replace />;

  const isSales = user?.team === 'sales';
  const isOps = user?.team === 'ops';
  const nothingDueLabel = lang === 'hi' ? 'बाकी नहीं' : 'Nothing due';

  return (
    <>
      <TopBar title={t('farmers')} actions={<AvatarButton />} />
      <main className={`wrap ${isSales ? '!pb-[160px]' : ''}`}>
        <OfflineBanner />
        {!data && error ? (
          <ErrorBanner tone="danger" onRetry={() => { void refresh(); }} retryLabel={t('tryAgain')}>
            {error}
          </ErrorBanner>
        ) : !data ? (
          <Skeleton rows={5} avatar />
        ) : isOps && farmers.length === 0 ? (
          <Card>
            <EmptyState
              icon="users"
              text={t('noFarmersOps')}
              action={<Button variant="secondary" small label={t('orders')} onClick={() => nav('/orders')} />}
            />
          </Card>
        ) : (
          <>
            {/* Sticky search */}
            <div className="sticky top-[calc(60px+env(safe-area-inset-top))] z-20 -mx-4 bg-page/95 px-4 pb-2 pt-1 backdrop-blur-sm lg:mx-0 lg:px-0">
              <SearchField
                value={query}
                onChange={setQuery}
                placeholder={t('searchFarmersPlaceholder')}
                ariaLabel={t('search')}
              />
              <div className="mt-2.5">
                <FilterChips<'all' | 'owes'>
                  value={filter}
                  onChange={setFilter}
                  ariaLabel={t('farmers')}
                  options={[
                    { v: 'all', label: t('st_all') },
                    { v: 'owes', label: t('owesMoney') }
                  ]}
                />
              </div>
            </div>

            <div className="mt-3">
              <Card flush>
                {filtered.length === 0 ? (
                  <EmptyState
                    icon="users"
                    text={query.trim() ? t('noFarmerMatch', { q: query.trim() }) : t('noFarmers')}
                    action={
                      isSales ? (
                        <Button
                          variant="secondary"
                          small
                          icon="plus"
                          label={t('addFarmer')}
                          onClick={() =>
                            nav(
                              `/farmers/new${
                                query.replace(/\D/g, '') ? `?mobile=${query.replace(/\D/g, '').slice(0, 10)}` : ''
                              }`
                            )
                          }
                        />
                      ) : undefined
                    }
                  />
                ) : (
                  filtered.map(f => {
                    const due = balanceByMobile.get(f.mobile) || 0;
                    return (
                      <button
                        key={f._id}
                        type="button"
                        onClick={() => nav(`/farmers/${f._id}`)}
                        className="flex min-h-[72px] w-full items-center gap-3 border-t border-line px-4 py-3 text-left transition-colors duration-fast ease-token first:border-t-0 hover:bg-fill/40 active:bg-fill"
                      >
                        <Avatar name={f.name} tone={toneFor(f.name)} />
                        <span className="min-w-0 flex-1">
                          <span className="block truncate t-strong text-ink">{f.name}</span>
                          <span className="mt-0.5 block truncate t-caption text-ink-2">
                            {f.village || '—'} · <span className="num">{formatPhone(f.mobile)}</span>
                          </span>
                        </span>
                        {due > 0.001 ? (
                          <span className="shrink-0 whitespace-nowrap t-strong num text-warn-text">{rs(due)}</span>
                        ) : (
                          <span className="shrink-0 whitespace-nowrap t-caption text-ink-2/75">{nothingDueLabel}</span>
                        )}
                        <Icon name="chevron-right" size={20} className="shrink-0 text-ink-2" />
                      </button>
                    );
                  })
                )}
              </Card>
            </div>
          </>
        )}
      </main>

      {/* Sales only: floating pill Add farmer button */}
      {isSales && data ? (
        <button
          type="button"
          onClick={() => nav('/farmers/new')}
          className="fixed bottom-[calc(76px+env(safe-area-inset-bottom))] right-4 z-30 inline-flex min-h-[52px] items-center gap-2 rounded-full bg-navy px-5 t-btn text-white shadow-fab transition-colors duration-fast ease-token active:bg-navy-pressed lg:bottom-6 lg:right-8"
        >
          <Icon name="plus" size={20} />
          <span>{t('addFarmer')}</span>
        </button>
      ) : null}

      <TabBar active="farmers" />
      <Rail active="farmers" />
    </>
  );
}
