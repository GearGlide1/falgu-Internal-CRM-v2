import React, { useMemo, useState } from 'react';
import { Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { api } from '../lib/api';
import { useSession } from '../lib/session';
import { formatPhone } from '../lib/format';
import type { Farmer } from '../lib/types';
import { BottomActionBar, OfflineBanner, Rail, TopBar } from '../components/shell';
import { Avatar, Button, Card, EmptyState, ErrorBanner, Field } from '../components/ui';
import { Icon } from '../components/icons';

export default function AddFarmer() {
  const nav = useNavigate();
  const [params] = useSearchParams();
  const { ready, user, data, online, t, refresh, errText } = useSession();

  const fromOrder = params.get('from') === 'order';
  const lastDistrict = useMemo(() => data?.farmers[0]?.district || 'Gaya', [data]);

  const [mobile, setMobile] = useState((params.get('mobile') || '').replace(/\D/g, '').slice(0, 10));
  const [name, setName] = useState('');
  const [village, setVillage] = useState('');
  const [district, setDistrict] = useState(lastDistrict);
  const [moreOpen, setMoreOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  if (ready && !user) return <Navigate to="/login" replace />;

  if (user && user.team !== 'sales') {
    return (
      <>
        <TopBar title={t('addFarmer')} onBack={() => nav('/farmers')} />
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
        <Rail active="farmers" />
      </>
    );
  }

  const digits = mobile.replace(/\D/g, '').slice(0, 10);
  const duplicate = digits.length === 10 ? (data?.farmers ?? []).find(f => f.mobile === digits) || null : null;
  const mobileValid = digits.length === 10;
  const nameValid = name.trim().length > 0;
  const canSave = mobileValid && nameValid && !duplicate && online && !busy;

  async function save(e?: React.FormEvent) {
    e?.preventDefault();
    if (!canSave) return;
    setBusy(true);
    setErr(null);
    try {
      const r = await api<{ farmer: Farmer; existed?: boolean }>('POST', '/api/farmers', {
        mobile: digits,
        name: name.trim(),
        village: village.trim(),
        district: district.trim()
      });
      await refresh();
      if (fromOrder) nav(`/orders/new?farmer=${r.farmer.mobile}`, { replace: true });
      else nav(`/farmers/${r.farmer._id}`, { replace: true });
    } catch (ex) {
      setErr(errText(ex));
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <TopBar title={t('addFarmer')} onBack={() => nav(-1)} />
      <main className="wrap">
        <form className="narrow" onSubmit={save}>
          <OfflineBanner />
          {err ? (
            <div className="mb-3">
              <ErrorBanner tone="danger">{err}</ErrorBanner>
            </div>
          ) : null}

          <Card>
            <Field
              label={t('mobile')}
              value={mobile}
              onChange={v => setMobile(v.replace(/\D/g, '').slice(0, 10))}
              inputMode="tel"
              autoFocus
              placeholder="98765 43210"
              error={mobile.length > 0 && !mobileValid ? t('mobileInvalid') : undefined}
            />

            {duplicate ? (
              <div className="mt-3 rounded-card border border-warn-text/25 bg-warn-tint p-4">
                <div className="t-label font-semibold text-warn-text">{t('farmerExists')}</div>
                <div className="mt-2 flex items-center gap-3">
                  <Avatar name={duplicate.name} tone="amber" />
                  <div className="min-w-0">
                    <div className="truncate t-strong text-ink">{duplicate.name}</div>
                    <div className="t-caption text-ink-2">
                      {duplicate.village || '—'} · <span className="num">{formatPhone(duplicate.mobile)}</span>
                    </div>
                  </div>
                </div>
                <div className="mt-3">
                  <Button
                    variant="secondary"
                    small
                    label={fromOrder ? t('useThisFarmer') : t('openExistingFarmer')}
                    onClick={() =>
                      fromOrder
                        ? nav(`/orders/new?farmer=${duplicate.mobile}`, { replace: true })
                        : nav(`/farmers/${duplicate._id}`, { replace: true })
                    }
                  />
                </div>
              </div>
            ) : null}

            <Field
              className="mt-4"
              label={t('farmerName')}
              value={name}
              onChange={setName}
              maxLength={80}
              error={name.length > 0 && !nameValid ? t('nameRequired') : undefined}
            />

            <button
              type="button"
              onClick={() => setMoreOpen(o => !o)}
              aria-expanded={moreOpen}
              className="mt-4 flex min-h-[48px] w-full items-center justify-between border-t border-line pt-3 t-label font-semibold text-blue-text"
            >
              <span>{moreOpen ? t('lessDetails') : t('moreDetails')}</span>
              <span className={`transition-transform duration-fast ease-token ${moreOpen ? 'rotate-180' : ''}`}>
                <Icon name="chevron-down" size={20} />
              </span>
            </button>

            {moreOpen ? (
              <div className="mt-3">
                <Field label={t('village')} value={village} onChange={setVillage} maxLength={80} />
                <Field label={t('district')} value={district} onChange={setDistrict} maxLength={80} />
              </div>
            ) : null}
          </Card>

          <button type="submit" className="hidden" aria-hidden="true" tabIndex={-1} />
        </form>
      </main>

      <BottomActionBar solo>
        <Button
          label={t('saveFarmer')}
          block
          loading={busy}
          disabled={!canSave}
          disabledReason={
            !online
              ? t('noInternet')
              : duplicate
                ? t('farmerExists')
                : !mobileValid
                  ? t('mobileInvalid')
                  : !nameValid
                    ? t('nameRequired')
                    : undefined
          }
          onClick={() => { void save(); }}
        />
      </BottomActionBar>

      <Rail active="farmers" />
    </>
  );
}
