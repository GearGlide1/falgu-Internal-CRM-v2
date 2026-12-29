import React, { useMemo, useRef, useState } from 'react';
import { Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { api } from '../lib/api';
import { useSession } from '../lib/session';
import { addDays, day, formatPhone, kg as fkg, rs2 } from '../lib/format';
import type { Farmer, Order } from '../lib/types';
import { BottomActionBar, OfflineBanner, Rail, TopBar } from '../components/shell';
import {
  Avatar,
  Button,
  Card,
  DateField,
  EmptyState,
  ErrorBanner,
  Input,
  ListRow,
  MoneyLine,
  SearchField,
  Section,
  Skeleton,
  TextAreaField
} from '../components/ui';
import { Icon } from '../components/icons';

export default function NewOrder() {
  const nav = useNavigate();
  const [params] = useSearchParams();
  const { ready, user, data, online, t, refresh, errText } = useSession();

  const preFarmerMobile = params.get('farmer') || '';
  const initialFarmer = useMemo(
    () => (preFarmerMobile ? data?.farmers.find(f => f.mobile === preFarmerMobile) || null : null),
    [data, preFarmerMobile]
  );

  const [step, setStep] = useState<1 | 2 | 3>(initialFarmer ? 2 : 1);
  const [picked, setPicked] = useState<Farmer | null>(initialFarmer);
  const [search, setSearch] = useState('');
  const [kgStr, setKgStr] = useState('');
  const [pickupDate, setPickupDate] = useState('');
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const submittedRef = useRef(false);

  if (ready && !user) return <Navigate to="/login" replace />;

  if (!data || !user) {
    return (
      <>
        <TopBar title={t('newOrder')} onBack={() => nav(-1)} />
        <main className="wrap">
          <div className="narrow">
            <Skeleton rows={4} avatar />
          </div>
        </main>
        <Rail active="orders" />
      </>
    );
  }

  if (user.team !== 'sales') {
    return (
      <>
        <TopBar title={t('newOrder')} onBack={() => nav('/')} />
        <main className="wrap">
          <div className="narrow">
            <Card>
              <EmptyState
                icon="shield"
                text={t('onlySales')}
                action={<Button label={t('goHome')} variant="secondary" onClick={() => nav('/')} />}
              />
            </Card>
          </div>
        </main>
        <Rail active="home" />
      </>
    );
  }

  const today = data.today;
  const { pricePerKg, minKg, maxKg } = data.settings;
  const effectiveDate = pickupDate || addDays(today, 1);
  const farmer = picked || initialFarmer;
  const kgNum = Number(kgStr) || 0;
  const estimate = Math.round(kgNum * pricePerKg * 100) / 100;
  const kgValid = kgNum >= minKg && kgNum <= maxKg;
  const dateValid = effectiveDate >= today;
  const priceReady = pricePerKg > 0;

  const farmers = data.farmers ?? [];
  const q = search.trim().toLowerCase();
  const matches = q
    ? farmers.filter(f => [f.name, f.mobile, f.village, f.district].join(' ').toLowerCase().includes(q))
    : farmers;
  const recent = [...farmers].sort((a, b) => ((a.createdAt || '') < (b.createdAt || '') ? 1 : -1)).slice(0, 3);

  function selectFarmer(f: Farmer) {
    setPicked(f);
    setErr(null);
    setStep(2);
  }

  async function submit() {
    if (!farmer || !kgValid || !dateValid || !priceReady || !online || busy || submittedRef.current) return;
    submittedRef.current = true;
    setBusy(true);
    setErr(null);
    try {
      const r = await api<{ order: Order }>('POST', '/api/orders', {
        mobile: farmer.mobile,
        kg: kgNum,
        pickupDate: effectiveDate,
        note: note.trim()
      });
      await refresh();
      nav(`/orders/${r.order._id}`, { replace: true });
    } catch (e) {
      submittedRef.current = false;
      setErr(errText(e));
    } finally {
      setBusy(false);
    }
  }

  const back = () => {
    setErr(null);
    if (step === 3) setStep(2);
    else if (step === 2) setStep(1);
    else nav(-1);
  };

  const title = step === 1 ? t('whoIsOrdering') : step === 2 ? (farmer?.name || t('orderDetails')) : t('reviewRequest');

  return (
    <>
      <TopBar title={title} sub={t('stepOf', { n: step })} onBack={back} />

      {/* Slim 3-step progress bar */}
      <div className="mx-auto max-w-[720px] px-4 pt-3">
        <div className="grid grid-cols-3 gap-1.5" aria-hidden="true">
          {[1, 2, 3].map(s => (
            <div
              key={s}
              className={`h-1.5 rounded-full transition-colors duration-base ease-token ${
                s <= step ? 'bg-navy' : 'bg-line'
              }`}
            />
          ))}
        </div>
      </div>

      <main className="wrap">
        <div className="narrow">
          <OfflineBanner />
          {!priceReady ? (
            <div className="mb-3">
              <ErrorBanner tone="danger">{t('rateZero')}</ErrorBanner>
            </div>
          ) : null}
          {err ? (
            <div className="mb-3">
              <ErrorBanner tone="danger">{err}</ErrorBanner>
            </div>
          ) : null}

          {step === 1 ? (
            <>
              <SearchField
                value={search}
                onChange={setSearch}
                autoFocus
                placeholder={t('searchFarmersPlaceholder')}
                ariaLabel={t('search')}
              />

              {!q && recent.length > 0 ? (
                <Section title={t('recentFarmers')}>
                  <Card flush>
                    {recent.map(f => (
                      <ListRow
                        key={f._id}
                        leading={<Avatar name={f.name} tone="blue" />}
                        onClick={() => selectFarmer(f)}
                        chevron
                        title={f.name}
                        sub={`${f.village || '—'} · ${formatPhone(f.mobile)}`}
                      />
                    ))}
                  </Card>
                </Section>
              ) : null}

              <Section title={t('farmers')}>
                <Card flush>
                  {matches.length === 0 ? (
                    <EmptyState icon="users" text={q ? t('noFarmerMatch', { q: search.trim() }) : t('noFarmers')} />
                  ) : (
                    matches.map(f => (
                      <ListRow
                        key={f._id}
                        leading={<Avatar name={f.name} tone="blue" />}
                        onClick={() => selectFarmer(f)}
                        chevron
                        title={f.name}
                        sub={`${f.village || '—'} · ${formatPhone(f.mobile)}`}
                      />
                    ))
                  )}
                </Card>
              </Section>
            </>
          ) : step === 2 && farmer ? (
            <Card>
              <div className="mb-5">
                <label className="mb-2 block t-label text-ink-2" htmlFor="order-kg">
                  {t('quantityKg')}
                </label>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    aria-label="-100 kg"
                    onClick={() => setKgStr(String(Math.max(minKg, (Number(kgStr) || 0) - 100)))}
                    className="grid h-14 w-16 shrink-0 place-items-center rounded-full border border-navy bg-card text-navy transition-colors duration-fast ease-token active:bg-blue-tint"
                  >
                    <Icon name="minus" size={22} />
                  </button>
                  <Input
                    id="order-kg"
                    value={kgStr}
                    onChange={e => setKgStr(e.target.value.replace(/\D/g, ''))}
                    inputMode="numeric"
                    placeholder={`${minKg} – ${maxKg}`}
                    className="h-16 text-center t-display num"
                  />
                  <button
                    type="button"
                    aria-label="+100 kg"
                    onClick={() => setKgStr(String(Math.min(maxKg, (Number(kgStr) || 0) + 100)))}
                    className="grid h-14 w-16 shrink-0 place-items-center rounded-full border border-navy bg-card text-navy transition-colors duration-fast ease-token active:bg-blue-tint"
                  >
                    <Icon name="plus" size={22} />
                  </button>
                </div>
                {kgStr && !kgValid ? (
                  <p className="mt-2 t-caption font-medium text-danger" role="alert">
                    {t('kgNeeded', { min: minKg, max: maxKg })}
                  </p>
                ) : (
                  <p className="mt-2 t-caption text-ink-2 num">
                    {minKg.toLocaleString('en-IN')} – {maxKg.toLocaleString('en-IN')} kg
                  </p>
                )}
              </div>

              <DateField
                label={t('pickupDate')}
                value={effectiveDate}
                onChange={setPickupDate}
                min={today}
                error={!dateValid ? t('datePast') : undefined}
                chips={[
                  { label: t('tomorrow'), value: addDays(today, 1) },
                  { label: t('inThreeDays'), value: addDays(today, 3) }
                ]}
              />

              <div className="mt-5">
                <TextAreaField
                  label={t('optionalNote')}
                  value={note}
                  onChange={setNote}
                  placeholder={t('notePlaceholder')}
                  rows={3}
                  maxLength={240}
                />
                <div className="mt-1 text-right t-caption num text-ink-2">{note.length}/240</div>
              </div>

              {kgValid && priceReady ? (
                <div className="mt-5 rounded-card border border-line bg-page p-4">
                  <div className="t-label text-ink-2">{t('estimatedTotal')}</div>
                  <div className="mt-1 t-title num text-navy">
                    {rs2(estimate)}
                  </div>
                  <div className="mt-0.5 t-caption num text-ink-2">
                    {fkg(kgNum)} × {rs2(pricePerKg)} = {rs2(estimate)}
                  </div>
                  <div className="mt-1 t-caption text-ink-2">{t('estimateNote')}</div>
                </div>
              ) : null}
            </Card>
          ) : step === 3 && farmer ? (
            <>
              {/* Receipt-style summary */}
              <Card>
                <div className="text-center py-2">
                  <div className="t-display num text-navy">{fkg(kgNum)}</div>
                  <div className="mt-1 t-label text-ink-2">
                    {t('pickupDate')} · {day(effectiveDate)}
                  </div>
                </div>

                <div className="my-4 border-t border-dashed border-line-strong" aria-hidden="true" />

                <button
                  type="button"
                  onClick={() => setStep(1)}
                  className="flex w-full items-center gap-3 rounded-card border border-line bg-page p-3 text-left transition-colors duration-fast ease-token active:bg-fill"
                >
                  <Avatar name={farmer.name} tone="blue" />
                  <div className="min-w-0 flex-1">
                    <div className="truncate t-strong text-ink">{farmer.name}</div>
                    <div className="mt-0.5 truncate t-caption text-ink-2">
                      {[farmer.village, farmer.district].filter(Boolean).join(', ')} ·{' '}
                      <span className="num">{formatPhone(farmer.mobile)}</span>
                    </div>
                  </div>
                  <Icon name="edit" size={18} className="shrink-0 text-ink-2" />
                </button>

                <div className="mt-4">
                  <MoneyLine k={t('estimatedTotal')} note={`${rs2(pricePerKg)} / kg`} v={rs2(estimate)} money />
                </div>

                {note.trim() ? (
                  <div className="mt-3 border-t border-line pt-3 t-body text-ink-2">
                    <span className="font-semibold text-ink">{t('note')}:</span> {note.trim()}
                  </div>
                ) : null}
              </Card>

              <div className="mt-3">
                <ErrorBanner tone="info">{t('reviewNotice')}</ErrorBanner>
              </div>
            </>
          ) : null}
        </div>
      </main>

      <BottomActionBar solo>
        {step === 1 ? (
          <Button
            label={t('addFarmer')}
            icon="plus"
            block
            onClick={() => {
              const digits = search.replace(/\D/g, '').slice(0, 10);
              nav(`/farmers/new?from=order${digits ? `&mobile=${digits}` : ''}`);
            }}
          />
        ) : step === 2 ? (
          <Button
            label={t('reviewOrder')}
            block
            disabled={!kgValid || !dateValid || !priceReady}
            disabledReason={
              !priceReady
                ? t('rateZero')
                : !kgValid
                  ? t('kgNeeded', { min: minKg, max: maxKg })
                  : !dateValid
                    ? t('datePast')
                    : undefined
            }
            onClick={() => setStep(3)}
          />
        ) : (
          <Button
            label={t('sendForApproval')}
            block
            loading={busy}
            disabled={!online || !priceReady}
            disabledReason={!online ? t('noInternet') : !priceReady ? t('rateZero') : undefined}
            onClick={() => { void submit(); }}
          />
        )}
      </BottomActionBar>

      <Rail active="orders" />
    </>
  );
}
