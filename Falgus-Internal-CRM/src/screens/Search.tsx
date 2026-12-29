import React, { useEffect, useMemo, useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { useSession } from '../lib/session';
import { dayShort, formatPhone, kg as fkg, tokenGroups } from '../lib/format';
import { kgOf } from '../lib/orders';
import { OfflineBanner, Rail, TopBar } from '../components/shell';
import { Card, EmptyState, ListRow, SearchField, Section, Skeleton } from '../components/ui';
import { Icon } from '../components/icons';

const RECENTS_KEY = 'fcp.recentSearches';
function loadRecents(): string[] {
  try {
    const x = JSON.parse(sessionStorage.getItem(RECENTS_KEY) || '[]');
    return Array.isArray(x) ? x.slice(0, 6) : [];
  } catch {
    return [];
  }
}
function saveRecent(q: string) {
  const s = q.trim();
  if (!s) return;
  try {
    const next = [s, ...loadRecents().filter(x => x.toLowerCase() !== s.toLowerCase())].slice(0, 6);
    sessionStorage.setItem(RECENTS_KEY, JSON.stringify(next));
  } catch { /* ignore */ }
}

function Highlight({ text, query }: { text: string; query: string }) {
  const q = query.trim();
  if (!q) return <>{text}</>;
  const idx = text.toLowerCase().indexOf(q.toLowerCase());
  if (idx === -1) return <>{text}</>;
  return (
    <>
      {text.slice(0, idx)}
      <mark className="rounded bg-warn-tint px-0.5 text-warn-text">{text.slice(idx, idx + q.length)}</mark>
      {text.slice(idx + q.length)}
    </>
  );
}

export default function Search() {
  const nav = useNavigate();
  const { ready, user, data, loading, t } = useSession();
  const [raw, setRaw] = useState('');
  const [query, setQuery] = useState('');
  const [recents, setRecents] = useState<string[]>(loadRecents);

  useEffect(() => {
    const id = window.setTimeout(() => setQuery(raw.trim()), 250);
    return () => window.clearTimeout(id);
  }, [raw]);

  const results = useMemo(() => {
    const q = query.toLowerCase();
    if (!q || !data) return { farmers: [], orders: [], tokens: [], vehicles: [] };
    const cleanTok = q.replace(/\s+/g, '');
    return {
      farmers: data.farmers
        .filter(f => [f.name, f.mobile, f.village, f.district].join(' ').toLowerCase().includes(q))
        .slice(0, 5),
      orders: data.orders
        .filter(o => [o.orderNo, o.farmer.name, o.farmer.mobile, o.farmer.village].join(' ').toLowerCase().includes(q))
        .slice(0, 5),
      tokens: data.orders.filter(o => o.token && o.token.toLowerCase().includes(cleanTok)).slice(0, 5),
      vehicles: data.orders
        .filter(o => o.vehicle?.number && o.vehicle.number.toLowerCase().includes(q))
        .slice(0, 5)
    };
  }, [query, data]);

  if (ready && !user) return <Navigate to="/login" replace />;

  const totalHits = results.farmers.length + results.orders.length + results.tokens.length + results.vehicles.length;

  function openAndRemember(path: string) {
    if (query) {
      saveRecent(query);
      setRecents(loadRecents());
    }
    nav(path);
  }

  return (
    <>
      <TopBar title={t('search')} onBack={() => (window.history.length > 1 ? nav(-1) : nav('/'))} />
      <main className="wrap">
        <div className="narrow">
          <OfflineBanner />
          <SearchField
            value={raw}
            onChange={setRaw}
            autoFocus
            placeholder={t('searchPlaceholder')}
            ariaLabel={t('search')}
            clearLabel={t('clear')}
          />

          {!data && loading ? (
            <div className="mt-4">
              <Skeleton rows={4} />
            </div>
          ) : !query ? (
            recents.length > 0 ? (
              <Section title={t('recentSearches')}>
                <div className="flex flex-wrap gap-2">
                  {recents.map(r => (
                    <button
                      key={r}
                      type="button"
                      onClick={() => {
                        setRaw(r);
                        setQuery(r);
                      }}
                      className="inline-flex min-h-[48px] items-center gap-1.5 rounded-full border border-line bg-card px-4 t-label font-medium text-ink transition-colors duration-fast ease-token active:bg-fill"
                    >
                      <Icon name="history" size={16} className="text-ink-2" />
                      <span>{r}</span>
                    </button>
                  ))}
                </div>
              </Section>
            ) : (
              <div className="mt-6">
                <Card>
                  <EmptyState icon="search" text={t('searchHint')} />
                </Card>
              </div>
            )
          ) : totalHits === 0 ? (
            <div className="mt-6">
              <Card>
                <EmptyState icon="search" text={t('nothingFound', { q: query })} />
              </Card>
            </div>
          ) : (
            <>
              {results.farmers.length > 0 ? (
                <Section title={t('farmers')}>
                  <Card flush>
                    {results.farmers.map(f => (
                      <ListRow
                        key={f._id}
                        leading={
                          <span className="grid h-10 w-10 place-items-center rounded-full bg-blue-tint text-navy">
                            <Icon name="users" size={18} />
                          </span>
                        }
                        onClick={() => openAndRemember(`/farmers/${f._id}`)}
                        chevron
                        title={<Highlight text={f.name} query={query} />}
                        sub={
                          <span>
                            {f.village || '—'} · <span className="num">{formatPhone(f.mobile)}</span>
                          </span>
                        }
                      />
                    ))}
                  </Card>
                </Section>
              ) : null}

              {results.orders.length > 0 ? (
                <Section title={t('orders')}>
                  <Card flush>
                    {results.orders.map(o => (
                      <ListRow
                        key={o._id}
                        leading={
                          <span className="grid h-10 w-10 place-items-center rounded-full bg-fill text-ink">
                            <Icon name="list" size={18} />
                          </span>
                        }
                        onClick={() => openAndRemember(`/orders/${o._id}`)}
                        chevron
                        title={<Highlight text={o.farmer.name} query={query} />}
                        sub={
                          <span>
                            <Highlight text={o.orderNo} query={query} /> · {dayShort(o.pickupDate, data?.today)} ·{' '}
                            {t('st_' + o.status)}
                          </span>
                        }
                        value={fkg(kgOf(o))}
                      />
                    ))}
                  </Card>
                </Section>
              ) : null}

              {results.tokens.length > 0 ? (
                <Section title={t('tokens')}>
                  <Card flush>
                    {results.tokens.map(o => (
                      <ListRow
                        key={o._id}
                        leading={
                          <span className="grid h-10 w-10 place-items-center rounded-full bg-green-tint text-green-text">
                            <Icon name="scan" size={18} />
                          </span>
                        }
                        onClick={() => openAndRemember(`/orders/${o._id}`)}
                        chevron
                        title={
                          <span className="num">
                            <Highlight text={tokenGroups(o.token || '')} query={query} />
                          </span>
                        }
                        sub={`${o.farmer.name} · ${t('st_' + o.status)}`}
                      />
                    ))}
                  </Card>
                </Section>
              ) : null}

              {results.vehicles.length > 0 ? (
                <Section title={t('vehicles')}>
                  <Card flush>
                    {results.vehicles.map(o => (
                      <ListRow
                        key={o._id}
                        leading={
                          <span className="grid h-10 w-10 place-items-center rounded-full bg-warn-tint text-warn-text">
                            <Icon name="truck" size={18} />
                          </span>
                        }
                        onClick={() => openAndRemember(`/orders/${o._id}`)}
                        chevron
                        title={
                          <span className="num">
                            <Highlight text={o.vehicle?.number || ''} query={query} />
                          </span>
                        }
                        sub={`${o.vehicle?.driverName || o.farmer.name} · ${o.orderNo}`}
                      />
                    ))}
                  </Card>
                </Section>
              ) : null}
            </>
          )}
        </div>
      </main>
      <Rail active="home" />
    </>
  );
}
