import React, { Suspense } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { useSession } from '../lib/session';
import { actionLabelFor } from '../lib/i18n';
import { dayShort, formatPhone, kg as fkg, rel, rs, ymd } from '../lib/format';
import { balanceOf, kgOf } from '../lib/orders';
import type { Order } from '../lib/types';
import { AvatarButton, OfflineBanner, Rail, SearchButton, TabBar, TopBar } from '../components/shell';
import { Avatar, Button, Card, EmptyState, ErrorBanner, Hero, ListRow, Section, Skeleton } from '../components/ui';
import { StatusIndicator } from '../components/indicators';
import { Icon } from '../components/icons';

const AdminDashboard = React.lazy(() => import('./AdminDashboard'));

function Splash() {
  return (
    <div className="grid min-h-dvh place-items-center bg-page">
      <img src="/icons/logo.png" alt="Falgu's" className="h-[72px] w-[72px] rounded-full" />
    </div>
  );
}

const BAR_COLORS = ['bg-blue', 'bg-warn-tint', 'bg-white/40'] as const;

export default function Home() {
  const { ready, user, data, error, t, refresh } = useSession();
  const nav = useNavigate();

  if (!ready) return <Splash />;
  if (!user) return <Navigate to="/login" replace />;

  if (user.team === 'admin') {
    return (
      <Suspense fallback={<main className="wrap"><Skeleton rows={4} hero /></main>}>
        <AdminDashboard mode="dashboard" />
      </Suspense>
    );
  }

  const isSales = user.team === 'sales';
  const roleLabel = isSales ? t('sales') : t('ops');
  const orders = data?.orders ?? [];
  const today = data?.today || ymd(new Date());
  const todayLabel = (() => {
    const [y, m, d] = today.split('-').map(Number);
    const months = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
    return !Number.isNaN(y) && !Number.isNaN(m) && !Number.isNaN(d) ? `${d} ${months[m - 1]}` : '';
  })();

  const pending = orders
    .filter(o => o.status === 'requested')
    .sort((a, b) => +new Date(a.createdAt) - +new Date(b.createdAt));

  const pickups = orders
    .filter(o => o.pickupDate === today && (o.status === 'approved' || o.status === 'picked'))
    .sort((a, b) => (a.status === 'picked' ? 1 : 0) - (b.status === 'picked' ? 1 : 0));

  const dueOrders = orders.filter(o => balanceOf(o) > 0.001);
  const totalDue = dueOrders.reduce((a, o) => a + balanceOf(o), 0);
  const farmers = [...(data?.farmers ?? [])].sort((a, b) => ((a.createdAt || '') < (b.createdAt || '') ? 1 : -1));

  const owes = (() => {
    const map = new Map<string, { mobile: string; name: string; village: string; due: number; count: number }>();
    for (const o of dueOrders) {
      const cur = map.get(o.farmer.mobile) || {
        mobile: o.farmer.mobile,
        name: o.farmer.name,
        village: o.farmer.village,
        due: 0,
        count: 0
      };
      cur.due += balanceOf(o);
      cur.count += 1;
      map.set(o.farmer.mobile, cur);
    }
    return [...map.values()].sort((a, b) => b.due - a.due);
  })();

  const activity = (data?.activity ?? [])
    .filter(a => ['order', 'payment', 'picked', 'approve', 'reject', 'cancel'].includes(a.action))
    .slice(0, 3);

  const header = (
    <TopBar
      title={isSales ? t('today') : t('home')}
      sub={isSales ? `Sales overview${todayLabel ? ` · ${todayLabel}` : ''}` : roleLabel}
      actions={
        <>
          <SearchButton />
          <AvatarButton />
        </>
      }
    />
  );

  if (!data && error) {
    return (
      <>
        {header}
        <main className="wrap">
          <OfflineBanner />
          <ErrorBanner tone="danger" onRetry={() => { void refresh(); }} retryLabel={t('tryAgain')}>
            {error}
          </ErrorBanner>
        </main>
        <TabBar active="home" />
        <Rail active="home" />
      </>
    );
  }

  if (!data) {
    return (
      <>
        {header}
        <main className="wrap">
          <Skeleton rows={4} hero />
          <div className="mt-4">
            <Skeleton rows={3} avatar />
          </div>
        </main>
        <TabBar active="home" />
        <Rail active="home" />
      </>
    );
  }

  const orderRow = (o: Order) => (
    <button
      key={o._id}
      type="button"
      onClick={() => nav(`/orders/${o._id}`)}
      className="flex w-full items-center gap-3 border-t border-line px-4 py-3.5 text-left transition-colors duration-fast ease-token first:border-t-0 active:bg-fill"
    >
      <div className="min-w-0 flex-1">
        <div className="flex items-baseline justify-between gap-2">
          <span className="truncate t-strong text-ink">{o.farmer.name}</span>
          <span className="shrink-0 t-strong num text-ink">{fkg(kgOf(o))}</span>
        </div>
        <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1">
          <StatusIndicator status={o.status} />
          <span className="t-caption text-ink-2">{dayShort(o.pickupDate, today)}</span>
          <span className="t-caption text-ink-2 num">· {o.orderNo}</span>
          {o.vehicle?.number ? (
            <span className="t-caption text-ink-2 num">· {o.vehicle.number}</span>
          ) : null}
        </div>
      </div>
      <Icon name="chevron-right" size={18} className="shrink-0 text-ink-2" />
    </button>
  );

  const balanceRow = (f: { mobile: string; name: string; village: string; due: number; count: number }) => (
    <ListRow
      key={f.mobile}
      leading={<Avatar name={f.name} tone="amber" />}
      onClick={() => nav(isSales ? `/farmers/${f.mobile}` : '/orders?pay=due')}
      chevron
      title={<span className="font-semibold text-ink">{f.name}</span>}
      sub={<span className="t-caption text-ink-2">{f.village || t('farmers')}</span>}
      value={<span className="text-right font-semibold num text-warn-text">{rs(f.due)}</span>}
      className="min-h-[72px]"
    />
  );

  const topDues = owes.slice(0, 3);
  const topDuesSum = topDues.reduce((s, f) => s + f.due, 0);
  const otherDue = Math.max(0, totalDue - topDuesSum);

  return (
    <>
      {header}
      <main className="wrap">
        <OfflineBanner />
        {isSales ? (
          <div className="split">
            <div className="col">
              {/* Clickable dark navy collection hero */}
              <button
                type="button"
                onClick={() => nav('/orders?pay=due')}
                className="w-full rounded-hero bg-navy p-5 text-left text-white shadow-hero transition-opacity duration-fast ease-token active:opacity-95"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="t-label text-white/80">Total outstanding</div>
                    <div className="mt-1 t-display num text-white">{rs(totalDue)}</div>
                    <div className="mt-1 t-caption text-white/75">
                      {owes.length === 0
                        ? 'All payments settled'
                        : `Across ${owes.length} ${owes.length === 1 ? 'farmer' : 'farmers'}`}
                    </div>
                  </div>
                  <span className="inline-flex h-8 shrink-0 items-center gap-1 rounded-full bg-white/15 px-3 t-caption font-medium text-white">
                    View details
                    <Icon name="chevron-right" size={14} />
                  </span>
                </div>

                {totalDue > 0 && topDues.length > 0 ? (
                  <div className="mt-4 border-t border-white/15 pt-3.5">
                    <div className="mb-1.5 flex items-center justify-between text-[12px] text-white/75">
                      <span>Outstanding distribution</span>
                      <span className="num font-semibold text-white/90">100%</span>
                    </div>
                    <div className="flex h-2 w-full overflow-hidden rounded-full bg-white/15" aria-hidden="true">
                      {topDues.map((f, i) => (
                        <div
                          key={f.mobile}
                          className={BAR_COLORS[i] || 'bg-white/40'}
                          style={{ width: `${Math.max(4, (f.due / totalDue) * 100)}%` }}
                        />
                      ))}
                      {otherDue > 0 ? (
                        <div
                          className="bg-white/25"
                          style={{ width: `${Math.max(2, (otherDue / totalDue) * 100)}%` }}
                        />
                      ) : null}
                    </div>
                    <div className="mt-3 space-y-1.5">
                      {topDues.map((f, i) => (
                        <div key={f.mobile} className="flex items-center justify-between gap-2 text-[13.5px]">
                          <span className="inline-flex items-center gap-2 text-white/85">
                            <span className={`h-2 w-2 rounded-full ${BAR_COLORS[i] || 'bg-white/40'}`} aria-hidden="true" />
                            <span>{f.name.split(' ')[0]}</span>
                          </span>
                          <span className="num font-semibold text-white">{rs(f.due)}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                ) : null}
              </button>

              {/* Secondary metrics from live orders data */}
              <div className="mt-3.5 grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => nav('/orders')}
                  className="rounded-card border border-line bg-card p-3.5 text-left transition-colors duration-fast ease-token active:bg-fill"
                >
                  <div className="t-caption text-ink-2">Total orders</div>
                  <div className="mt-1 t-title num text-ink">{orders.length}</div>
                </button>
                <button
                  type="button"
                  onClick={() => nav('/orders?status=requested')}
                  className="rounded-card border border-line bg-card p-3.5 text-left transition-colors duration-fast ease-token active:bg-fill"
                >
                  <div className="t-caption text-ink-2">Pending approval</div>
                  <div className="mt-1 t-title num text-warn-text">{pending.length}</div>
                </button>
              </div>

              <Section
                title="Outstanding payments"
                action={
                  owes.length ? (
                    <button type="button" className="section-link" onClick={() => nav('/orders?pay=due')}>
                      {t('viewAll')}
                    </button>
                  ) : undefined
                }
              >
                <Card flush>
                  {owes.length ? topDues.map(balanceRow) : <EmptyState text={t('noOrdersSales')} />}
                </Card>
              </Section>

              <Section
                title={t('myRecentOrders')}
                action={
                  <button type="button" className="section-link" onClick={() => nav('/orders')}>
                    {t('viewAll')}
                  </button>
                }
              >
                <Card flush>
                  {orders.length ? orders.slice(0, 3).map(orderRow) : <EmptyState text={t('noOrdersSales')} />}
                </Card>
              </Section>
            </div>

            <div className="col">
              <Section
                title={t('recentFarmers')}
                action={
                  farmers.length ? (
                    <button type="button" className="section-link" onClick={() => nav('/farmers')}>
                      {t('viewAll')}
                    </button>
                  ) : undefined
                }
              >
                <Card flush>
                  {farmers.length ? (
                    farmers.slice(0, 4).map(f => (
                      <ListRow
                        key={f._id}
                        leading={<Avatar name={f.name} tone="blue" />}
                        onClick={() => nav(`/farmers/${f._id}`)}
                        chevron
                        title={f.name}
                        sub={
                          <span className="inline-flex flex-wrap items-center gap-x-1.5 t-caption text-ink-2">
                            <span>{f.village || '—'}</span>
                            <span>·</span>
                            <span className="num">{formatPhone(f.mobile)}</span>
                          </span>
                        }
                        className="min-h-[68px]"
                      />
                    ))
                  ) : (
                    <EmptyState text={t('noFarmers')} />
                  )}
                </Card>
              </Section>
            </div>
          </div>
        ) : (
          <div className="split">
            <div className="col">
              {/* Ops: To approve first (3 oldest), Review next inside the first card */}
              <Section
                title={pending.length === 1 ? t('toApproveOne') : t('toApprove', { n: pending.length })}
                action={
                  pending.length ? (
                    <button
                      type="button"
                      className="section-link"
                      onClick={() => nav('/orders?status=requested')}
                    >
                      {t('viewAll')}
                    </button>
                  ) : undefined
                }
                className="mt-0"
              >
                {pending.length ? (
                  <div className="flex flex-col gap-3">
                    <Card>
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <div className="t-caption font-semibold text-warn-text">{t('approvalNeeded')}</div>
                          <div className="mt-1 truncate t-strong text-ink">{pending[0].farmer.name}</div>
                          <div className="mt-0.5 truncate t-caption text-ink-2 num">
                            {fkg(kgOf(pending[0]))} · {dayShort(pending[0].pickupDate, today)}
                          </div>
                        </div>
                        <StatusIndicator status="requested" />
                      </div>
                      <Button
                        label={t('reviewApproval')}
                        block
                        className="mt-4"
                        onClick={() => nav(`/orders/${pending[0]._id}`)}
                      />
                    </Card>

                    {pending.length > 1 ? (
                      <Card flush>
                        {pending.slice(1, 3).map(o => (
                          <ListRow
                            key={o._id}
                            onClick={() => nav(`/orders/${o._id}`)}
                            chevron
                            title={o.farmer.name}
                            sub={`${dayShort(o.pickupDate, today)} · ${o.orderNo}`}
                            value={fkg(kgOf(o))}
                          />
                        ))}
                      </Card>
                    ) : null}
                  </div>
                ) : (
                  <Card>
                    <EmptyState icon="check-circle" text={t('nothingWaiting')} />
                  </Card>
                )}
              </Section>

              {/* Ops: Today section with Pickups tile and To collect tile (keeping current links) */}
              <Section title={t('today')}>
                <div className="grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => nav('/orders')}
                    className="flex min-h-[88px] flex-col justify-between rounded-card border border-line bg-card p-4 text-left transition-colors duration-fast ease-token active:bg-fill"
                  >
                    <span className="inline-flex items-center gap-1.5 t-caption text-ink-2">
                      <Icon name="truck" size={16} />
                      <span>{t('pickupTodayShort')}</span>
                    </span>
                    <span className="mt-2 t-title num text-navy">{pickups.length}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => nav('/orders?pay=due')}
                    className="flex min-h-[88px] flex-col justify-between rounded-card border border-line bg-card p-4 text-left transition-colors duration-fast ease-token active:bg-fill"
                  >
                    <span className="inline-flex items-center gap-1.5 t-caption text-ink-2">
                      <Icon name="rupee" size={16} />
                      <span>{t('toCollect')}</span>
                    </span>
                    <span className="mt-2 t-title num text-warn-text">{rs(totalDue)}</span>
                  </button>
                </div>
              </Section>
            </div>

            <div className="col">
              {/* Ops: Recent activity (3) as a light timeline */}
              <Section
                title={t('recentActivity')}
                action={
                  activity.length ? (
                    <button type="button" className="section-link" onClick={() => nav('/activity')}>
                      {t('viewAll')}
                    </button>
                  ) : undefined
                }
              >
                <Card>
                  {activity.length ? (
                    <div>
                      {activity.map(a => (
                        <div key={a._id} className="tl-item">
                          <span className="tl-dot" aria-hidden="true" />
                          <div className="tl-body">
                            <div className="flex items-baseline justify-between gap-2">
                              <span className="tl-title text-ink">
                                {a.action === 'payment' ? t('paymentReceived') : actionLabelFor(t, a.action)}
                              </span>
                              <span className="t-caption text-ink-2 shrink-0">{rel(a.at)}</span>
                            </div>
                            <div className="tl-sub">
                              {a.orderId ? (
                                <button
                                  type="button"
                                  onClick={() => nav(`/orders/${a.orderId}`)}
                                  className="font-semibold text-blue-text underline-offset-2 active:underline"
                                >
                                  {a.orderNo}
                                </button>
                              ) : (
                                a.orderNo
                              )}
                              {a.detail ? ` · ${a.detail}` : ''}
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <EmptyState text={t('nothingWaiting')} />
                  )}
                </Card>
              </Section>
            </div>
          </div>
        )}
      </main>

      <TabBar active="home" />
      <Rail active="home" />
    </>
  );
}
