import React, { useMemo, useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { useSession } from '../lib/session';
import { actionLabelFor } from '../lib/i18n';
import { day, dayTime, toYmd } from '../lib/format';
import { OfflineBanner, Rail, TopBar } from '../components/shell';
import { BottomSheet, Button, Card, DateField, EmptyState, ErrorBanner, FilterChips, Label, Skeleton } from '../components/ui';
import { Icon, type IconName } from '../components/icons';

function iconForAction(action: string): IconName {
  if (action === 'payment' || action === 'refund') return 'rupee';
  if (action === 'approve') return 'check-circle';
  if (action === 'reject') return 'x-circle';
  if (action === 'cancel') return 'ban';
  if (action === 'picked') return 'truck';
  if (action === 'order') return 'list';
  return 'history';
}

export default function ActivityLog() {
  const nav = useNavigate();
  const { ready, user, data, error, t, refresh } = useSession();

  const [actorFilter, setActorFilter] = useState('all');
  const [actionFilter, setActionFilter] = useState('all');
  const [dateFilter, setDateFilter] = useState('');
  const [filterOpen, setFilterOpen] = useState(false);

  const list = data?.activity ?? [];
  const actors = useMemo(() => [...new Set(list.map(a => a.by.name))].sort(), [list]);
  const actions = useMemo(() => [...new Set(list.map(a => a.action))].sort(), [list]);

  const filtered = useMemo(
    () =>
      list.filter(a => {
        if (actorFilter !== 'all' && a.by.name !== actorFilter) return false;
        if (actionFilter !== 'all' && a.action !== actionFilter) return false;
        if (dateFilter && toYmd(a.at) !== dateFilter) return false;
        return true;
      }),
    [list, actorFilter, actionFilter, dateFilter]
  );

  const grouped = useMemo(() => {
    const map = new Map<string, typeof filtered>();
    for (const item of filtered) {
      const k = toYmd(item.at);
      const arr = map.get(k) || [];
      arr.push(item);
      map.set(k, arr);
    }
    return [...map.entries()].sort(([a], [b]) => b.localeCompare(a));
  }, [filtered]);

  if (ready && !user) return <Navigate to="/login" replace />;

  if (user && user.team === 'sales') {
    return (
      <>
        <TopBar title={t('auditLog')} onBack={() => nav('/')} />
        <main className="wrap">
          <div className="narrow">
            <Card>
              <EmptyState
                icon="shield"
                text={t('onlyOps')}
                action={<Button variant="secondary" label={t('goHome')} onClick={() => nav('/')} />}
              />
            </Card>
          </div>
        </main>
        <Rail active="home" />
      </>
    );
  }

  const activeCount = (actorFilter !== 'all' ? 1 : 0) + (actionFilter !== 'all' ? 1 : 0) + (dateFilter ? 1 : 0);
  const clearFilters = () => {
    setActorFilter('all');
    setActionFilter('all');
    setDateFilter('');
  };

  return (
    <>
      <TopBar
        title={t('auditLog')}
        onBack={() => (window.history.length > 1 ? nav(-1) : nav('/'))}
        actions={
          <Button
            variant={activeCount > 0 ? 'tonal' : 'secondary'}
            small
            icon="filter"
            onClick={() => setFilterOpen(true)}
            label={activeCount > 0 ? `${t('filter')} (${activeCount})` : t('filter')}
          />
        }
      />

      <main className="wrap">
        <div className="narrow">
          <OfflineBanner />
          {!data && error ? (
            <ErrorBanner tone="danger" onRetry={() => { void refresh(); }} retryLabel={t('tryAgain')}>
              {error}
            </ErrorBanner>
          ) : !data ? (
            <Skeleton rows={6} />
          ) : grouped.length === 0 ? (
            <Card>
              <EmptyState
                icon="history"
                text={list.length === 0 ? t('noActivity') : t('noFilteredActivity')}
                action={
                  list.length > 0 ? (
                    <Button variant="secondary" small label={t('clearFilters')} onClick={clearFilters} />
                  ) : undefined
                }
              />
            </Card>
          ) : (
            <div className="space-y-4">
              {grouped.map(([d, items]) => (
                <section key={d}>
                  <h2 className="sticky top-[calc(60px+env(safe-area-inset-top))] z-10 m-0 mb-2 bg-page/95 py-2 t-section text-ink backdrop-blur-sm">
                    {day(d)}
                  </h2>
                  <Card>
                    <ol className="m-0 list-none p-0">
                      {items.map(a => {
                        const orderHit = a.orderNo ? data.orders.find(o => o.orderNo === a.orderNo) : null;
                        return (
                          <li key={a._id} className="tl-item items-start">
                            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-fill text-ink-2">
                              <Icon name={iconForAction(a.action)} size={18} />
                            </span>
                            <div className="tl-body">
                              <div className="flex flex-wrap items-baseline justify-between gap-2">
                                <span className="tl-title font-semibold text-ink">
                                  {a.by.name} · {actionLabelFor(t, a.action)}
                                </span>
                                <span className="t-caption text-ink-2 num">{dayTime(a.at)}</span>
                              </div>
                              {a.detail ? <div className="tl-sub text-ink-2">{a.detail}</div> : null}
                              {a.orderNo ? (
                                orderHit ? (
                                  <button
                                    type="button"
                                    onClick={() => nav(`/orders/${orderHit._id}`)}
                                    className="mt-1 inline-flex min-h-[36px] items-center t-caption font-semibold text-blue-text underline underline-offset-2"
                                  >
                                    {a.orderNo}
                                  </button>
                                ) : (
                                  <div className="mt-1 t-caption text-ink-2 num">{a.orderNo}</div>
                                )
                              ) : null}
                            </div>
                          </li>
                        );
                      })}
                    </ol>
                  </Card>
                </section>
              ))}
            </div>
          )}
        </div>
      </main>

      <Rail active="activity" />

      <BottomSheet
        open={filterOpen}
        title={t('filter')}
        onClose={() => setFilterOpen(false)}
        actions={
          <>
            <Button label={t('save')} block onClick={() => setFilterOpen(false)} />
            <Button
              variant="text"
              label={t('clearFilters')}
              block
              onClick={() => {
                clearFilters();
                setFilterOpen(false);
              }}
            />
          </>
        }
      >
        <div>
          <Label className="mb-2">{t('actor')}</Label>
          <FilterChips
            value={actorFilter}
            onChange={setActorFilter}
            ariaLabel={t('actor')}
            options={[{ v: 'all', label: t('allActors') }, ...actors.map(a => ({ v: a, label: a }))]}
          />
        </div>
        <div className="mt-5">
          <Label className="mb-2">{t('action')}</Label>
          <FilterChips
            value={actionFilter}
            onChange={setActionFilter}
            ariaLabel={t('action')}
            options={[
              { v: 'all', label: t('allActions') },
              ...actions.map(a => ({ v: a, label: actionLabelFor(t, a) }))
            ]}
          />
        </div>
        <div className="mt-5">
          <DateField
            label={t('dateFilter')}
            value={dateFilter}
            onChange={setDateFilter}
            chips={[
              { label: t('anyDate'), value: '' },
              { label: t('today'), value: data?.today || '' }
            ]}
          />
        </div>
      </BottomSheet>
    </>
  );
}
