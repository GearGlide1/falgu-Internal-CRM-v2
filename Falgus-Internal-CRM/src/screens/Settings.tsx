import React, { useEffect, useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { api } from '../lib/api';
import { useSession } from '../lib/session';
import { rs2, sanitizeMoney } from '../lib/format';
import type { Settings } from '../lib/types';
import { BottomActionBar, OfflineBanner, Rail, TopBar } from '../components/shell';
import { Button, Card, EmptyState, ErrorBanner, Field, Section, Skeleton } from '../components/ui';
import { Toast, useToast } from '../components/sheet';

export default function SettingsScreen() {
  const nav = useNavigate();
  const { ready, user, data, online, t, refresh, errText } = useSession();
  const { msg, show } = useToast();

  const [form, setForm] = useState<Settings | null>(null);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    if (data?.settings && !form) setForm({ ...data.settings });
  }, [data, form]);

  if (ready && !user) return <Navigate to="/login" replace />;

  if (user && user.team !== 'admin') {
    return (
      <>
        <TopBar title={t('settings')} onBack={() => nav('/')} />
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

  async function save(e?: React.FormEvent) {
    e?.preventDefault();
    if (!form || !online || busy) return;
    setBusy(true);
    setErr(null);
    try {
      await api('PUT', '/api/settings', {
        ...form,
        pricePerKg: Number(form.pricePerKg) || 0,
        minKg: Number(form.minKg) || 0,
        maxKg: Number(form.maxKg) || 0,
        gstPct: Number(form.gstPct) || 0
      });
      await refresh();
      show(t('settingsSaved'));
    } catch (ex) {
      setErr(errText(ex));
    } finally {
      setBusy(false);
    }
  }

  const priceNum = form ? Number(form.pricePerKg) || 0 : 0;

  return (
    <>
      <TopBar title={t('settings')} onBack={() => (window.history.length > 1 ? nav(-1) : nav('/'))} />
      <main className="wrap">
        <div className="narrow">
          <OfflineBanner />
          {err ? (
            <div className="mb-3">
              <ErrorBanner tone="danger">{err}</ErrorBanner>
            </div>
          ) : null}

          {!form ? (
            <Skeleton rows={6} />
          ) : (
            <form onSubmit={save}>
              <Section title={t('limitsSection')}>
                <Card>
                  <div className="mb-4 rounded-card border border-line bg-page p-4">
                    <Field
                      label={t('pricePerKg')}
                      value={String(form.pricePerKg)}
                      inputMode="decimal"
                      onChange={v => setForm({ ...form, pricePerKg: Number(sanitizeMoney(v) || 0) })}
                    />
                    <div className="mt-2 t-strong num text-navy">{t('bagCalc', { v: rs2(priceNum * 10) })}</div>
                  </div>
                  {priceNum <= 0 ? (
                    <div className="mb-4">
                      <ErrorBanner tone="warn">{t('priceZeroWarn')}</ErrorBanner>
                    </div>
                  ) : null}
                  <div className="grid grid-cols-2 gap-3">
                    <Field
                      label={t('minKg')}
                      value={String(form.minKg)}
                      inputMode="numeric"
                      onChange={v => setForm({ ...form, minKg: Number(v.replace(/\D/g, '') || 0) })}
                    />
                    <Field
                      label={t('maxKg')}
                      value={String(form.maxKg)}
                      inputMode="numeric"
                      onChange={v => setForm({ ...form, maxKg: Number(v.replace(/\D/g, '') || 0) })}
                    />
                  </div>
                  <Field
                    className="mt-4"
                    label={t('gstPct')}
                    value={String(form.gstPct)}
                    inputMode="decimal"
                    onChange={v => setForm({ ...form, gstPct: Number(sanitizeMoney(v) || 0) })}
                  />
                </Card>
              </Section>

              <Section title={t('bizSection')}>
                <Card>
                  <div className="space-y-4">
                    {/* Identity */}
                    <div>
                      <Field label={t('bizName')} value={form.bizName} onChange={v => setForm({ ...form, bizName: v })} />
                      <Field label={t('legalName')} value={form.legalName} onChange={v => setForm({ ...form, legalName: v })} />
                      <Field label={t('gstin')} value={form.gstin} onChange={v => setForm({ ...form, gstin: v })} />
                    </div>

                    {/* Contact */}
                    <div className="border-t border-line pt-4">
                      <Field label={t('address')} value={form.address} onChange={v => setForm({ ...form, address: v })} />
                      <Field label={t('bizPhone')} value={form.phone} onChange={v => setForm({ ...form, phone: v })} inputMode="tel" />
                      <Field label={t('invoiceEmail')} value={form.invoiceEmail} inputMode="email" onChange={v => setForm({ ...form, invoiceEmail: v })} />
                      <Field label={t('payNote')} value={form.payNote} onChange={v => setForm({ ...form, payNote: v })} />
                    </div>

                    {/* Numbering */}
                    <div className="border-t border-line pt-4 grid grid-cols-2 gap-3">
                      <Field label={t('orderPrefix')} value={form.orderPrefix} onChange={v => setForm({ ...form, orderPrefix: v })} />
                      <Field label={t('invoicePrefix')} value={form.invoicePrefix} onChange={v => setForm({ ...form, invoicePrefix: v })} />
                    </div>
                  </div>
                </Card>
              </Section>
              <button type="submit" className="hidden" aria-hidden="true" tabIndex={-1} />
            </form>
          )}
        </div>
      </main>

      <BottomActionBar solo>
        <Button
          label={t('save')}
          block
          loading={busy}
          disabled={!online || !form}
          disabledReason={!online ? t('noInternet') : undefined}
          onClick={() => { void save(); }}
        />
      </BottomActionBar>

      <Toast msg={msg} solo />
      <Rail active="settings" />
    </>
  );
}
