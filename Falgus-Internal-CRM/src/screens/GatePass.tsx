import React, { useCallback, useState } from 'react';
import { Navigate, useNavigate, useParams } from 'react-router-dom';
import { useSession } from '../lib/session';
import { day, formatPhone, kg as fkg, tokenGroups } from '../lib/format';
import { gateUrlFor, kgOf } from '../lib/orders';
import { BottomActionBar, OfflineBanner, Rail, TopBar } from '../components/shell';
import { Button, Card, EmptyState, ErrorBanner, Skeleton } from '../components/ui';
import { QrImage } from '../components/qr';
import { Toast, useToast } from '../components/sheet';

function BilingualRow({ hi, en, value }: { hi: string; en: string; value: string }) {
  return (
    <div className="flex items-start justify-between gap-4 border-t border-line py-3 first:border-t-0">
      <div>
        <div className="t-label font-semibold text-ink">{hi}</div>
        <div className="t-caption text-ink-2">{en}</div>
      </div>
      <div className="min-w-0 break-words text-right t-strong num text-ink">{value}</div>
    </div>
  );
}

export default function GatePass() {
  const { token } = useParams();
  const nav = useNavigate();
  const { ready, user, data, t } = useSession();
  const { msg, show } = useToast();
  const [qrUrl, setQrUrl] = useState('');

  const handleQrReady = useCallback((url: string) => setQrUrl(url), []);

  if (ready && !user) return <Navigate to="/login" replace />;

  const clean = (token || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  const order = data?.orders.find(o => (o.token || '').toUpperCase() === clean);
  const goBack = () => (window.history.length > 1 ? nav(-1) : nav(order ? `/orders/${order._id}` : '/orders'));

  if (!data || !user) {
    return (
      <>
        <TopBar title={t('gatePassTitle')} onBack={goBack} />
        <main className="wrap"><div className="narrow"><Skeleton rows={5} hero /></div></main>
        <Rail active="orders" />
      </>
    );
  }

  if (!order || !order.token) {
    return (
      <>
        <TopBar title={t('gatePassTitle')} onBack={goBack} />
        <main className="wrap">
          <div className="narrow">
            <Card>
              <EmptyState
                icon="inbox"
                text={t('passNotReady')}
                action={<Button variant="secondary" label={t('goHome')} onClick={() => nav('/')} />}
              />
            </Card>
          </div>
        </main>
        <Rail active="orders" />
      </>
    );
  }

  const gateUrl = gateUrlFor(order.token);
  const isClosed = order.status === 'cancelled' || order.status === 'rejected';
  const isPicked = order.status === 'picked';

  async function sharePass() {
    if (!order?.token) return;
    const shareText = `Falgu's Gate Pass\nToken: ${tokenGroups(order.token)}\nOrder: ${order.orderNo}\n${gateUrl}`;
    try {
      if (navigator.share) {
        await navigator.share({ title: `Gate pass ${tokenGroups(order.token)}`, text: shareText, url: gateUrl });
        return;
      }
      await navigator.clipboard?.writeText(gateUrl);
      show(t('copied'));
    } catch { /* cancelled by user */ }
  }

  function downloadQr() {
    if (!qrUrl || !order?.token) return;
    const a = document.createElement('a');
    a.href = qrUrl;
    a.download = `falgus-pass-${order.token}.png`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  }

  return (
    <>
      <TopBar title={t('gatePassTitle')} onBack={goBack} />
      <main className="wrap">
        <div className="narrow">
          <OfflineBanner />
          {isClosed ? (
            <div className="mb-3">
              <ErrorBanner tone="danger" icon="ban">
                <span className="font-semibold">{t('passRevoked')}</span>
              </ErrorBanner>
            </div>
          ) : null}
          {isPicked ? (
            <div className="mb-3">
              <ErrorBanner tone="success" icon="check-circle">
                <span className="font-semibold">{t('passUsed')}</span>
              </ErrorBanner>
            </div>
          ) : null}

          {/* Printed ticket */}
          <div className="mb-4 overflow-hidden rounded-hero border border-line bg-card shadow-hero">
            <div className="bg-navy px-6 py-5 text-center text-white">
              <img src="/icons/logo.png" alt="Falgu's" className="mx-auto h-12 w-12 rounded-full border-2 border-white/20 bg-white" />
              <div className="mt-2 t-label font-semibold text-white">फाल्गु कम्पोस्ट · गेट पास</div>
              <div className="t-caption text-white/80">Falgu's Compost · Gate Pass</div>
              <div className="mt-1 t-caption num text-white/70">{order.orderNo}</div>
            </div>

            <div className="px-6 pt-6 pb-4 text-center">
              {!isClosed ? (
                <div className="mx-auto inline-block rounded-card border border-line bg-white p-2.5">
                  <QrImage value={gateUrl} label={t('qrAlt', { v: tokenGroups(order.token) })} onReady={handleQrReady} />
                </div>
              ) : null}
              <div className="token num mt-4 text-ink">{tokenGroups(order.token)}</div>
              <div className="mt-1.5 t-caption font-medium text-ink">गेट पर यह टोकन दिखाएँ</div>
              <div className="t-caption text-ink-2">Show this token at the gate</div>
            </div>

            {/* Perforated divider */}
            <div className="relative flex items-center py-2" aria-hidden="true">
              <span className="-ml-3 h-6 w-6 rounded-full border border-line bg-page" />
              <div className="flex-1 border-t-2 border-dashed border-line-strong" />
              <span className="-mr-3 h-6 w-6 rounded-full border border-line bg-page" />
            </div>

            <div className="px-6 pt-1 pb-8">
              <BilingualRow hi="किसान" en="Farmer" value={order.farmer.name} />
              <BilingualRow hi="मात्रा" en="Quantity" value={fkg(kgOf(order))} />
              <BilingualRow hi="तारीख" en="Pickup date" value={day(order.pickupDate)} />
              <BilingualRow hi="गाड़ी" en="Vehicle" value={order.vehicle?.number || '—'} />
              <BilingualRow
                hi="ड्राइवर"
                en="Driver"
                value={
                  order.vehicle?.driverName
                    ? `${order.vehicle.driverName}${order.vehicle.driverPhone ? ` · ${formatPhone(order.vehicle.driverPhone)}` : ''}`
                    : '—'
                }
              />
            </div>
          </div>
        </div>
      </main>

      {!isClosed ? (
        <BottomActionBar solo>
          <Button
            variant="secondary"
            icon="download"
            label={t('downloadPass')}
            disabled={!qrUrl}
            onClick={downloadQr}
            className="w-full lg:w-auto"
          />
          <Button
            icon="share"
            label={t('sharePass')}
            block
            onClick={() => { void sharePass(); }}
            className="w-full lg:w-auto lg:min-w-[200px]"
          />
        </BottomActionBar>
      ) : null}

      <Toast msg={msg} solo />
      <Rail active="orders" />
    </>
  );
}
