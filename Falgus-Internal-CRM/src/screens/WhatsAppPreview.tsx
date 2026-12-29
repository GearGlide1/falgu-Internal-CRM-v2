import React, { useEffect, useRef, useState } from 'react';
import { Navigate, useNavigate, useParams } from 'react-router-dom';
import { useSession } from '../lib/session';
import { copyText, formatPhone } from '../lib/format';
import { invoiceLink, waHref, waText } from '../lib/orders';
import { BottomActionBar, OfflineBanner, Rail, TopBar } from '../components/shell';
import { Button, Card, EmptyState, ErrorBanner, Skeleton } from '../components/ui';
import { Toast, useToast } from '../components/sheet';
import { Icon } from '../components/icons';

export default function WhatsAppPreview() {
  const { id } = useParams();
  const nav = useNavigate();
  const { ready, user, data, online, t } = useSession();
  const { msg, show } = useToast();
  const taRef = useRef<HTMLTextAreaElement | null>(null);

  const order = data?.orders.find(o => o._id === id);
  const [text, setText] = useState('');
  const [attaching, setAttaching] = useState(false);
  const [linkErr, setLinkErr] = useState(false);

  useEffect(() => {
    if (!order) return;
    let active = true;
    const base = waText(order);
    setText(base);
    setLinkErr(false);
    if (order.status === 'picked' && order.invoice && online) {
      setAttaching(true);
      invoiceLink(order)
        .then(url => { if (active) setText(waText(order, url)); })
        .catch(() => { if (active) setLinkErr(true); })
        .finally(() => { if (active) setAttaching(false); });
    }
    return () => { active = false; };
  }, [order?._id, order?.status, order?.editedAt, online]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const el = taRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.max(220, el.scrollHeight)}px`;
  }, [text]);

  if (ready && !user) return <Navigate to="/login" replace />;

  const goBack = () => (window.history.length > 1 ? nav(-1) : nav(order ? `/orders/${order._id}` : '/orders'));

  if (!data || !user) {
    return (
      <>
        <TopBar title={t('sendWhatsApp')} onBack={goBack} />
        <main className="wrap"><div className="narrow"><Skeleton rows={5} /></div></main>
        <Rail active="orders" />
      </>
    );
  }

  if (!order) {
    return (
      <>
        <TopBar title={t('sendWhatsApp')} onBack={goBack} />
        <main className="wrap">
          <div className="narrow">
            <Card>
              <EmptyState
                icon="message"
                text={t('notFound')}
                action={<Button variant="secondary" label={t('goHome')} onClick={() => nav('/')} />}
              />
            </Card>
          </div>
        </main>
        <Rail active="orders" />
      </>
    );
  }

  const canSend = order.status === 'approved' || order.status === 'picked';
  const href = waHref(order.farmer.mobile, text);

  async function onCopy() {
    const ok = await copyText(text);
    show(ok ? t('copied') : t('copyFailed'));
  }

  return (
    <>
      <TopBar
        title={t('messageTo', { name: order.farmer.name })}
        sub={`+91 ${formatPhone(order.farmer.mobile)}`}
        onBack={goBack}
      />
      <main className="wrap">
        <div className="narrow">
          <OfflineBanner />
          {!canSend ? (
            <Card>
              <EmptyState icon="message" text={t('waNotApproved')} />
            </Card>
          ) : (
            <>
              {attaching ? (
                <div className="mb-3">
                  <ErrorBanner tone="info">{t('loadingInvoiceLink')}</ErrorBanner>
                </div>
              ) : null}
              {linkErr ? (
                <div className="mb-3">
                  <ErrorBanner tone="warn">{t('invoiceLinkFailed')}</ErrorBanner>
                </div>
              ) : null}

              {/* Chat bubble container */}
              <div className="rounded-hero border border-line bg-green-tint p-4">
                <div className="mb-2 flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 t-caption font-semibold text-green-text">
                    <Icon name="message" size={16} />
                    <span>{t('messageText')}</span>
                  </span>
                  <span className="inline-flex items-center gap-1 rounded-full bg-card px-2.5 py-0.5 t-caption text-ink-2">
                    <Icon name="edit" size={13} />
                    <span>Editable</span>
                  </span>
                </div>
                <textarea
                  ref={taRef}
                  value={text}
                  onChange={e => setText(e.target.value)}
                  aria-label={t('messageText')}
                  className="w-full resize-none rounded-card rounded-tl-sm border border-line bg-card p-4 t-body leading-relaxed text-ink focus-visible:border-blue focus-visible:outline-none focus-visible:shadow-[0_0_0_3px_var(--focus-ring)]"
                />
                <p className="mb-0 mt-3 t-caption text-green-text">{t('waNote')}</p>
              </div>
            </>
          )}
        </div>
      </main>

      {canSend ? (
        <BottomActionBar solo>
          <Button
            variant="secondary"
            icon="copy"
            label={t('copyMessage')}
            onClick={() => { void onCopy(); }}
            className="w-full lg:w-auto"
          />
          <Button
            asChild
            block
            className="w-full bg-green text-white active:opacity-90 lg:w-auto lg:min-w-[200px]"
          >
            <a href={href} target="_blank" rel="noopener noreferrer">
              <Icon name="message" size={20} />
              <span>{t('openInWhatsApp')}</span>
            </a>
          </Button>
        </BottomActionBar>
      ) : null}

      <Toast msg={msg} solo />
      <Rail active="orders" />
    </>
  );
}
