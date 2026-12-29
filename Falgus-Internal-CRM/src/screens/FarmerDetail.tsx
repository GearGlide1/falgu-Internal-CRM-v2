import React, { useMemo, useState } from 'react';
import { Navigate, useNavigate, useParams } from 'react-router-dom';
import { useSession } from '../lib/session';
import { dayShort, formatPhone, kg as fkg, rs, rs2 } from '../lib/format';
import { balanceOf, kgOf, net } from '../lib/orders';
import { BottomActionBar, OfflineBanner, Rail, TopBar } from '../components/shell';
import {
  Avatar,
  Button,
  Card,
  EmptyState,
  ErrorBanner,
  FilterChips,
  Hero,
  ListRow,
  MoneyLine,
  Section,
  Skeleton
} from '../components/ui';
import { StatusIndicator } from '../components/indicators';
import { Icon } from '../components/icons';

export default function FarmerDetail() {
  const { id } = useParams();
  const nav = useNavigate();
  const { ready, user, data, error, t, refresh } = useSession();
  const [tab, setTab] = useState<'orders' | 'payments' | 'details'>('orders');

  const farmer = useMemo(() => {
    const list = data?.farmers ?? [];
    return list.find(f => f._id === id || f.mobile === id) || null;
  }, [data, id]);

  const orders = useMemo(() => {
    if (!farmer || !data) return [];
    return data.orders
      .filter(o => o.farmer.mobile === farmer.mobile)
      .sort((a, b) => +new Date(b.createdAt) - +new Date(a.createdAt));
  }, [farmer, data]);

  if (ready && !user) return <Navigate to="/login" replace />;

  if (!data || !user) {
    return (
      <>
        <TopBar title={t('farmers')} onBack={() => nav(-1)} />
        <main className="wrap">
          <div className="narrow">
            {error ? (
              <ErrorBanner tone="danger" onRetry={() => { void refresh(); }} retryLabel={t('tryAgain')}>
                {error}
              </ErrorBanner>
            ) : (
              <Skeleton rows={4} hero avatar />
            )}
          </div>
        </main>
        <Rail active="farmers" />
      </>
    );
  }

  if (!farmer) {
    return (
      <>
        <TopBar title={t('farmers')} onBack={() => nav('/farmers')} />
        <main className="wrap">
          <div className="narrow">
            <Card>
              <EmptyState
                icon="users"
                text={t('farmerNotFound')}
                action={<Button variant="secondary" label={t('farmers')} onClick={() => nav('/farmers')} />}
              />
            </Card>
          </div>
        </main>
        <Rail active="farmers" />
      </>
    );
  }

  const outstanding = orders.reduce((s, o) => s + balanceOf(o), 0);
  const totalKg = orders.reduce((s, o) => s + kgOf(o), 0);
  const totalReceived = orders.reduce((s, o) => s + net(o), 0);
  const isSales = user.team === 'sales';

  const farmerPayments = (data.payments ?? [])
    .filter(p => orders.some(o => o._id === p.orderId))
    .sort((a, b) => +new Date(b.at) - +new Date(a.at));

  return (
    <>
      <TopBar title={farmer.name} onBack={() => (window.history.length > 1 ? nav(-1) : nav('/farmers'))} />
      <main className={`wrap ${isSales ? '' : '!pb-10'}`}>
        <div className="narrow">
          <OfflineBanner />

          {/* Header card: large avatar, name, village/district, mobile, Call */}
          <Card>
            <div className="flex items-center gap-3">
              <Avatar name={farmer.name} size="lg" tone="blue" />
              <div className="min-w-0 flex-1">
                <h2 className="m-0 truncate t-strong text-ink">{farmer.name}</h2>
                <div className="mt-0.5 truncate t-body text-ink-2">
                  {[farmer.village, farmer.district].filter(Boolean).join(', ') || '—'}
                </div>
                <div className="mt-0.5 t-caption num text-ink-2">+91 {formatPhone(farmer.mobile)}</div>
              </div>
              <Button asChild variant="tonal" small>
                <a href={`tel:+91${farmer.mobile}`} aria-label={t('callPerson', { name: farmer.name })}>
                  <Icon name="phone" size={18} />
                  <span>{t('call')}</span>
                </a>
              </Button>
            </div>
          </Card>

          {/* Navy hero: Balance due + 3-column strip */}
          <div className="mt-3">
            <Hero label={t('balanceDue')} value={rs2(outstanding)}>
              <div className="mt-4 grid grid-cols-3 gap-2 border-t border-white/15 pt-4 text-center">
                <div>
                  <div className="t-caption text-white/75">{t('colOrders')}</div>
                  <div className="mt-0.5 t-strong num text-white">{orders.length}</div>
                </div>
                <div className="border-x border-white/15 px-1">
                  <div className="t-caption text-white/75">{t('colKg')}</div>
                  <div className="mt-0.5 t-strong num text-white">{fkg(totalKg)}</div>
                </div>
                <div>
                  <div className="t-caption text-white/75">{t('received')}</div>
                  <div className="mt-0.5 t-strong num text-white">{rs(totalReceived)}</div>
                </div>
              </div>
            </Hero>
          </div>

          <div className="mt-4">
            <FilterChips<'orders' | 'payments' | 'details'>
              value={tab}
              onChange={setTab}
              ariaLabel={farmer.name}
              options={[
                { v: 'orders', label: t('allOrders') },
                { v: 'payments', label: t('paymentsTab') },
                { v: 'details', label: t('detailsTab') }
              ]}
            />
          </div>

          {tab === 'orders' ? (
            <Section>
              <Card flush>
                {orders.length === 0 ? (
                  <EmptyState icon="inbox" text={t('noOrders')} />
                ) : (
                  orders.map(o => (
                    <ListRow
                      key={o._id}
                      chevron
                      onClick={() => nav(`/orders/${o._id}`)}
                      title={o.orderNo}
                      sub={
                        <span className="inline-flex flex-wrap items-center gap-2 pt-0.5">
                          <StatusIndicator status={o.status} />
                          <span>{dayShort(o.pickupDate, data.today)}</span>
                        </span>
                      }
                      value={fkg(kgOf(o))}
                    />
                  ))
                )}
              </Card>
            </Section>
          ) : tab === 'payments' ? (
            <Section>
              <Card flush>
                {farmerPayments.length === 0 ? (
                  <EmptyState icon="rupee" text={t('noPayments')} />
                ) : (
                  farmerPayments.map(p => (
                    <ListRow
                      key={p._id}
                      title={p.kind === 'refund' ? t('act_refund') : t('paymentReceived')}
                      sub={`${p.orderNo} · ${p.mode}${p.ref ? ' · ' + p.ref : ''}`}
                      value={
                        <span className={p.kind === 'refund' ? 'text-danger' : 'text-green-text'}>
                          {p.kind === 'refund' ? '-' : ''}
                          {rs(p.amount)}
                        </span>
                      }
                    />
                  ))
                )}
              </Card>
            </Section>
          ) : (
            <Section>
              <Card>
                <MoneyLine k={t('mobile')} v={formatPhone(farmer.mobile)} />
                <MoneyLine k={t('village')} v={farmer.village || '—'} />
                <MoneyLine k={t('district')} v={farmer.district || '—'} />
              </Card>
            </Section>
          )}
        </div>
      </main>

      {isSales ? (
        <BottomActionBar solo>
          <Button
            icon="plus"
            label={t('newOrder')}
            block
            onClick={() => nav(`/orders/new?farmer=${farmer.mobile}`)}
          />
        </BottomActionBar>
      ) : null}

      <Rail active="farmers" />
    </>
  );
}
