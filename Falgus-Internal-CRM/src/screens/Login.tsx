import React, { useEffect, useState } from 'react';
import { Navigate } from 'react-router-dom';
import { useSession } from '../lib/session';
import { Button, CheckRow, ErrorBanner, Field } from '../components/ui';
import { Icon } from '../components/icons';

export default function Login() {
  const { user, ready, login, errText, t, lang, setLang, online } = useSession();
  const [identifier, setIdentifier] = useState('');
  const [pw, setPw] = useState('');
  const [show, setShow] = useState(false);
  const [keep, setKeep] = useState(true);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    document.body.dataset.public = 'true';
    return () => { delete document.body.dataset.public; };
  }, []);

  if (ready && user) return <Navigate to="/" replace />;

  const trimmed = identifier.trim();
  const isEmail = trimmed.includes('@');
  const validId = isEmail
    ? /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)
    : trimmed.replace(/\D/g, '').length >= 10;
  const canGo = validId && pw.length > 0;

  async function go(e: React.FormEvent) {
    e.preventDefault();
    if (!canGo || busy || !online) return;
    setBusy(true);
    setErr(null);
    try {
      await login(trimmed, pw, keep);
    } catch (ex) {
      setErr(errText(ex));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="min-h-dvh flex flex-col bg-page">
      {/* Calm branded top with soft navy shape */}
      <div className="relative overflow-hidden bg-navy px-6 pb-10 pt-[calc(env(safe-area-inset-top)+36px)] text-white lg:pt-14">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-12 -top-12 h-44 w-44 rounded-full bg-white/[0.06]"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-16 left-10 h-32 w-32 rounded-full bg-blue/25"
        />
        <div className="relative mx-auto max-w-[400px]">
          <img
            className="h-14 w-14 rounded-full border-2 border-white/20 bg-white object-cover"
            src="/icons/logo.png"
            alt="Falgu's"
          />
          <h1 className="m-0 mt-5 t-title text-white">{t('signIn')}</h1>
          <p className="m-0 mt-1 t-body text-white/80">{t('signInSub')}</p>
        </div>
      </div>

      {/* Form card overlapping the soft navy shape */}
      <form
        className="mx-auto flex w-full max-w-[400px] flex-1 flex-col px-4 pb-[calc(24px+env(safe-area-inset-bottom))] -mt-5"
        onSubmit={go}
        noValidate
      >
        <div className="relative z-10 rounded-hero border border-line bg-card p-5 shadow-hero">
          {!online ? (
            <ErrorBanner tone="warn" icon="wifi-off" className="mb-4">
              {t('noInternetSignIn')}
            </ErrorBanner>
          ) : null}
          {err ? (
            <ErrorBanner tone="danger" className="mb-4">
              {err}
            </ErrorBanner>
          ) : null}

          <Field
            label={t('mobileOrEmail')}
            value={identifier}
            onChange={setIdentifier}
            type="text"
            inputMode="email"
            autoComplete="username"
            autoFocus
            placeholder="98765 43210 / name@example.com"
          />

          <Field
            label={t('password')}
            value={pw}
            onChange={setPw}
            type={show ? 'text' : 'password'}
            autoComplete="current-password"
            trailing={
              <button
                type="button"
                className="show-toggle"
                onClick={() => setShow(s => !s)}
                aria-label={show ? t('hide') : t('show')}
              >
                {show ? t('hide') : t('show')}
              </button>
            }
          />

          <div className="mt-2">
            <CheckRow label={t('keepSignedIn')} checked={keep} onChange={setKeep} />
          </div>

          <div className="mt-5">
            <Button
              type="submit"
              label={t('signIn')}
              block
              loading={busy}
              disabled={!canGo || !online}
              disabledReason={!canGo ? t('enterBoth') : !online ? t('noInternetSignIn') : undefined}
            />
          </div>
        </div>

        {/* Bottom meta: admin-created notice & language toggle */}
        <div className="mt-auto flex items-center justify-between gap-3 pt-6">
          <span className="t-caption text-ink-2">{t('adminMakesLogins')}</span>
          <button
            type="button"
            onClick={() => setLang(lang === 'hi' ? 'en' : 'hi')}
            className="inline-flex min-h-[48px] shrink-0 items-center gap-1.5 rounded-full border border-line bg-card px-4 t-label font-semibold text-navy transition-colors duration-fast ease-token active:bg-fill"
          >
            <Icon name="globe" size={18} />
            <span>{lang === 'hi' ? 'English' : 'हिंदी'}</span>
          </button>
        </div>
      </form>
    </div>
  );
}
