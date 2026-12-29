// Admin dashboard ('/' for Admin) and Reports ('/reports').
// Lazy-loaded so staff phone bundles never include Recharts.
import React, { useEffect, useMemo, useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import {
  Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis
} from 'recharts';
import { api } from '../lib/api';
import { useSession } from '../lib/session';
import { dayShort, kg as fkg, lastMonthRange, monthRange, rs, rs2, toYmd } from '../lib/format';
import { kgOf } from '../lib/orders';
import type { ReportResponse, Status } from '../lib/types';
import { AvatarButton, OfflineBanner, Rail, SearchButton, TabBar, TopBar } from '../components/shell';
import { Button, Card, DateField, EmptyState, ErrorBanner, FilterChips, Hero, Section, Skeleton } from '../components/ui';

type Preset = 'this' | 'last' | 'custom';
const STATUS_ORDER: Status[] = ['requested', 'approved', 'picked', 'rejected', 'cancelled'];
const STATUS_COLORS: Record<Status, string> = {
  requested: 'var(--warn-text)',
  approved: 'var(--blue)',
  picked: 'var(--green)',
  rejected: 'var(--danger)',
  cancelled: 'var(--grey-text)'
};

function inRange(d: string | null | undefined, from: string, to: string) {
  const s = toYmd(d);
  if (!s) return false;
  if (from && s < from) return false;
  if (to && s > to) return false;
  return true;
}

function shortName(name: string, max = 12) {
  const s = (name || '').trim();
  return s.length > max ? `${s.slice(0, max - 1)}…` : s;
}

function ChartTableToggle({ show, onToggle, t }: { show: boolean; onToggle: () => void; t: (k: string) => string }) {
  return (
    <button type="button" onClick={onToggle} className="section-link">
      {show ? t('hideTable') : t('showTable')}
    </button>
  );
}

export default function AdminDashboard({ mode = 'dashboard' }: { mode?: 'dashboard' | 'reports' }) {
  const nav = useNavigate();
  const { ready, user, data, error, online, t, errText, refresh } = useSession();

  const today = data?.today || toYmd(new Date());
  const thisM = useMemo(() => monthRange(today), [today]);
  const lastM = useMemo(() => lastMonthRange(today), [today]);

  const [preset, setPreset] = useState<Preset>('this');
  const [from, setFrom] = useState(thisM.from);
  const [to, setTo] = useState(thisM.to);
  const [report, setReport] = useState<ReportResponse | null>(null);
  const [repBusy, setRepBusy] = useState(false);
  const [repErr, setRepErr] = useState<string | null>(null);

  const [showDailyTbl, setShowDailyTbl] = useState(false);
  const [showStatusTbl, setShowStatusTbl] = useState(false);
  const [showValueTbl, setShowValueTbl] = useState(false);
  const [showVolTbl, setShowVolTbl] = useState(false);

  useEffect(() => {
    if (preset === 'this') {
      setFrom(thisM.from);
      setTo(thisM.to);
    } else if (preset === 'last') {
      setFrom(lastM.from);
      setTo(lastM.to);
    }
  }, [preset, thisM.from, thisM.to, lastM.from, lastM.to]);

  useEffect(() => {
    if (!user || user.team !== 'admin' || !from || !to) return;
    let live = true;
    setRepBusy(true);
    setRepErr(null);
    api<ReportResponse>('GET', `/api/reports?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`)
      .then(r => { if (live) setReport(r); })
      .catch(e => { if (live) setRepErr(errText(e)); })
      .finally(() => { if (live) setRepBusy(false); });
    return () => { live = false; };
  }, [user, from, to, errText]);

  const totals = useMemo(() => {
    const rows = report?.sales ?? [];
    return rows.reduce(
      (a, r) => ({ billed: a.billed + r.sales, collected: a.collected + r.collected, due: a.due + r.due }),
      { billed: 0, collected: 0, due: 0 }
    );
  }, [report]);

  const rangeOrders = useMemo(
    () => (data?.orders ?? []).filter(o => inRange(o.createdAt, from, to)),
    [data, from, to]
  );

  const dailySeries = useMemo(() => {
    const map = new Map<string, number>();
    for (const p of data?.payments ?? []) {
      if (!inRange(p.at, from, to)) continue;
      const d = toYmd(p.at);
      const val = p.kind === 'refund' ? -p.amount : p.amount;
      map.set(d, (map.get(d) || 0) + val);
    }
    return [...map.entries()]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([date, amount]) => ({ date, label: dayShort(date, today), amount: Math.round(amount * 100) / 100 }));
  }, [data, from, to, today]);

  const statusSeries = useMemo(() => {
    const counts = new Map<Status, number>();
    for (const o of rangeOrders) counts.set(o.status, (counts.get(o.status) || 0) + 1);
    return STATUS_ORDER.map(s => ({ status: s, label: t('st_' + s), count: counts.get(s) || 0 }));
  }, [rangeOrders, t]);

  const topFarmers = useMemo(() => {
    const map = new Map<string, { mobile: string; name: string; value: number; volume: number }>();
    for (const o of rangeOrders) {
      if (o.status === 'rejected' || o.status === 'cancelled') continue;
      const cur = map.get(o.farmer.mobile) || { mobile: o.farmer.mobile, name: o.farmer.name, value: 0, volume: 0 };
      cur.value += o.amount;
      cur.volume += kgOf(o);
      map.set(o.farmer.mobile, cur);
    }
    const list = [...map.values()];
    return {
      byValue: [...list].sort((a, b) => b.value - a.value).slice(0, 6),
      byVolume: [...list].sort((a, b) => b.volume - a.volume).slice(0, 6)
    };
  }, [rangeOrders]);

  if (ready && !user) return <Navigate to="/login" replace />;

  if (user && user.team !== 'admin') {
    return (
      <>
        <TopBar title={t('reports')} onBack={() => nav('/')} />
        <main className="wrap">
          <div className="narrow">
            <Card>
              <EmptyState
                icon="shield"
                text={t('onlyAdmin')}
                action={<Button variant="secondary" label={t('goHome')} onClick={() => nav('/')} />}
              />
            </Card>
          </div>
        </main>
        <Rail active="home" />
      </>
    );
  }

  const hasRangeActivity = rangeOrders.length > 0 || dailySeries.length > 0 || (report?.sales.length ?? 0) > 0;
  const activeNav = mode === 'reports' ? 'reports' : 'home';

  return (
    <>
      <TopBar
        title={mode === 'reports' ? t('reports') : t('dashboardTitle')}
        sub={t('admin')}
        actions={
          <>
            <SearchButton />
            <AvatarButton />
          </>
        }
      />

      <main className="wrap">
        <OfflineBanner />
        {!data && error ? (
          <ErrorBanner tone="danger" onRetry={() => { void refresh(); }} retryLabel={t('tryAgain')}>
            {error}
          </ErrorBanner>
        ) : !data ? (
          <>
            <Skeleton rows={3} hero />
            <div className="mt-4">
              <Skeleton rows={4} />
            </div>
          </>
        ) : (
          <>
            {/* Pinned date chips + active range */}
            <div className="sticky top-[calc(60px+env(safe-area-inset-top))] z-20 -mx-4 border-b border-line bg-page/95 px-4 py-3 backdrop-blur-sm lg:mx-0 lg:rounded-card lg:border lg:bg-card lg:px-4">
              <div className="flex flex-col gap-2.5 md:flex-row md:items-center md:justify-between">
                <FilterChips<Preset>
                  value={preset}
                  onChange={setPreset}
                  ariaLabel={t('customRange')}
                  options={[
                    { v: 'this', label: t('thisMonth') },
                    { v: 'last', label: t('lastMonth') },
                    { v: 'custom', label: t('customRange') }
                  ]}
                />
                <div className="t-caption font-semibold text-ink-2 num">{from} → {to}</div>
              </div>
              {preset === 'custom' ? (
                <div className="mt-3 grid grid-cols-2 gap-3">
                  <DateField label={t('fromDate')} value={from} onChange={setFrom} max={to || undefined} />
                  <DateField label={t('toDate')} value={to} onChange={setTo} min={from || undefined} />
                </div>
              ) : null}
            </div>

            {repErr ? (
              <div className="mt-3">
                <ErrorBanner tone="danger">{repErr}</ErrorBanner>
              </div>
            ) : null}

            {/* Billed navy hero + Collected (green) and Outstanding side by side */}
            <div className="mt-4 grid grid-cols-1 gap-3 lg:grid-cols-3">
              <Hero
                label={t('billed')}
                value={repBusy && !report ? '—' : rs(totals.billed)}
                sub={t('billedNote')}
              />
              <div className="grid grid-cols-2 gap-3 lg:col-span-2">
                <Card className="p-4 flex flex-col justify-center">
                  <div className="t-label text-ink-2">{t('collected')}</div>
                  <div className="mt-1 t-title num text-green-text lg:t-display">
                    {repBusy && !report ? '—' : rs(totals.collected)}
                  </div>
                  <div className="mt-1 t-caption text-ink-2">{t('collectedNote')}</div>
                </Card>
                <Card className="p-4 flex flex-col justify-center">
                  <div className="t-label text-ink-2">{t('outstanding')}</div>
                  <div className="mt-1 t-title num text-warn-text lg:t-display">
                    {repBusy && !report ? '—' : rs(totals.due)}
                  </div>
                  <div className="mt-1 t-caption text-ink-2">{t('outstandingNote')}</div>
                </Card>
              </div>
            </div>

            {!hasRangeActivity && !repBusy ? (
              <div className="mt-6">
                <Card>
                  <EmptyState icon="chart" text={t('noRangeData')} />
                </Card>
              </div>
            ) : (
              <>
                <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                  <Section
                    title={t('dailyCollections')}
                    action={<ChartTableToggle show={showDailyTbl} onToggle={() => setShowDailyTbl(s => !s)} t={t} />}
                  >
                    <Card>
                      {dailySeries.length === 0 ? (
                        <p className="m-0 py-6 text-center t-body text-ink-2">{t('noRangeData')}</p>
                      ) : !showDailyTbl ? (
                        <div className="h-[240px] w-full">
                          <ResponsiveContainer width="100%" height="100%">
                            <BarChart data={dailySeries} margin={{ top: 8, right: 8, left: 0, bottom: 8 }}>
                              <CartesianGrid stroke="var(--border)" strokeDasharray="3 3" vertical={false} />
                              <XAxis dataKey="label" tick={{ fill: 'var(--text-2)', fontSize: 13 }} axisLine={{ stroke: 'var(--border)' }} tickLine={false} />
                              <YAxis tickFormatter={(v: number) => rs(v)} tick={{ fill: 'var(--text-2)', fontSize: 13 }} width={76} axisLine={false} tickLine={false} />
                              <Tooltip
                                formatter={(val: unknown) => [rs2(Number(val)), t('collected')]}
                                contentStyle={{ background: 'var(--card)', border: '1px solid var(--border)', borderRadius: 12, fontSize: 13 }}
                              />
                              <Bar dataKey="amount" name={t('collected')} fill="var(--navy)" radius={[6, 6, 0, 0]} isAnimationActive={false} />
                            </BarChart>
                          </ResponsiveContainer>
                        </div>
                      ) : (
                        <div className="overflow-x-auto">
                          <table className="w-full border-collapse text-left t-label">
                            <thead>
                              <tr className="border-b border-line text-ink-2">
                                <th className="py-2 pr-3 font-medium">{t('colDate')}</th>
                                <th className="py-2 text-right font-medium">{t('colAmount')}</th>
                              </tr>
                            </thead>
                            <tbody>
                              {dailySeries.map(d => (
                                <tr key={d.date} className="border-b border-line last:border-b-0">
                                  <td className="py-2 pr-3 text-ink">{d.label}</td>
                                  <td className="py-2 text-right num text-ink">{rs2(d.amount)}</td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      )}
                    </Card>
                  </Section>

                  <Section
                    title={t('ordersByStatus')}
                    action={<ChartTableToggle show={showStatusTbl} onToggle={() => setShowStatusTbl(s => !s)} t={t} />}
                  >
                    <Card>
                      {!showStatusTbl ? (
                        <div className="h-[240px] w-full">
                          <ResponsiveContainer width="100%" height="100%">
                            <BarChart data={statusSeries} layout="vertical" margin={{ top: 4, right: 20, left: 4, bottom: 4 }}>
                              <CartesianGrid stroke="var(--border)" strokeDasharray="3 3" horizontal={false} />
                              <XAxis type="number" allowDecimals={false} tick={{ fill: 'var(--text-2)', fontSize: 13 }} axisLine={{ stroke: 'var(--border)' }} tickLine={false} />
                              <YAxis type="category" dataKey="label" width={92} tick={{ fill: 'var(--text)', fontSize: 13 }} axisLine={false} tickLine={false} />
                              <Tooltip
                                formatter={(val: unknown) => [Number(val), t('colCount')]}
                                contentStyle={{ background: 'var(--card)', border: '1px solid var(--border)', borderRadius: 12, fontSize: 13 }}
                              />
                              <Bar dataKey="count" name={t('colCount')} radius={[0, 6, 6, 0]} isAnimationActive={false}>
                                {statusSeries.map(s => (
                                  <Cell key={s.status} fill={STATUS_COLORS[s.status]} />
                                ))}
                              </Bar>
                            </BarChart>
                          </ResponsiveContainer>
                        </div>
                      ) : (
                        <div className="overflow-x-auto">
                          <table className="w-full border-collapse text-left t-label">
                            <thead>
                              <tr className="border-b border-line text-ink-2">
                                <th className="py-2 pr-3 font-medium">{t('colStatus')}</th>
                                <th className="py-2 text-right font-medium">{t('colCount')}</th>
                              </tr>
                            </thead>
                            <tbody>
                              {statusSeries.map(s => (
                                <tr key={s.status} className="border-b border-line last:border-b-0">
                                  <td className="py-2 pr-3 text-ink">{s.label}</td>
                                  <td className="py-2 text-right num text-ink">{s.count}</td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      )}
                    </Card>
                  </Section>
                </div>

                <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                  <Section
                    title={t('topFarmersValue')}
                    action={<ChartTableToggle show={showValueTbl} onToggle={() => setShowValueTbl(s => !s)} t={t} />}
                  >
                    <Card>
                      {topFarmers.byValue.length === 0 ? (
                        <p className="m-0 py-6 text-center t-body text-ink-2">{t('noRangeData')}</p>
                      ) : !showValueTbl ? (
                        <div className="h-[240px] w-full">
                          <ResponsiveContainer width="100%" height="100%">
                            <BarChart data={topFarmers.byValue} layout="vertical" margin={{ top: 4, right: 16, left: 4, bottom: 4 }}>
                              <CartesianGrid stroke="var(--border)" strokeDasharray="3 3" horizontal={false} />
                              <XAxis type="number" tickFormatter={(v: number) => rs(v)} tick={{ fill: 'var(--text-2)', fontSize: 13 }} axisLine={{ stroke: 'var(--border)' }} tickLine={false} />
                              <YAxis type="category" dataKey="name" width={104} tickFormatter={(v: string) => shortName(v, 13)} tick={{ fill: 'var(--text)', fontSize: 13 }} axisLine={false} tickLine={false} />
                              <Tooltip
                                formatter={(val: unknown) => [rs2(Number(val)), t('colAmount')]}
                                contentStyle={{ background: 'var(--card)', border: '1px solid var(--border)', borderRadius: 12, fontSize: 13 }}
                              />
                              <Bar dataKey="value" name={t('colAmount')} fill="var(--green)" radius={[0, 6, 6, 0]} isAnimationActive={false} />
                            </BarChart>
                          </ResponsiveContainer>
                        </div>
                      ) : (
                        <table className="w-full border-collapse text-left t-label">
                          <thead>
                            <tr className="border-b border-line text-ink-2">
                              <th className="py-2 pr-3 font-medium">{t('colFarmer')}</th>
                              <th className="py-2 text-right font-medium">{t('colAmount')}</th>
                            </tr>
                          </thead>
                          <tbody>
                            {topFarmers.byValue.map(f => (
                              <tr key={f.mobile} className="border-b border-line last:border-b-0">
                                <td className="py-2 pr-3 text-ink">{f.name}</td>
                                <td className="py-2 text-right num text-ink">{rs2(f.value)}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      )}
                    </Card>
                  </Section>

                  <Section
                    title={t('topFarmersVolume')}
                    action={<ChartTableToggle show={showVolTbl} onToggle={() => setShowVolTbl(s => !s)} t={t} />}
                  >
                    <Card>
                      {topFarmers.byVolume.length === 0 ? (
                        <p className="m-0 py-6 text-center t-body text-ink-2">{t('noRangeData')}</p>
                      ) : !showVolTbl ? (
                        <div className="h-[240px] w-full">
                          <ResponsiveContainer width="100%" height="100%">
                            <BarChart data={topFarmers.byVolume} layout="vertical" margin={{ top: 4, right: 16, left: 4, bottom: 4 }}>
                              <CartesianGrid stroke="var(--border)" strokeDasharray="3 3" horizontal={false} />
                              <XAxis type="number" tickFormatter={(v: number) => `${v}`} tick={{ fill: 'var(--text-2)', fontSize: 13 }} axisLine={{ stroke: 'var(--border)' }} tickLine={false} />
                              <YAxis type="category" dataKey="name" width={104} tickFormatter={(v: string) => shortName(v, 13)} tick={{ fill: 'var(--text)', fontSize: 13 }} axisLine={false} tickLine={false} />
                              <Tooltip
                                formatter={(val: unknown) => [fkg(Number(val)), t('colKg')]}
                                contentStyle={{ background: 'var(--card)', border: '1px solid var(--border)', borderRadius: 12, fontSize: 13 }}
                              />
                              <Bar dataKey="volume" name={t('colKg')} fill="var(--navy)" radius={[0, 6, 6, 0]} isAnimationActive={false} />
                            </BarChart>
                          </ResponsiveContainer>
                        </div>
                      ) : (
                        <table className="w-full border-collapse text-left t-label">
                          <thead>
                            <tr className="border-b border-line text-ink-2">
                              <th className="py-2 pr-3 font-medium">{t('colFarmer')}</th>
                              <th className="py-2 text-right font-medium">{t('colKg')}</th>
                            </tr>
                          </thead>
                          <tbody>
                            {topFarmers.byVolume.map(f => (
                              <tr key={f.mobile} className="border-b border-line last:border-b-0">
                                <td className="py-2 pr-3 text-ink">{f.name}</td>
                                <td className="py-2 text-right num text-ink">{fkg(f.volume)}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      )}
                    </Card>
                  </Section>
                </div>

                {/* Sales performance table with sticky name column */}
                <Section title={t('salesByPerson')}>
                  <Card flush className="p-0">
                    <p className="m-0 border-b border-line px-4 py-3 t-caption text-ink-2">{t('reportsTimingNote')}</p>
                    {!report || report.sales.length === 0 ? (
                      <p className="m-0 px-4 py-6 t-body text-ink-2">{online ? t('noRangeData') : t('noInternet')}</p>
                    ) : (
                      <div className="overflow-x-auto">
                        <table className="w-full min-w-[560px] border-collapse text-left t-label">
                          <thead>
                            <tr className="border-b border-line text-ink-2">
                              <th className="sticky left-0 z-10 bg-card py-3 pl-4 pr-3 font-semibold">{t('actor')}</th>
                              <th className="py-3 px-2 text-right font-medium">{t('colOrders')}</th>
                              <th className="py-3 px-2 text-right font-medium">{t('colPicked')}</th>
                              <th className="py-3 px-2 text-right font-medium">{t('colKg')}</th>
                              <th className="py-3 px-2 text-right font-medium">{t('billed')}</th>
                              <th className="py-3 px-2 text-right font-medium">{t('collected')}</th>
                              <th className="py-3 pl-2 pr-4 text-right font-medium">{t('outstanding')}</th>
                            </tr>
                          </thead>
                          <tbody>
                            {report.sales.map(r => (
                              <tr key={r.id} className="border-b border-line last:border-b-0">
                                <td className="sticky left-0 z-10 bg-card py-3 pl-4 pr-3 font-semibold text-ink">{r.name}</td>
                                <td className="py-3 px-2 text-right num text-ink">{r.orders}</td>
                                <td className="py-3 px-2 text-right num text-ink">{r.picked}</td>
                                <td className="py-3 px-2 text-right num text-ink">{fkg(r.kg)}</td>
                                <td className="py-3 px-2 text-right num text-ink">{rs(r.sales)}</td>
                                <td className="py-3 px-2 text-right num text-green-text">{rs(r.collected)}</td>
                                <td className="py-3 pl-2 pr-4 text-right num text-warn-text">{rs(r.due)}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </Card>
                </Section>

                {/* Ops performance table with sticky name column */}
                <Section title={t('opsByPerson')}>
                  <Card flush className="p-0">
                    {!report || report.ops.length === 0 ? (
                      <p className="m-0 px-4 py-6 t-body text-ink-2">{online ? t('noRangeData') : t('noInternet')}</p>
                    ) : (
                      <div className="overflow-x-auto">
                        <table className="w-full min-w-[480px] border-collapse text-left t-label">
                          <thead>
                            <tr className="border-b border-line text-ink-2">
                              <th className="sticky left-0 z-10 bg-card py-3 pl-4 pr-3 font-semibold">{t('actor')}</th>
                              <th className="py-3 px-2 text-right font-medium">{t('colApproved')}</th>
                              <th className="py-3 px-2 text-right font-medium">{t('colRejected')}</th>
                              <th className="py-3 px-2 text-right font-medium">{t('colPicked')}</th>
                              <th className="py-3 px-2 text-right font-medium">{t('colKg')}</th>
                              <th className="py-3 pl-2 pr-4 text-right font-medium">{t('collected')}</th>
                            </tr>
                          </thead>
                          <tbody>
                            {report.ops.map(r => (
                              <tr key={r.id} className="border-b border-line last:border-b-0">
                                <td className="sticky left-0 z-10 bg-card py-3 pl-4 pr-3 font-semibold text-ink">{r.name}</td>
                                <td className="py-3 px-2 text-right num text-ink">{r.approved}</td>
                                <td className="py-3 px-2 text-right num text-ink">{r.rejected}</td>
                                <td className="py-3 px-2 text-right num text-ink">{r.picked}</td>
                                <td className="py-3 px-2 text-right num text-ink">{fkg(r.kgLoaded)}</td>
                                <td className="py-3 pl-2 pr-4 text-right num text-green-text">{rs(r.collected)}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </Card>
                </Section>
              </>
            )}
          </>
        )}
      </main>

      <TabBar active={activeNav} />
      <Rail active={activeNav} />
    </>
  );
}
