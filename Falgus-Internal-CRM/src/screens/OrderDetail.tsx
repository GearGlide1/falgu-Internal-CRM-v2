import React, { useEffect, useMemo, useState } from 'react';
import { Navigate, useNavigate, useParams } from 'react-router-dom';
import { api } from '../lib/api';
import { useSession } from '../lib/session';
import { actionLabelFor } from '../lib/i18n';
import { addDays, copyText, day, dayTime, dayWithWeekday, formatActivityDetail, formatPhone, kg as fkg, num, rs2, sanitizeMoney, tokenGroups } from '../lib/format';
import { gateUrlFor, invoiceBlobUrl, isAdjusted, kgOf, net } from '../lib/orders';
import { InvoiceViewer } from '../components/invoice-viewer';
import { BottomActionBar, OfflineBanner, Rail, TopBar } from '../components/shell';
import {
  Avatar,
  BottomSheet,
  Button,
  Card,
  DateField,
  EmptyState,
  ErrorBanner,
  Field,
  FilterChips,
  Hero,
  Label,
  MoneyLine,
  Section,
  Skeleton,
  TextAreaField
} from '../components/ui';
import { PaymentIndicator, StatusIndicator } from '../components/indicators';
import { QrImage } from '../components/qr';
import { Toast, useToast } from '../components/sheet';
import { PickupSuccess } from '../components/pickup-success';
import { Icon, type IconName } from '../components/icons';

type SheetKind = 'approve' | 'reject' | 'vehicle' | 'payment' | 'cancel' | 'edit' | 'pickup' | 'more';
const MODES = ['UPI', 'Cash', 'Bank', 'Cheque'];

export default function OrderDetail() {
  const { id } = useParams();
  const nav = useNavigate();
  const { user, data, ready, error, online, lang, setLang, t, refresh, errText } = useSession();
  const { msg, show } = useToast();

  const [sheet, setSheet] = useState<SheetKind | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const [sheetErr, setSheetErr] = useState<string | null>(null);
  const [invUrl, setInvUrl] = useState<string | null>(null);
  const [reloadWarn, setReloadWarn] = useState(false);

  const [newDate, setNewDate] = useState('');
  const [approveQty, setApproveQty] = useState('');
  const [reason, setReason] = useState('');
  const [veh, setVeh] = useState({ number: '', driverName: '', driverPhone: '' });
  const [pay, setPay] = useState({ amount: '', mode: 'UPI', ref: '', proofName: '', proofUrl: '' });
  const [edit, setEdit] = useState({ kg: '', rate: '', pickupDate: '', note: '' });
  const [pickup, setPickup] = useState({ kgLoaded: '', vehicleNo: '' });
  const [pickedCelebration, setPickedCelebration] = useState<{ orderNo: string; invoiceNo?: string | null } | null>(null);

  useEffect(() => {
    setSheet(null);
    setBusy(null);
    setErr(null);
    setSheetErr(null);
    setReloadWarn(false);
    setPickedCelebration(null);
  }, [id]);

  const order = data?.orders.find(x => x._id === id);
  const payments = useMemo(() => (data?.payments ?? []).filter(p => p.orderId === id), [data, id]);
  const acts = useMemo(() => (data?.activity ?? []).filter(a => order && a.orderNo === order.orderNo), [data, order]);

  const timeline = useMemo(() => {
    const payRows = payments.map(p => ({ at: p.at, kind: 'pay' as const, p }));
    // Deduplicate activity payment logs when a matching payment record exists within 2 minutes
    const actRows = acts
      .filter(a => {
        if (a.action !== 'payment') return true;
        return !payments.some(p => Math.abs(+new Date(p.at) - +new Date(a.at)) < 120000);
      })
      .map(a => ({ at: a.at, kind: 'act' as const, a }));
    return [...payRows, ...actRows].sort((x, y) => +new Date(y.at) - +new Date(x.at));
  }, [payments, acts]);

  const latestVerifiedPay = useMemo(
    () => payments.find(p => p.status !== 'pending_review' && p.status !== 'rejected' && p.kind === 'pay'),
    [payments]
  );
  const latestEditAct = useMemo(
    () => acts.find(a => a.action === 'edit'),
    [acts]
  );


  if (ready && !user) return <Navigate to="/login" replace />;

  const goBack = () => (window.history.length > 1 ? nav(-1) : nav('/orders', { replace: true }));

  if (!data || !user) {
    return (
      <>
        <TopBar title={t('order')} onBack={goBack} />
        <main className="wrap order-view">
          <div className="narrow">
            <OfflineBanner />
            {error ? (
              <ErrorBanner tone="danger" onRetry={() => { void refresh(); }} retryLabel={t('tryAgain')}>
                {error}
              </ErrorBanner>
            ) : (
              <Skeleton rows={4} hero avatar />
            )}
          </div>
        </main>
        <Rail active="orders" />
      </>
    );
  }

  if (!order) {
    return (
      <>
        <TopBar title={t('order')} onBack={goBack} />
        <main className="wrap order-view">
          <div className="narrow">
            <Card>
              <EmptyState
                icon="inbox"
                text={t('notFound')}
                action={<Button label={t('goHome')} variant="secondary" onClick={() => nav('/')} />}
              />
            </Card>
          </div>
        </main>
        <Rail active="orders" />
      </>
    );
  }

  const o = order;
  const today = data.today;
  const canAct = user.team === 'ops';
  const isSales = user.team === 'sales';
  const isAdmin = user.team === 'admin';
  const signedDue = o.due;
  const positiveDue = Math.max(0, signedDue);
  const receivedNet = net(o);
  const payPct = o.amount > 0 ? Math.min(100, Math.max(0, (receivedNet / o.amount) * 100)) : 0;
  const adjusted = isAdjusted(o);
  const hasVehicle = !!(o.vehicle?.number && o.vehicle.number.trim());
  const isClosed = o.status === 'rejected' || o.status === 'cancelled';

  async function run(key: string, fn: () => Promise<unknown>, ok?: string, after?: () => void) {
    if (!online) {
      setSheetErr(t('noInternet'));
      return;
    }
    setBusy(key);
    setErr(null);
    setSheetErr(null);
    setReloadWarn(false);
    try {
      await fn();
      const reloaded = await refresh();
      setSheet(null);
      if (!reloaded) setReloadWarn(true);
      if (after) after();
      else if (ok) show(ok);
    } catch (e) {
      setSheetErr(errText(e));
    } finally {
      setBusy(null);
    }
  }

  const approve = () =>
    run('approve', () => api('POST', `/api/orders/${o._id}/approve`, {
      pickupDate: newDate,
      kg: approveQty ? Number(approveQty) : o.kg
    }), t('approvedToast'));
  const reject = () =>
    run('reject', () => api('POST', `/api/orders/${o._id}/reject`, { reason: reason.trim() }), t('rejectedToast'));
  const saveVehicle = () =>
    run(
      'vehicle',
      () =>
        api('POST', `/api/orders/${o._id}/vehicle`, {
          number: veh.number.trim().toUpperCase(),
          driverName: veh.driverName.trim(),
          driverPhone: veh.driverPhone.trim()
        }),
      t('saved')
    );
  const savePayment = () =>
    run(
      'payment',
      () =>
        api('POST', `/api/orders/${o._id}/payments`, {
          kind: 'pay',
          amount: Number(pay.amount),
          mode: pay.mode,
          ref: pay.ref.trim(),
          proofName: pay.proofName
        }),
      t('paymentToast')
    );
  const reviewPayment = (paymentId: string, decision: 'verified' | 'rejected') =>
    run(
      `review-${paymentId}`,
      () => api('POST', `/api/payments/${paymentId}/review`, { decision }),
      decision === 'verified' ? 'Payment verified' : 'Payment rejected'
    );
  const cancelOrder = () =>
    run('cancel', () => api('POST', `/api/orders/${o._id}/cancel`, { reason: reason.trim() }), t('cancelledToast'));
  const saveEdit = () =>
    run(
      'edit',
      () =>
        api('PATCH', `/api/orders/${o._id}`, {
          kg: Number(edit.kg),
          rate: Number(edit.rate),
          pickupDate: edit.pickupDate,
          note: edit.note.trim()
        }),
      t('saved')
    );

  const pickupLoadedKg = Number(pickup.kgLoaded) || 0;
  const pickupEstAmount = Math.round(pickupLoadedKg * o.rate * 100) / 100;
  const pickupEstDue = Math.round((pickupEstAmount - receivedNet) * 100) / 100;
  const pickupNeedsCredit = pickupEstDue > 0.001;
  const confirmPickup = () =>
    run(
      'pickup',
      async () => {
        const r = await api<{ order: typeof o }>('POST', `/api/orders/${o._id}/pickup`, {
          kgLoaded: pickupLoadedKg,
          vehicleNo: pickup.vehicleNo.trim().toUpperCase(),
          credit: false,
          creditNote: ''
        });
        setPickedCelebration({ orderNo: r.order?.orderNo || o.orderNo, invoiceNo: r.order?.invoice?.number });
      },
      undefined,
      () => {}
    );

  async function openInv() {
    if (!online) {
      setErr(t('noInternet'));
      return;
    }
    setBusy('inv');
    setErr(null);
    try {
      const url = await invoiceBlobUrl(o);
      setInvUrl(url);
    } catch (e) {
      setErr(errText(e));
    } finally {
      setBusy(null);
    }
  }

  async function emailAgain() {
    if (!online) {
      setErr(t('noInternet'));
      return;
    }
    setBusy('mail');
    setErr(null);
    try {
      await api('POST', `/api/orders/${o._id}/invoice/email`, {});
      const ok = await refresh();
      if (!ok) setReloadWarn(true);
      show(t('emailSent'));
    } catch (e) {
      setErr(errText(e));
    } finally {
      setBusy(null);
    }
  }

  async function copyToken() {
    if (!o.token) return;
    const ok = await copyText(o.token);
    if (ok) show(t('copied'));
    else setErr(t('copyFailed'));
  }

  function openSheet(k: SheetKind) {
    setErr(null);
    setSheetErr(null);
    setReason('');
    setNewDate('');
    if (k === 'approve') {
      setNewDate(o.pickupDate);
      setApproveQty(String(o.originalKg || o.kg));
    }
    if (k === 'vehicle')
      setVeh({ number: o.vehicle?.number || '', driverName: o.vehicle?.driverName || '', driverPhone: o.vehicle?.driverPhone || '' });
    if (k === 'payment') {
      const prefill = positiveDue > 0 ? (positiveDue % 1 === 0 ? String(positiveDue) : positiveDue.toFixed(2)) : '';
      setPay({ amount: prefill, mode: 'UPI', ref: '', proofName: '', proofUrl: '' });
    }
    if (k === 'edit') setEdit({ kg: String(o.kg), rate: String(o.rate), pickupDate: o.pickupDate, note: o.note || '' });
    if (k === 'pickup') setPickup({ kgLoaded: String(o.kg), vehicleNo: o.vehicle?.number || '' });
    setSheet(k);
  }

  const approveChips = (() => {
    const base = [
      { label: t('keepCurrent'), value: o.pickupDate },
      { label: t('tomorrow'), value: addDays(today, 1) },
      { label: t('inThreeDays'), value: addDays(today, 3) }
    ];
    const seen = new Set<string>();
    return base.filter(c => {
      if (seen.has(c.value)) return false;
      seen.add(c.value);
      return true;
    });
  })();

  const refPlaceholder =
    pay.mode === 'UPI' ? t('refUpi') : pay.mode === 'Bank' ? t('refBank') : pay.mode === 'Cheque' ? t('refCheque') : t('refCash');

  const vehPhoneValid = !veh.driverPhone || /^\d{10}$/.test(veh.driverPhone);
  const payNum = Number(pay.amount);
  const payAmountValid = pay.amount.trim() !== '' && payNum > 0;
  const payUtrMissing = pay.mode === 'UPI' && pay.ref.trim().length === 0;
  const payProofMissing = pay.mode === 'UPI' && !pay.proofName;
  const payValid = payAmountValid && !payUtrMissing && !payProofMissing;
  const payDisabledReason = !online
    ? t('noInternet')
    : !payAmountValid
      ? t('amountNeeded')
      : payUtrMissing
        ? 'Enter UTR number for UPI payment'
        : payProofMissing
          ? (pay.mode === 'Cash' ? 'Upload a photo of the cash memo' : 'Upload payment screenshot')
          : undefined;
  const editKgNum = Number(edit.kg);
  const editRateNum = Number(edit.rate);
  const editValid = editKgNum >= data.settings.minKg && editKgNum <= data.settings.maxKg && editRateNum > 0 && !!edit.pickupDate;
  const pickupValid = pickupLoadedKg > 0 && !!pickup.vehicleNo.trim();

  // Role × status action definitions
  let primary: { label: string; onClick: () => void; icon?: IconName; loading?: boolean; disabled?: boolean; disabledReason?: string } | null = null;
  let secondary: { label: string; onClick: () => void; icon?: IconName; destructive?: boolean; disabled?: boolean } | null = null;

  if (canAct) {
    if (o.status === 'requested') {
      primary = { label: t('reviewApproval'), icon: 'check-circle', onClick: () => openSheet('approve'), disabled: !online, disabledReason: !online ? t('noInternet') : undefined };
      secondary = { label: t('reject'), icon: 'x-circle', onClick: () => openSheet('reject'), disabled: !online };
    } else if (o.status === 'approved') {
      if (hasVehicle) {
        primary = { label: t('confirmPickup'), icon: 'check-circle', onClick: () => openSheet('pickup'), disabled: !online, disabledReason: !online ? t('noInternet') : undefined };
        secondary = { label: t('recordPayment'), icon: 'rupee', onClick: () => openSheet('payment'), disabled: !online };
      } else {
        primary = { label: t('assignVehicle'), icon: 'truck', onClick: () => openSheet('vehicle'), disabled: !online, disabledReason: !online ? t('noInternet') : undefined };
        secondary = { label: t('recordPayment'), icon: 'rupee', onClick: () => openSheet('payment'), disabled: !online };
      }
    } else if (o.status === 'picked') {
      primary = { label: t('sendWhatsApp'), icon: 'message', onClick: () => nav(`/orders/${o._id}/whatsapp`) };
      secondary = { label: t('recordPayment'), icon: 'rupee', onClick: () => openSheet('payment'), disabled: !online };
    }
  } else if (isSales) {
    if (o.status === 'approved') primary = { label: t('sendWhatsApp'), icon: 'message', onClick: () => nav(`/orders/${o._id}/whatsapp`) };
    else if (o.status === 'picked') {
      primary = { label: t('openInvoice'), icon: 'file', onClick: openInv, loading: busy === 'inv', disabled: !online, disabledReason: !online ? t('noInternet') : undefined };
      secondary = { label: t('sendWhatsApp'), icon: 'message', onClick: () => nav(`/orders/${o._id}/whatsapp`) };
    } else if (o.status === 'requested') {
      secondary = { label: t('cancelOrder'), icon: 'x-circle', onClick: () => openSheet('cancel'), destructive: true, disabled: !online };
    }
  } else if (isAdmin) {
    if (o.status === 'approved') primary = { label: t('sendWhatsApp'), icon: 'message', onClick: () => nav(`/orders/${o._id}/whatsapp`) };
    else if (o.status === 'picked') {
      primary = { label: t('openInvoice'), icon: 'file', onClick: openInv, loading: busy === 'inv', disabled: !online, disabledReason: !online ? t('noInternet') : undefined };
      secondary = { label: t('sendWhatsApp'), icon: 'message', onClick: () => nav(`/orders/${o._id}/whatsapp`) };
    }
  }

  const showOpsOverflow = canAct && (o.status === 'requested' || o.status === 'approved');
  const reasonChips = [t('reasonNoStock'), t('reasonWrongDate'), t('reasonCancelFarmer')];
  const hasActionBar = !!(primary || secondary);

  return (
    <>
      {pickedCelebration ? (
        <PickupSuccess
          orderNo={pickedCelebration.orderNo}
          invoiceNo={pickedCelebration.invoiceNo}
          onDone={() => setPickedCelebration(null)}
        />
      ) : null}

      <TopBar
        title={t('order')}
        onBack={goBack}
        actions={
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setLang(lang === 'en' ? 'hi' : 'en')}
              aria-label="Toggle language"
              className="inline-flex h-9 items-center rounded-full border border-line bg-card px-3 t-caption font-semibold text-ink-2 transition-colors duration-fast ease-token hover:bg-fill/60 active:bg-fill"
            >
              {lang === 'en' ? 'हिंदी' : 'EN'}
            </button>
            {showOpsOverflow ? (
              <button
                type="button"
                aria-label={t('moreActions')}
                onClick={() => openSheet('more')}
                className="grid h-10 w-10 place-items-center rounded-full text-ink-2 active:bg-fill"
              >
                <Icon name="more" size={22} />
              </button>
            ) : null}
          </div>
        }
      />

      <main className="wrap order-view">
        <div className="narrow">
          <OfflineBanner />
          {reloadWarn ? (
            <div className="mb-3">
              <ErrorBanner
                tone="warn"
                onRetry={() => {
                  setReloadWarn(false);
                  void refresh();
                }}
                retryLabel={t('tryAgain')}
              >
                {t('refreshFailed')}
              </ErrorBanner>
            </div>
          ) : null}
          {err ? (
            <div className="mb-3">
              <ErrorBanner tone="danger">{err}</ErrorBanner>
            </div>
          ) : null}

          {/* 01: Order summary and prominent progress tracker */}
          <Card className="mt-1 overflow-hidden p-4 sm:p-5">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="t-caption font-medium text-ink-2">{t('order')} number</div>
                <h2 className="mt-0.5 m-0 text-[24px] leading-[30px] sm:text-[26px] sm:leading-[32px] font-bold tracking-tight num text-ink">{o.orderNo}</h2>
                <div className="mt-1 t-caption text-ink-2">Placed {dayTime(o.createdAt)}</div>
              </div>
              <StatusIndicator status={o.status} />
            </div>
            <div className="mt-6">
              <div className="grid grid-cols-3 items-start">
                {[
                  { label: t('st_requested'), date: day(o.createdAt), done: true },
                  { label: t('st_approved'), date: o.approvedAt ? day(o.approvedAt) : 'Pending', done: !!o.approvedAt },
                  { label: t('st_picked'), date: o.pickedAt ? day(o.pickedAt) : 'Pending', done: !!o.pickedAt }
                ].map((step, i, arr) => {
                  const nextDone = i < arr.length - 1 && arr[i + 1].done;
                  return (
                    <div key={step.label} className="relative flex flex-col items-center text-center">
                      {i < arr.length - 1 ? (
                        <span
                          className={`absolute left-1/2 top-[20px] h-[3px] w-full ${step.done && nextDone ? 'bg-green' : 'bg-fill'}`}
                          aria-hidden="true"
                        />
                      ) : null}
                      <span
                        className={`relative z-10 grid h-11 w-11 place-items-center rounded-full border-2 text-[15px] font-bold ${
                          step.done
                            ? 'border-green bg-green text-white'
                            : 'border-line bg-fill text-ink-2'
                        }`}
                      >
                        {step.done ? <Icon name="check" size={22} /> : i + 1}
                      </span>
                      <div className={`mt-2.5 t-label font-semibold ${step.done ? 'text-ink' : 'text-ink-2'}`}>{step.label}</div>
                      <div className="mt-0.5 t-caption text-ink-2">{step.date}</div>
                    </div>
                  );
                })}
              </div>
            </div>
          </Card>

          {/* 02: Order change notification (only when modified after approval) */}
          {adjusted ? (
            <div className="mt-4 rounded-card border border-blue/20 bg-blue-tint px-4 py-3.5">
              <div className="flex items-start gap-2.5">
                <Icon name="alert" size={18} className="mt-0.5 shrink-0 text-blue-text" />
                <div className="min-w-0 flex-1">
                  <div className="t-label font-semibold text-blue-text">Order modified after approval</div>
                  {o.originalKg && o.originalKg !== o.kg ? (
                    <div className="mt-2 grid grid-cols-2 gap-3 rounded-lg bg-white/75 px-3 py-2">
                      <div>
                        <div className="t-caption text-ink-2">Previous quantity</div>
                        <div className="t-strong num text-ink">{fkg(o.originalKg)}</div>
                      </div>
                      <div>
                        <div className="t-caption text-ink-2">Updated quantity</div>
                        <div className="t-strong num text-blue-text">{fkg(o.kg)}</div>
                      </div>
                    </div>
                  ) : latestEditAct?.detail ? (
                    <div className="mt-1 t-body text-ink">{formatActivityDetail(latestEditAct.detail)}</div>
                  ) : null}
                  {latestEditAct || o.editedAt ? (
                    <div className="mt-2 t-caption text-ink-2">
                      {[latestEditAct?.by?.name ? `Updated by ${latestEditAct.by.name}` : 'Updated', dayTime(latestEditAct?.at || o.editedAt)].filter(Boolean).join(' · ')}
                    </div>
                  ) : null}
                </div>
              </div>
            </div>
          ) : null}
          {o.status === 'picked' && o.creditNote ? (
            <div className="mt-4">
              <ErrorBanner tone="warn">
                {t('creditReleased', { v: rs2(o.dueAtPickup ?? positiveDue) })} · {o.creditNote}
              </ErrorBanner>
            </div>
          ) : null}
          {o.status === 'rejected' && o.rejectReason ? (
            <div className="mt-4">
              <ErrorBanner tone="danger">
                {t('st_rejected')} · {o.rejectReason}
              </ErrorBanner>
            </div>
          ) : null}
          {o.status === 'cancelled' && o.cancelReason ? (
            <div className="mt-4">
              <ErrorBanner tone="danger">
                {t('st_cancelled')} · {o.cancelReason}
              </ErrorBanner>
            </div>
          ) : null}

          {/* Pickup token (elevated for fast gate access) */}
          {o.token && !isClosed ? (
            <Card className="relative mt-4 overflow-hidden border-0 bg-[#1E79C1] p-4 sm:p-5 text-white shadow-hero">
              <div className="absolute -right-16 -top-12 h-40 w-40 rounded-full bg-white/10" aria-hidden="true" />
              <div className="relative flex items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="t-section text-white">Pickup token</span>
                    <span className="rounded-full bg-white/20 px-2.5 py-0.5 text-[12px] font-semibold leading-4 text-white">
                      {o.status === 'picked' ? 'Used' : 'Valid'}
                    </span>
                  </div>
                  <div className="mt-0.5 t-caption num text-white/80">{o.orderNo}</div>
                </div>
                {o.status === 'approved' ? (
                  <button
                    type="button"
                    onClick={() => nav(`/pass/${o.token}`)}
                    className="inline-flex h-9 items-center gap-1 rounded-full bg-white/20 px-3.5 t-caption font-semibold text-white transition-colors duration-fast ease-token hover:bg-white/30 active:bg-white/35"
                  >
                    Open
                    <Icon name="chevron-right" size={16} />
                  </button>
                ) : null}
              </div>
              <div className="relative mt-4 text-center text-[36px] leading-[44px] font-bold tracking-[0.09em] num text-white">
                {tokenGroups(o.token)}
              </div>
              <div className="relative mt-1.5 text-center t-label text-white/90">
                {o.status === 'picked' ? 'Picked up; this token has been used.' : 'Show this token at the gate.'}
              </div>
              <div className="relative mt-4 flex flex-wrap justify-center gap-2">
                <Button variant="secondary" small icon="copy" label={t('copy')} onClick={copyToken} className="border-white bg-white text-[#155B94]" />
                <Button variant="tonal" small icon="message" label="WhatsApp" onClick={() => nav(`/orders/${o._id}/whatsapp`)} />
                <Button variant="tonal" small icon="scan" label="QR code" onClick={() => nav(`/pass/${o.token}`)} />
              </div>
              {o.status === 'approved' ? (
                <div className="sr-only"><QrImage value={gateUrlFor(o.token)} label={t('qrAlt', { v: tokenGroups(o.token) })} /></div>
              ) : null}
            </Card>
          ) : o.token && isClosed ? (
            <div className="mt-4">
              <ErrorBanner tone="danger" icon="ban">
                <div className="font-semibold num">{tokenGroups(o.token)}</div>
                <div>{t('passRevoked')}</div>
              </ErrorBanner>
            </div>
          ) : null}

          {/* 03: Payment and bill */}
          <Card className="mt-4 p-4 sm:p-5">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <Icon name="rupee" size={19} className="text-navy" />
                <h2 className="m-0 t-section text-ink">Payment and bill</h2>
              </div>
              <span className={`rounded-full px-3 py-1 t-caption font-semibold ${positiveDue > 0.001 ? 'bg-warn-tint text-warn-text' : 'bg-green-tint text-green-text'}`}>
                {positiveDue > 0.001 ? 'Payment due' : 'Paid'}
              </span>
            </div>
            <div className="money-lines mt-2">
              <div>
                <div>
                  <span className="t-label text-ink-2">Order amount</span>
                  <p className="m-0 t-caption text-ink-2">{fkg(kgOf(o))} × {rs2(o.rate)} per kg</p>
                </div>
                <b className="num text-ink">{rs2(o.amount)}</b>
              </div>
              <div>
                <div>
                  <span className="t-label text-ink-2">Received</span>
                  {latestVerifiedPay ? (
                    <p className="m-0 t-caption text-ink-2 num">
                      {[latestVerifiedPay.mode, latestVerifiedPay.ref, day(latestVerifiedPay.at)].filter(Boolean).join(' · ')}
                    </p>
                  ) : null}
                </div>
                <b className={`num ${receivedNet > 0 ? 'text-green-text' : 'text-ink-2'}`}>
                  {receivedNet > 0 ? rs2(receivedNet) : '—'}
                </b>
              </div>
              <div>
                <div>
                  <span className="t-label font-semibold text-ink">Balance due</span>
                </div>
                <b className={`num ${positiveDue > 0.001 ? 'text-warn-text' : 'text-green-text'}`}>
                  {positiveDue > 0.001 ? rs2(positiveDue) : '₹0'}
                </b>
              </div>
            </div>
            {positiveDue > 0.001 ? (
              <div className="mt-4 rounded-card bg-blue-tint px-4 py-3 t-caption leading-5 text-blue-text">
                {canAct ? (
                  <>Verify payment proof or record balance collected at the yard using <strong>Record payment</strong>.</>
                ) : (
                  <>Pay using UPI or bank transfer. Add the UTR/transaction reference and upload payment proof. The Operations team will verify the payment.</>
                )}
              </div>
            ) : null}
            {o.invoice ? (
              <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
                <span className="t-caption num text-ink-2">{o.invoice.number}</span>
                <Button variant="secondary" small icon="file" label="Open bill" onClick={openInv} loading={busy === 'inv'} disabled={!online} />
              </div>
            ) : null}
            {payments.some(p => p.status === 'pending_review') ? (
              <div className="mt-3 rounded-card border border-warn-tint bg-warn-tint/40 px-4 py-3">
                <div className="t-label font-semibold text-warn-text">Payment awaiting Operations review</div>
                {payments.filter(p => p.status === 'pending_review').map(p => (
                  <div key={p._id} className="mt-2 border-t border-warn-tint pt-2">
                    <div className="t-caption text-ink-2">{p.mode} · {p.ref || 'No reference'} · {rs2(p.amount)}</div>
                    {p.proofName ? <div className="mt-1 t-caption text-ink-2">Proof: {p.proofName}</div> : null}
                    {p.proofUrl ? (
                      <a className="mt-2 inline-flex min-h-12 items-center rounded-full border border-line px-4 t-label font-semibold text-blue-text" href={p.proofUrl} target="_blank" rel="noreferrer">
                        View screenshot
                      </a>
                    ) : null}
                    {canAct ? (
                      <div className="mt-3 flex gap-2">
                        <Button variant="tonal" small label="Approve" onClick={() => reviewPayment(p._id, 'verified')} />
                        <Button variant="destructive" small label="Reject" onClick={() => reviewPayment(p._id, 'rejected')} />
                      </div>
                    ) : null}
                  </div>
                ))}
              </div>
            ) : null}
          </Card>

          {/* 04: Pickup details (heading & icon integrated inside card) */}
          <Card className="mt-4 p-4 sm:p-5">
            <div className="flex items-center gap-2 pb-3.5 border-b border-line">
              <Icon name="clock" size={19} className="text-navy" />
              <h2 className="m-0 t-section text-ink">Pickup details</h2>
            </div>
            <div className="mt-1">
              <MoneyLine k="Pickup date" v={dayWithWeekday(o.pickupDate)} />
              <MoneyLine k="Quantity" v={fkg(kgOf(o))} />
              <div className="flex items-start justify-between gap-3 border-t border-line py-3">
                <span className="t-label text-ink-2">Where</span>
                <div className="text-right">
                  <div className="t-strong text-ink">Falgu’s compost yard</div>
                  <div className="mt-0.5 t-caption text-ink-2">Compost yard, Patna, Bihar</div>
                </div>
              </div>
              <MoneyLine k="Pickup hours" v="Mon–Sat, 9 AM – 5 PM" />
            </div>
            <div className="mt-3 pt-3 border-t border-line flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-fill px-3 py-1.5 t-caption font-medium text-ink-2">
                <Icon name="truck" size={14} />
                Bring your own vehicle
              </span>
              <Button asChild variant="secondary" small>
                <a href="https://maps.google.com/?q=Patna%2C+Bihar" target="_blank" rel="noreferrer">
                  <Icon name="map-pin" size={16} /> Open map
                </a>
              </Button>
            </div>
          </Card>

          {/* 05: Order details (heading & icon integrated inside card) */}
          <Card className="mt-4 p-4 sm:p-5">
            <div className="flex items-center justify-between gap-2 pb-3.5 border-b border-line">
              <div className="flex items-center gap-2">
                <Icon name="file" size={19} className="text-navy" />
                <h2 className="m-0 t-section text-ink">Order details</h2>
              </div>
              {canAct ? (
                <button
                  type="button"
                  onClick={() => openSheet('edit')}
                  className="text-[14px] font-semibold text-blue-text hover:underline underline-offset-2"
                >
                  Edit quantity
                </button>
              ) : null}
            </div>
            <div className="mt-1">
              <div className="flex items-start justify-between gap-3 py-3">
                <span className="t-label text-ink-2">Quantity</span>
                <div className="text-right">
                  <div className="t-strong num text-ink">{fkg(kgOf(o))} ({num(kgOf(o) / 10)} bags)</div>
                  {o.originalKg && o.originalKg !== o.kg ? (
                    <div className="mt-0.5 t-caption text-ink-2">Requested: {fkg(o.originalKg)} ({num(o.originalKg / 10)} bags)</div>
                  ) : (
                    <div className="mt-0.5 t-caption text-ink-2">10 kg per bag</div>
                  )}
                </div>
              </div>
              <MoneyLine k="Pickup date" v={dayWithWeekday(o.pickupDate)} />
              <MoneyLine k="Remarks" v={o.note || '—'} />
            </div>
            {o.status === 'approved' && adjusted ? (
              <div className="mt-3 rounded-card bg-blue-tint px-4 py-3 t-label text-blue-text">
                इस हफ़्ते स्टॉक कम है, इसलिए {num(o.kg / 10)} बैग ({fkg(o.kg)}) रखे हैं।
              </div>
            ) : null}
          </Card>

          {/* 06: Vehicle details (heading & icon integrated inside card) */}
          <Card className="mt-4 p-4 sm:p-5">
            <div className="flex items-center justify-between gap-2 pb-3.5 border-b border-line">
              <div className="flex items-center gap-2">
                <Icon name="truck" size={19} className="text-navy" />
                <h2 className="m-0 t-section text-ink">{t('vehicle')}</h2>
              </div>
              {canAct && o.status === 'approved' && hasVehicle ? (
                <button
                  type="button"
                  onClick={() => openSheet('vehicle')}
                  className="text-[14px] font-semibold text-blue-text hover:underline underline-offset-2"
                >
                  {t('editVehicle')}
                </button>
              ) : null}
            </div>
            {hasVehicle || o.vehicle?.driverName || o.vehicle?.driverPhone ? (
              <div className="mt-3 flex flex-col gap-3">
                {o.vehicle?.driverName || o.vehicle?.driverPhone ? (
                  <div className="flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <div className="text-[17px] leading-[24px] font-bold text-ink break-words">
                        {o.vehicle.driverName || t('driver')}
                      </div>
                      <div className="mt-0.5 t-caption text-ink-2 num">
                        {t('driver')}
                        {o.vehicle.driverPhone ? ` · +91 ${formatPhone(o.vehicle.driverPhone)}` : ''}
                      </div>
                    </div>
                    {o.vehicle.driverPhone ? (
                      <Button asChild variant="tonal" small>
                        <a
                          href={`tel:+91${o.vehicle.driverPhone}`}
                          aria-label={t('callPerson', { name: o.vehicle.driverName || t('driver') })}
                        >
                          <Icon name="phone" size={17} />
                          {t('call')}
                        </a>
                      </Button>
                    ) : null}
                  </div>
                ) : null}
                {hasVehicle ? (
                  <div className={`flex items-baseline justify-between gap-3 ${o.vehicle?.driverName || o.vehicle?.driverPhone ? 'border-t border-line pt-3' : ''}`}>
                    <div>
                      <div className="t-label text-ink-2">{t('vehicleNo')}</div>
                      {o.vehicle?.type ? <div className="t-caption text-ink-2">{o.vehicle.type}</div> : null}
                    </div>
                    <span className="min-w-0 break-words t-strong num text-ink">{o.vehicle?.number}</span>
                  </div>
                ) : null}
              </div>
            ) : (
              <p className="mt-3 mb-0 t-body text-ink-2">{t('notAssigned')}</p>
            )}
          </Card>

          {/* Invoice card */}
          {o.status === 'picked' && o.invoice ? (
            <Section title={`${t('invoice')} ${o.invoice.number}${o.invoice.revisedAt ? ` · ${t('invoiceRevised')}` : ''}`}>
              <Card className="past-bills">
                <article>
                  <div className="t-caption text-ink-2">
                    {o.invoice.emailedAt ? t('emailedTo', { to: o.invoice.emailedTo || '' }) : t('notEmailed')}
                  </div>
                </article>
                <div className="mt-3 flex flex-wrap gap-2 [&>*]:flex-1">
                  <Button
                    variant="secondary"
                    small
                    label={t('openInvoice')}
                    onClick={openInv}
                    loading={busy === 'inv'}
                    disabled={!online}
                  />
                  {canAct ? (
                    <Button
                      variant="tonal"
                      small
                      label={t('emailAgain')}
                      onClick={emailAgain}
                      loading={busy === 'mail'}
                      disabled={!data.mailReady || !online}
                      disabledReason={!online ? t('noInternet') : !data.mailReady ? t('mailNotSetup') : undefined}
                    />
                  ) : null}
                </div>
              </Card>
            </Section>
          ) : null}

          {/* 07: Order history (vertical timeline) */}
          <Card className="mt-4 p-4 sm:p-5">
            <div className="flex items-center gap-2 pb-3.5 border-b border-line">
              <Icon name="history" size={19} className="text-navy" />
              <h2 className="m-0 t-section text-ink">Order history</h2>
            </div>
            <div className="mt-4">
              {timeline.length === 0 ? (
                <p className="m-0 t-body text-ink-2">{t('noHistory')}</p>
              ) : (
                <ol className="tl-list order-history">
                  {timeline.map((row, i) => {
                    const dotClass =
                      row.kind === 'pay'
                        ? 'tl-dot-blue'
                        : row.a.action === 'approve' || row.a.action === 'picked'
                          ? 'tl-dot-green'
                          : row.a.action === 'edit'
                            ? 'tl-dot-warn'
                            : row.a.action === 'reject' || row.a.action === 'cancel'
                              ? 'tl-dot-danger'
                              : '';
                    return (
                      <li className="tl-item" key={row.kind === 'pay' ? row.p._id : row.a._id + i}>
                        <span className={`tl-dot ${dotClass}`} aria-hidden="true" />
                        <div className="tl-body">
                          {row.kind === 'pay' ? (
                            <>
                              <div className="tl-title">
                                {actionLabelFor(t, 'payment')} · <span className="num">{rs2(row.p.amount)}</span>
                              </div>
                              <div className="tl-detail">
                                {[row.p.mode, row.p.ref].filter(Boolean).join(' · ')}
                              </div>
                              <div className="tl-sub">
                                {[row.p.by.name, dayTime(row.p.at)].filter(Boolean).join(' · ')}
                              </div>
                            </>
                          ) : (
                            <>
                              <div className="tl-title">{actionLabelFor(t, row.a.action)}</div>
                              {row.a.detail ? (
                                <div className="tl-detail">{formatActivityDetail(row.a.detail)}</div>
                              ) : null}
                              <div className="tl-sub">
                                {[row.a.by.name, dayTime(row.a.at)].filter(Boolean).join(' · ')}
                              </div>
                            </>
                          )}
                        </div>
                      </li>
                    );
                  })}
                </ol>
              )}
            </div>
          </Card>
        </div>
      </main>

      {hasActionBar ? (
        <BottomActionBar solo>
          <div className="grid w-full grid-cols-2 gap-2.5 lg:flex lg:w-auto lg:gap-3">
            {secondary ? (
              <Button
                variant={secondary.destructive || !primary ? 'destructive' : 'secondary'}
                label={secondary.label}
                icon={secondary.icon}
                onClick={secondary.onClick}
                disabled={secondary.disabled}
                block={!primary}
                className={`w-full lg:w-auto ${!primary ? 'col-span-2' : ''}`}
              />
            ) : null}
            {primary ? (
              <Button
                label={primary.label}
                icon={primary.icon}
                onClick={primary.onClick}
                loading={primary.loading}
                disabled={primary.disabled}
                disabledReason={primary.disabledReason}
                block
                className={`w-full lg:w-auto lg:min-w-[200px] ${!secondary ? 'col-span-2' : ''}`}
              />
            ) : null}
          </div>
        </BottomActionBar>
      ) : null}

      <Toast msg={msg} solo />
      <Rail active="orders" />

      {invUrl ? (
        <InvoiceViewer
          url={invUrl}
          fileName={`${o.invoice?.number || 'invoice'}.pdf`}
          onClose={() => { URL.revokeObjectURL(invUrl); setInvUrl(null); }}
        />
      ) : null}

      {/* Overflow menu for Ops */}
      <BottomSheet
        open={sheet === 'more'}
        title={t('moreActions')}
        onClose={() => setSheet(null)}
        actions={<Button variant="text" label={t('goBack')} onClick={() => setSheet(null)} block />}
      >
        <div className="flex flex-col gap-2">
          <Button variant="secondary" icon="edit" label={t('editOrder')} block onClick={() => openSheet('edit')} disabled={!online} />
          {o.status === 'approved' ? (
            <Button variant="secondary" icon="truck" label={t('editVehicle')} block onClick={() => openSheet('vehicle')} disabled={!online} />
          ) : null}
          {o.status === 'approved' ? (
            <Button
              variant="secondary"
              icon="message"
              label={t('sendWhatsApp')}
              block
              onClick={() => {
                setSheet(null);
                nav(`/orders/${o._id}/whatsapp`);
              }}
            />
          ) : null}
          <Button variant="destructive" icon="x-circle" label={t('cancelOrder')} block onClick={() => openSheet('cancel')} disabled={!online} />
        </div>
      </BottomSheet>

      <BottomSheet
        open={sheet === 'approve'}
        title={t('approveTitle')}
        onClose={() => setSheet(null)}
        actions={
          <>
            <Button
              label={t('approve')}
              block
              loading={busy === 'approve'}
              disabled={!online || !newDate || !approveQty || Number(approveQty) < data.settings.minKg || Number(approveQty) > data.settings.maxKg}
              disabledReason={!online ? t('noInternet') : !approveQty ? 'Enter the available quantity' : undefined}
              onClick={approve}
            />
            <Button variant="text" label={t('goBack')} block onClick={() => setSheet(null)} />
          </>
        }
      >
        {sheetErr ? <div className="mb-3"><ErrorBanner tone="danger">{sheetErr}</ErrorBanner></div> : null}
        <div className="t-strong text-ink">{o.farmer.name}</div>
        <div className="mt-0.5 t-caption text-ink-2 num">{fkg(kgOf(o))} · {day(o.pickupDate)}</div>
        <div className="mt-4">
          <Field
            label="Approved quantity"
            value={approveQty}
            onChange={v => setApproveQty(v.replace(/\D/g, ''))}
            inputMode="numeric"
            help={`Requested quantity: ${fkg(o.originalKg || o.kg)} · Available quantity can be different`}
          />
        </div>
        <div className="mt-4">
          <DateField
            label={t('pickupDate')}
            value={newDate}
            onChange={setNewDate}
            min={today}
            chips={approveChips}
            help={newDate && newDate !== o.pickupDate ? t('dateChangesTo', { d: day(newDate) }) : t('approveNote')}
          />
        </div>
        <p className="mt-3 t-caption text-ink-2">{t('tokenCreated')}</p>
      </BottomSheet>

      <BottomSheet
        open={sheet === 'reject'}
        title={t('rejectTitle')}
        onClose={() => setSheet(null)}
        actions={
          <>
            <Button
              label={t('reject')}
              variant="destructive-fill"
              block
              loading={busy === 'reject'}
              disabled={!online || !reason.trim()}
              disabledReason={!online ? t('noInternet') : !reason.trim() ? t('reasonNeeded') : undefined}
              onClick={reject}
            />
            <Button variant="text" label={t('keepOrder')} block onClick={() => setSheet(null)} />
          </>
        }
      >
        <form onSubmit={e => { e.preventDefault(); if (online && reason.trim()) void reject(); }}>
          {sheetErr ? <div className="mb-3"><ErrorBanner tone="danger">{sheetErr}</ErrorBanner></div> : null}
          <div className="t-strong text-ink">{o.farmer.name}</div>
          <div className="mt-0.5 t-caption text-ink-2 num">{fkg(kgOf(o))} · {day(o.pickupDate)}</div>
          <div className="mt-4">
            <FilterChips options={reasonChips.map(r => ({ v: r, label: r }))} value={reason} onChange={setReason} ariaLabel={t('rejectReason')} />
          </div>
          <div className="mt-3">
            <Field label={t('rejectReason')} value={reason} onChange={setReason} maxLength={120} autoFocus />
          </div>
        </form>
      </BottomSheet>

      <BottomSheet
        open={sheet === 'vehicle'}
        title={t('vehicleTitle')}
        onClose={() => setSheet(null)}
        actions={
          <>
            <Button
              label={t('save')}
              block
              loading={busy === 'vehicle'}
              disabled={!online || !veh.number.trim() || !vehPhoneValid}
              disabledReason={!online ? t('noInternet') : !veh.number.trim() ? t('vehicleNeeded') : !vehPhoneValid ? t('driverPhoneInvalid') : undefined}
              onClick={saveVehicle}
            />
            <Button variant="text" label={t('goBack')} block onClick={() => setSheet(null)} />
          </>
        }
      >
        <form onSubmit={e => { e.preventDefault(); if (online && veh.number.trim() && vehPhoneValid) void saveVehicle(); }}>
          {sheetErr ? <div className="mb-3"><ErrorBanner tone="danger">{sheetErr}</ErrorBanner></div> : null}
          <Field label={t('vehicleNo')} value={veh.number} onChange={v => setVeh({ ...veh, number: v.toUpperCase() })} placeholder={t('vehiclePlaceholder')} maxLength={20} autoFocus />
          <Field label={t('driverName')} value={veh.driverName} onChange={v => setVeh({ ...veh, driverName: v })} maxLength={60} />
          <Field
            label={t('driverPhone')}
            value={veh.driverPhone}
            onChange={v => setVeh({ ...veh, driverPhone: v.replace(/\D/g, '').slice(0, 10) })}
            error={!vehPhoneValid ? t('driverPhoneInvalid') : undefined}
            inputMode="tel"
          />
        </form>
      </BottomSheet>

      <BottomSheet
        open={sheet === 'payment'}
        title={t('paymentTitle')}
        onClose={() => setSheet(null)}
        actions={
          <>
            <Button
              label={t('save')}
              block
              loading={busy === 'payment'}
              disabled={!online || !payValid}
              disabledReason={payDisabledReason}
              onClick={savePayment}
            />
            <Button variant="text" label={t('goBack')} block onClick={() => setSheet(null)} />
          </>
        }
      >
        <form onSubmit={e => { e.preventDefault(); if (online && payValid) void savePayment(); }}>
          {sheetErr ? <div className="mb-3"><ErrorBanner tone="danger">{sheetErr}</ErrorBanner></div> : null}
          <MoneyLine k={t('balanceDue')} v={rs2(signedDue)} tone="due" money />
          <div className="mt-4">
            <Field
              label={t('amount')}
              value={pay.amount}
              onChange={v => setPay({ ...pay, amount: sanitizeMoney(v) })}
              inputMode="decimal"
              prefix={<span className="t-strong text-ink-2">₹</span>}
              autoFocus
            />
            {payValid && payNum > positiveDue + 0.001 ? (
              <div className="mt-2"><ErrorBanner tone="warn">{t('overpayWarn')}</ErrorBanner></div>
            ) : null}
            <div className="mt-4">
              <Label className="mb-2">{t('mode')}</Label>
              <FilterChips options={MODES.map(m => ({ v: m, label: m }))} value={pay.mode} onChange={m => setPay({ ...pay, mode: m })} ariaLabel={t('mode')} />
            </div>
            <Field className="mt-4" label={t('ref')} value={pay.ref} onChange={v => setPay({ ...pay, ref: v })} placeholder={refPlaceholder} maxLength={60} />
            {pay.mode === 'UPI' ? (
              <div className="mt-2 t-caption text-warn-text">UTR number is mandatory for UPI payments.</div>
            ) : null}
            <div className="mt-4">
              <Label className="mb-2">{pay.mode === 'Cash' ? 'Upload cash memo' : 'Upload payment screenshot'}</Label>
              <label className="flex min-h-[52px] cursor-pointer items-center justify-between gap-3 rounded-field border border-dashed border-line-strong bg-card px-4 py-3">
                <span className="min-w-0 truncate t-label text-ink-2">{pay.proofName || 'Choose image'}</span>
                <span className="shrink-0 rounded-full bg-blue-tint px-3 py-2 t-label font-semibold text-blue-text">Upload</span>
                <input
                  type="file"
                  accept="image/*"
                  className="sr-only"
                  onChange={e => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    const reader = new FileReader();
                    reader.onload = () => setPay({ ...pay, proofName: file.name, proofUrl: String(reader.result || '') });
                    reader.readAsDataURL(file);
                  }}
                />
              </label>
              {pay.mode === 'Cash' ? (
                <div className="mt-2 t-caption text-warn-text">A clear photo of the cash memo is required.</div>
              ) : (
                <div className="mt-2 t-caption text-ink-3">A screenshot is required for UPI payment records.</div>
              )}
            </div>
          </div>
        </form>
      </BottomSheet>

      <BottomSheet
        open={sheet === 'cancel'}
        title={t('cancelTitle')}
        onClose={() => setSheet(null)}
        actions={
          <>
            <Button
              label={t('cancelOrder')}
              variant="destructive-fill"
              block
              loading={busy === 'cancel'}
              disabled={!online || !reason.trim()}
              disabledReason={!online ? t('noInternet') : !reason.trim() ? t('reasonNeeded') : undefined}
              onClick={cancelOrder}
            />
            <Button label={t('keepOrder')} variant="text" block onClick={() => setSheet(null)} />
          </>
        }
      >
        <form onSubmit={e => { e.preventDefault(); if (online && reason.trim()) void cancelOrder(); }}>
          {sheetErr ? <div className="mb-3"><ErrorBanner tone="danger">{sheetErr}</ErrorBanner></div> : null}
          <div className="t-strong text-ink">{o.farmer.name}</div>
          <div className="mt-0.5 t-caption text-ink-2 num">{fkg(kgOf(o))} · {day(o.pickupDate)}</div>
          <div className="mt-4">
            <FilterChips options={reasonChips.map(r => ({ v: r, label: r }))} value={reason} onChange={setReason} ariaLabel={t('rejectReason')} />
          </div>
          <div className="mt-3">
            <Field label={t('rejectReason')} value={reason} onChange={setReason} maxLength={120} autoFocus />
          </div>
        </form>
      </BottomSheet>

      <BottomSheet
        open={sheet === 'edit'}
        title={t('editOrderTitle')}
        onClose={() => setSheet(null)}
        actions={
          <>
            <Button
              label={t('save')}
              block
              loading={busy === 'edit'}
              disabled={!online || !editValid}
              disabledReason={!online ? t('noInternet') : !editValid ? t('kgNeeded', { min: data.settings.minKg, max: data.settings.maxKg }) : undefined}
              onClick={saveEdit}
            />
            <Button variant="text" label={t('goBack')} block onClick={() => setSheet(null)} />
          </>
        }
      >
        <form onSubmit={e => { e.preventDefault(); if (online && editValid) void saveEdit(); }}>
          {sheetErr ? <div className="mb-3"><ErrorBanner tone="danger">{sheetErr}</ErrorBanner></div> : null}
          {o.status === 'approved' ? <div className="mb-3"><ErrorBanner tone="info">{t('editAfterWarn')}</ErrorBanner></div> : null}
          <Field label={t('quantityKg')} value={edit.kg} onChange={v => setEdit({ ...edit, kg: v.replace(/\D/g, '') })} inputMode="numeric" />
          <Field label={t('rate')} value={edit.rate} onChange={v => setEdit({ ...edit, rate: sanitizeMoney(v) })} inputMode="decimal" />
          <div className="mt-4">
            <DateField label={t('pickupDate')} value={edit.pickupDate} onChange={v => setEdit({ ...edit, pickupDate: v })} chips={approveChips} />
          </div>
          <TextAreaField className="mt-4" label={t('optionalNote')} value={edit.note} onChange={v => setEdit({ ...edit, note: v })} rows={2} maxLength={240} />
        </form>
      </BottomSheet>

      <BottomSheet
        open={sheet === 'pickup'}
        title={t('pickupTitle')}
        onClose={() => setSheet(null)}
        actions={
          <>
            <Button
              label={t('confirmPickup')}
              block
              loading={busy === 'pickup'}
              disabled={!online || !pickupValid}
              disabledReason={!online
                ? t('noInternet')
                : !pickupValid
                  ? (!pickup.vehicleNo.trim()
                    ? t('vehicleNeeded')
                    : t('kgNeeded', { min: data.settings.minKg, max: data.settings.maxKg }))
                  : undefined}
              onClick={confirmPickup}
            />
            <Button variant="text" label={t('goBack')} block onClick={() => setSheet(null)} />
          </>
        }
      >
        <form onSubmit={e => { e.preventDefault(); if (online && pickupValid) void confirmPickup(); }}>
          {sheetErr ? <div className="mb-3"><ErrorBanner tone="danger">{sheetErr}</ErrorBanner></div> : null}
          <div className="t-strong text-ink">{o.farmer.name}</div>
          <div className="mt-0.5 t-caption text-ink-2 num">{o.orderNo} · {day(o.pickupDate)}</div>
          <div className="mt-4">
            <Field label={t('kgLoaded')} value={pickup.kgLoaded} onChange={v => setPickup({ ...pickup, kgLoaded: v.replace(/[^\d.]/g, '') })} inputMode="decimal" autoFocus />
            <Field label={t('vehicleNo')} value={pickup.vehicleNo} onChange={v => setPickup({ ...pickup, vehicleNo: v.toUpperCase() })} placeholder={t('vehiclePlaceholder')} maxLength={20} />
          </div>
          <div className="mt-4 rounded-card border border-line bg-page p-3">
            <MoneyLine k={t('orderTotal')} v={rs2(pickupEstAmount)} money />
            <MoneyLine k={t('received')} v={rs2(receivedNet)} money />
            <MoneyLine k={t('balanceDue')} v={rs2(Math.max(0, pickupEstDue))} tone="due" money />
          </div>
          {pickupNeedsCredit ? (
            <div className="mt-4">
              <ErrorBanner tone="warn">{t('pickupBalanceInfo', { v: rs2(pickupEstDue) })}</ErrorBanner>
            </div>
          ) : null}
        </form>
      </BottomSheet>
    </>
  );
}
