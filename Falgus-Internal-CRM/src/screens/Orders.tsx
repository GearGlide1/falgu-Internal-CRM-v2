import React, { useMemo, useState } from 'react';
import { Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { useSession } from '../lib/session';
import { dayShort, kg as fkg, paidState, toYmd } from '../lib/format';
import { isAdjusted, kgOf } from '../lib/orders';
import type { Status } from '../lib/types';
import { AvatarButton, OfflineBanner, Rail, TabBar, TopBar } from '../components/shell';
import {
  BottomSheet,
  Button,
  Card,
  DateField,
  EmptyState,
  ErrorBanner,
  FilterChips,
  Label,
  SearchField,
  Skeleton
} from '../components/ui';
import { PaymentIndicator, StatusIndicator } from '../components/indicators';

type StatusFilter = 'all' | Status;
type PayFilter = 'all' | 'unpaid' | 'part' | 'paid';

const STATUS_TABS: StatusFilter[] = ['all', 'requested', 'approved', 'picked', 'rejected', 'cancelled'];

export default function Orders() {
  const nav = useNavigate();
  const [params] = useSearchParams();
  const { ready, user, data, error, t, refresh } = useSession();

  const initialStatus = (STATUS_TABS.includes(params.get('status') as StatusFilter) ? params.get('status') : 'all') as StatusFilter;
  const initialPay = (params.get('pay') === 'due' ? 'unpaid' : 'all') as PayFilter;

  const [status, setStatus] = useState<StatusFilter>(initialStatus);
  const [payFilter, setPayFilter] = useState<PayFilter>(initialPay);
  const [dateFilter, setDateFilter] = useState('');
  const [query, setQuery] = useState('');
  const [filterOpen, setFilterOpen] = useState(false);

  const orders = data?.orders ?? [];
  const today = data?.today || '';

  const counts = useMemo(() => {
    const c: Record<string, number> = { all: orders.length };
    for (const o of orders) c[o.status] = (c[o.status] || 0) + 1;
    return c;
  }, [orders]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return orders
      .filter(o => {
        if (status !== 'all' && o.status !== status) return false;
        if (dateFilter && toYmd(o.pickupDate) !== dateFilter) return false;
        if (payFilter !== 'all') {
          const ps = paidState(o);
          if (payFilter === 'paid' && ps !== 'paid' && ps !== 'over') return false;
          if (payFilter === 'part' && ps !== 'part') return false;
          if (payFilter === 'unpaid' && ps !== 'unpaid' && ps !== 'part') return false;
        }
        if (q) {
          const hay = [
            o.orderNo,
            o.farmer.name,
            o.farmer.mobile,
            o.farmer.village,
            o.token || '',
            o.vehicle?.number || ''
          ].join(' ').toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => +new Date(b.createdAt) - +new Date(a.createdAt));
  }, [orders, status, payFilter, dateFilter, query]);

  if (ready && !user) return <Navigate to="/login" replace />;

  const activeFiltersCount = (status !== 'all' ? 1 : 0) + (payFilter !== 'all' ? 1 : 0) + (dateFilter ? 1 : 0);
  const clearFilters = () => {
    setStatus('all');
    setPayFilter('all');
    setDateFilter('');
    setQuery('');
  };

  return (
    <>
      <TopBar title={t('orders')} actions={<AvatarButton />} />
      <main className="wrap">
        <OfflineBanner />
        {!data && error ? (
          <ErrorBanner tone="danger" onRetry={() => { void refresh(); }} retryLabel={t('tryAgain')}>
            {error}
          </ErrorBanner>
        ) : !data ? (
          <Skeleton rows={5} />
        ) : (
          <>
            {/* Sticky search + filter button with active count */}
            <div className="sticky top-[calc(60px+env(safe-area-inset-top))] z-20 -mx-4 bg-page/95 px-4 pb-2 pt-1 backdrop-blur-sm lg:mx-0 lg:px-0">
              <div className="flex items-center gap-2">
                <SearchField
                  value={query}
                  onChange={setQuery}
                  placeholder={t('searchOrdersPlaceholder')}
                  ariaLabel={t('search')}
                  className="flex-1"
                />
                <Button
                  variant={activeFiltersCount > 0 ? 'tonal' : 'secondary'}
                  icon="filter"
                  onClick={() => setFilterOpen(true)}
                  aria-label={t('filter')}
                  className="h-[52px] shrink-0 px-4"
                >
                  {activeFiltersCount > 0 ? `${t('filter')} (${activeFiltersCount})` : t('filter')}
                </Button>
              </div>

              {/* Scrollable status tabs with live counts */}
              <div className="-mx-4 mt-2.5 overflow-x-auto px-4 pb-1 lg:mx-0 lg:px-0">
                <div role="tablist" aria-label={t('colStatus')} className="flex w-max gap-2">
                  {STATUS_TABS.map(s => {
                    const active = status === s;
                    return (
                      <button
                        key={s}
                        type="button"
                        role="tab"
                        aria-selected={active}
                        onClick={() => setStatus(s)}
                        className={`inline-flex min-h-[48px] items-center gap-2 whitespace-nowrap rounded-full border px-4 t-label font-semibold transition-colors duration-fast ease-token ${
                          active
                            ? 'border-navy bg-navy text-white'
                            : 'border-line bg-card text-ink active:bg-fill'
                        }`}
                      >
                        <span>{t('st_' + s)}</span>
                        <span
                          className={`rounded-full px-2 py-0.5 t-caption font-semibold num ${
                            active ? 'bg-white/20 text-white' : 'bg-fill text-ink-2'
                          }`}
                        >
                          {counts[s] || 0}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="mt-3 flex flex-col gap-3">
              {filtered.length === 0 ? (
                <Card>
                  {orders.length === 0 ? (
                    <EmptyState icon="inbox" text={t('noOrders')} />
                  ) : (
                    <EmptyState
                      icon="search"
                      text={t('noFilteredOrders')}
                      action={
                        <Button
                          variant="secondary"
                          small
                          label={t('clearFilters')}
                          onClick={clearFilters}
                        />
                      }
                    />
                  )}
                </Card>
              ) : (
                filtered.map(o => {
                  const edited = isAdjusted(o);
                  return (
                    <button
                      key={o._id}
                      type="button"
                      onClick={() => nav(`/orders/${o._id}`)}
                      className="w-full rounded-card border border-line bg-card p-4 text-left transition-colors duration-fast ease-token hover:border-line-strong active:bg-fill"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <div className="truncate t-strong text-ink">{o.farmer.name}</div>
                          <div className="mt-0.5 truncate t-caption text-ink-2">
                            <span className="num">{o.orderNo}</span> · {dayShort(o.pickupDate, today)}
                            {o.vehicle?.number ? <span className="num"> · {o.vehicle.number}</span> : null}
                          </div>
                        </div>
                        <div className="shrink-0 text-right">
                          <div className="t-strong num text-ink">{fkg(kgOf(o))}</div>
                          {edited ? (
                            <span className="mt-1 inline-block rounded-full bg-blue-tint px-2.5 py-0.5 t-caption font-semibold text-blue-text">
                              {t('adjustedChip')}
                            </span>
                          ) : null}
                        </div>
                      </div>
                      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-line pt-2.5">
                        <StatusIndicator status={o.status} />
                        <PaymentIndicator order={o} />
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </>
        )}
      </main>

      <TabBar active="orders" />
      <Rail active="orders" />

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
          <Label className="mb-2">{t('colStatus')}</Label>
          <FilterChips
            value={status}
            onChange={setStatus}
            ariaLabel={t('colStatus')}
            options={STATUS_TABS.map(s => ({ v: s, label: t('st_' + s) }))}
          />
        </div>
        <div className="mt-5">
          <Label className="mb-2">{t('paymentStatus')}</Label>
          <FilterChips
            value={payFilter}
            onChange={setPayFilter}
            ariaLabel={t('paymentStatus')}
            options={[
              { v: 'all', label: t('payAll') },
              { v: 'unpaid', label: t('payPending') },
              { v: 'part', label: t('payPart') },
              { v: 'paid', label: t('payPaid') }
            ]}
          />
        </div>
        <div className="mt-5">
          <DateField
            label={t('pickupDate')}
            value={dateFilter}
            onChange={setDateFilter}
            chips={[
              { label: t('anyDate'), value: '' },
              { label: t('today'), value: today }
            ]}
          />
        </div>
      </BottomSheet>
    </>
  );
}
