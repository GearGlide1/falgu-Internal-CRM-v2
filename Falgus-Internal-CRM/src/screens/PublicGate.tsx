// Public guard check at /gate and /gate/:token.
// Strictly NO login, NO signed-in endpoints, NO quantity, NO money, NO links into the app.
// Reads no session: it must work with all site data cleared, in a private window, inside the installed app.
// A guard can scan the pass with the phone camera or type the token. Both land on the same result.
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { day, extractToken, formatPhone, tokenGroups, TOKEN_LEN } from '../lib/format';
import type { GateCheck, GateResponse } from '../lib/types';
import { Button, ErrorBanner } from '../components/ui';
import { Icon, type IconName } from '../components/icons';

const API_BASE = (import.meta.env.VITE_API_URL || '').replace(/\/$/, '');

type BarcodeDetectorLike = { detect: (source: ImageBitmapSource) => Promise<Array<{ rawValue: string }>> };
declare global {
  interface Window { BarcodeDetector?: new (opts?: { formats?: string[] }) => BarcodeDetectorLike; }
}

// A QR is ours only when it carries /gate/<token> or is exactly a token. Anything else is refused.
function tokenFromQr(raw: string): string | null {
  const s = String(raw || '').trim();
  const m = /\/gate\/([A-Za-z0-9]{10})(?:$|[?#/])/.exec(s);
  if (m) return m[1].toUpperCase();
  if (new RegExp(`^[A-Za-z0-9]{${TOKEN_LEN}}$`).test(s)) return s.toUpperCase();
  return null;
}

const VERDICTS: Record<string, { bg: string; icon: IconName; hi: string; en: string }> = {
  approved: { bg: 'bg-green text-white', icon: 'check-circle', hi: 'लोड करने की अनुमति', en: 'Approved to load' },
  picked: { bg: 'bg-blue text-white', icon: 'check-circle', hi: 'यह पास पहले इस्तेमाल हो चुका है', en: 'Already picked up' },
  cancelled: { bg: 'bg-danger text-white', icon: 'ban', hi: 'यह पास रद्द है — माल न लोड करें', en: 'Cancelled pass — do not load' },
  rejected: { bg: 'bg-danger text-white', icon: 'x-circle', hi: 'यह पास अस्वीकृत है — माल न लोड करें', en: 'Rejected pass — do not load' },
  requested: { bg: 'bg-warn-tint text-warn-text border border-warn-text/30', icon: 'clock', hi: 'अभी स्वीकृत नहीं है', en: 'Not approved yet' }
};

function Row({ hi, en, children }: { hi: string; en: string; children: React.ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-4 border-t border-line py-4 first:border-t-0">
      <div className="shrink-0">
        <div className="t-label font-semibold text-ink">{hi}</div>
        <div className="t-caption uppercase tracking-wide text-ink-3">{en}</div>
      </div>
      <div className="min-w-0 text-right">{children}</div>
    </div>
  );
}

function Person({ hi, en, name, mobile }: { hi: string; en: string; name: string; mobile: string }) {
  return (
    <div className="border-t border-line py-4 first:border-t-0">
      <div className="flex items-baseline justify-between gap-4">
        <div>
          <div className="t-label font-semibold text-ink">{hi}</div>
          <div className="t-caption uppercase tracking-wide text-ink-3">{en}</div>
        </div>
        <div className="min-w-0 text-right">
          <div className="t-section text-ink">{name || '—'}</div>
          {mobile ? <div className="t-body num text-ink-2">+91 {formatPhone(mobile)}</div> : null}
        </div>
      </div>
      {mobile ? (
        <a
          href={`tel:+91${mobile}`}
          className="mt-3 flex min-h-[52px] items-center justify-center gap-2 rounded-field border border-line bg-fill t-btn font-semibold text-navy active:opacity-90"
        >
          <Icon name="phone" size={20} />
          {hi === 'किसान' ? 'किसान को कॉल करें' : 'ड्राइवर को कॉल करें'} · Call {en.toLowerCase()}
        </a>
      ) : null}
    </div>
  );
}

export default function PublicGate() {
  const { token: paramToken } = useParams();
  const nav = useNavigate();

  const [input, setInput] = useState(paramToken ? extractToken(paramToken) : '');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [notFound, setNotFound] = useState(false);
  const [check, setCheck] = useState<GateCheck | null>(null);
  const boxRefs = useRef<Array<HTMLInputElement | null>>([]);

  const [scanOpen, setScanOpen] = useState(false);
  const [scanState, setScanState] = useState<'starting' | 'active' | 'denied' | 'nocamera' | 'notours'>('starting');
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number>(0);
  const stopRef = useRef(false);

  const lookup = useCallback(async (raw: string) => {
    const code = extractToken(raw);
    if (code.length !== TOKEN_LEN) {
      setErr(`टोकन ${TOKEN_LEN} अक्षरों का होता है / The token is ${TOKEN_LEN} characters`);
      setNotFound(false);
      setCheck(null);
      return;
    }
    setBusy(true);
    setErr(null);
    setNotFound(false);
    setCheck(null);
    try {
      const res = await fetch(`${API_BASE}/api/gate/${encodeURIComponent(code)}`, {
        headers: { 'ngrok-skip-browser-warning': '1' }
      });
      const data = (await res.json()) as GateResponse & { error?: { message?: string } };
      if (!res.ok) {
        setErr(data.error?.message || 'टोकन जाँच नहीं हो सका / The token could not be checked');
        return;
      }
      if (!data.found) {
        setNotFound(true);
        return;
      }
      setCheck(data.check);
    } catch {
      setErr('सर्वर से संपर्क नहीं हुआ / Couldn’t reach the server. Try again.');
    } finally {
      setBusy(false);
    }
  }, []);

  useEffect(() => {
    document.body.dataset.public = 'true';
    return () => { delete document.body.dataset.public; };
  }, []);

  useEffect(() => {
    if (paramToken) {
      const clean = extractToken(paramToken);
      setInput(clean);
      void lookup(clean);
    } else {
      setCheck(null);
      setNotFound(false);
      setErr(null);
    }
  }, [paramToken, lookup]);

  /* ---------- camera ---------- */
  const stopScan = useCallback(() => {
    stopRef.current = true;
    window.cancelAnimationFrame(rafRef.current);
    streamRef.current?.getTracks().forEach(t => t.stop());
    streamRef.current = null;
    setScanOpen(false);
  }, []);

  const onDecoded = useCallback((raw: string) => {
    const code = tokenFromQr(raw);
    if (!code) {
      stopRef.current = true;
      window.cancelAnimationFrame(rafRef.current);
      streamRef.current?.getTracks().forEach(t => t.stop());
      streamRef.current = null;
      setScanState('notours');
      return;
    }
    stopScan();
    setInput(code);
    nav(`/gate/${code}`, { replace: true });
    void lookup(code);
  }, [lookup, nav, stopScan]);

  useEffect(() => {
    if (!scanOpen) return;
    let cancelled = false;
    setScanState('starting');
    stopRef.current = false;

    (async () => {
      if (!navigator.mediaDevices?.getUserMedia) { setScanState('nocamera'); return; }
      let stream: MediaStream;
      try {
        stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' } }, audio: false });
      } catch {
        if (!cancelled) setScanState('denied');
        return;
      }
      if (cancelled) { stream.getTracks().forEach(t => t.stop()); return; }
      streamRef.current = stream;
      const video = videoRef.current;
      if (video) {
        video.srcObject = stream;
        try { await video.play(); } catch { /* iOS needs the user gesture we already have */ }
      }
      setScanState('active');

      // BarcodeDetector where the browser has it; the bundled jsQR decoder everywhere else (iPhone Safari).
      let native: BarcodeDetectorLike | null = null;
      if (window.BarcodeDetector) {
        try { native = new window.BarcodeDetector({ formats: ['qr_code'] }); } catch { native = null; }
      }
      let jsQr: ((d: Uint8ClampedArray, w: number, h: number) => { data: string } | null) | null = null;
      if (!native) {
        try {
          const mod = await import('jsqr');
          jsQr = mod.default;
        } catch { setScanState('nocamera'); return; }
      }

      const tick = async () => {
        if (stopRef.current || !videoRef.current) return;
        const v = videoRef.current;
        if (v.readyState >= 2 && v.videoWidth > 0) {
          try {
            if (native) {
              const hits = await native.detect(v);
              if (hits[0]?.rawValue) { onDecoded(hits[0].rawValue); return; }
            } else if (jsQr && canvasRef.current) {
              const c = canvasRef.current;
              const w = 400;
              const h = Math.round((v.videoHeight / v.videoWidth) * w);
              c.width = w; c.height = h;
              const ctx = c.getContext('2d', { willReadFrequently: true });
              if (ctx) {
                ctx.drawImage(v, 0, 0, w, h);
                const img = ctx.getImageData(0, 0, w, h);
                const hit = jsQr(img.data, w, h);
                if (hit?.data) { onDecoded(hit.data); return; }
              }
            }
          } catch { /* a bad frame is not a reason to stop */ }
        }
        rafRef.current = window.requestAnimationFrame(() => { void tick(); });
      };
      rafRef.current = window.requestAnimationFrame(() => { void tick(); });
    })();

    return () => {
      cancelled = true;
      stopRef.current = true;
      window.cancelAnimationFrame(rafRef.current);
      streamRef.current?.getTracks().forEach(t => t.stop());
      streamRef.current = null;
    };
  }, [scanOpen, onDecoded]);

  /* ---------- typed entry ---------- */
  function updateBox(index: number, raw: string) {
    const cleaned = raw.toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (!cleaned) {
      const chars = input.padEnd(TOKEN_LEN, ' ').split('');
      chars[index] = '';
      setInput(chars.join('').replace(/\s+/g, '').slice(0, TOKEN_LEN));
      return;
    }
    if (cleaned.length > 1) {
      const pasted = cleaned.slice(0, TOKEN_LEN);
      setInput(pasted);
      setErr(null);
      boxRefs.current[Math.min(TOKEN_LEN - 1, pasted.length - 1)]?.focus();
      return;
    }
    const chars = input.split('');
    chars[index] = cleaned;
    const next = chars.join('').slice(0, TOKEN_LEN);
    setInput(next);
    setErr(null);
    if (index < TOKEN_LEN - 1) boxRefs.current[index + 1]?.focus();
  }

  function onKeyDown(index: number, e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === 'Backspace' && !input[index] && index > 0) boxRefs.current[index - 1]?.focus();
  }

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    const code = extractToken(input);
    if (code.length === TOKEN_LEN) { nav(`/gate/${code}`); void lookup(code); }
    else setErr(`टोकन ${TOKEN_LEN} अक्षरों का होता है / The token is ${TOKEN_LEN} characters`);
  }

  const verdict = check ? VERDICTS[check.status] || VERDICTS.requested : null;

  return (
    <div className="min-h-dvh bg-page px-4 pb-10 pt-[calc(env(safe-area-inset-top)+20px)]">
      <div className="mx-auto w-full max-w-[460px]">
        <header className="flex items-center gap-3">
          <img src="/icons/logo.png" alt="Falgu's" className="h-12 w-12 rounded-full" />
          <div>
            <h1 className="m-0 text-title text-ink">गेट पास जाँच</h1>
            <div className="t-label text-ink-2">Gate pass check · Falgu’s Compost</div>
          </div>
        </header>

        {!check ? (
          <section className="mt-5 rounded-hero border border-line bg-card p-5 shadow-hero">
            <p className="m-0 text-section text-ink">पास का QR स्कैन करें</p>
            <p className="m-0 mt-0.5 t-body text-ink-2">Scan the pass with this phone’s camera.</p>
            <div className="mt-4">
              <Button
                label="QR स्कैन करें · Scan QR"
                icon="scan"
                block
                onClick={() => setScanOpen(true)}
                className="min-h-[56px]"
              />
            </div>

            <div className="my-5 flex items-center gap-3" aria-hidden="true">
              <span className="h-px flex-1 bg-line" />
              <span className="t-caption uppercase tracking-wide text-ink-3">या / or</span>
              <span className="h-px flex-1 bg-line" />
            </div>

            <form onSubmit={onSubmit}>
              <p className="m-0 text-section text-ink">टोकन डालें</p>
              <p className="m-0 mt-0.5 t-body text-ink-2">Type the {TOKEN_LEN}-character token from the pass.</p>

              {err ? <div className="mt-3"><ErrorBanner tone="danger">{err}</ErrorBanner></div> : null}
              {notFound ? (
                <div className="mt-3">
                  <ErrorBanner tone="warn">
                    इस टोकन का कोई ऑर्डर नहीं मिला / No order found for this token.
                  </ErrorBanner>
                </div>
              ) : null}

              <div className="mt-4 grid grid-cols-5 gap-2">
                {Array.from({ length: TOKEN_LEN }, (_, i) => (
                  <input
                    key={i}
                    ref={el => { boxRefs.current[i] = el; }}
                    type="text"
                    inputMode="text"
                    autoCapitalize="characters"
                    autoComplete="off"
                    autoCorrect="off"
                    spellCheck={false}
                    autoFocus={i === 0}
                    maxLength={TOKEN_LEN}
                    value={input[i] || ''}
                    onChange={e => updateBox(i, e.target.value)}
                    onKeyDown={e => onKeyDown(i, e)}
                    aria-label={`Token character ${i + 1}`}
                    className="h-14 w-full rounded-field border-2 border-line-strong bg-card text-center t-title num uppercase text-ink focus-visible:border-blue focus-visible:outline-none focus-visible:shadow-[0_0_0_3px_var(--focus-ring)]"
                  />
                ))}
              </div>

              <div className="mt-4">
                <Button
                  type="submit"
                  label="टोकन जाँचें · Check token"
                  block
                  loading={busy}
                  disabled={input.length !== TOKEN_LEN}
                  className="min-h-[56px]"
                />
              </div>
            </form>

            <p className="mb-0 mt-5 t-caption text-ink-2">
              इस जाँच में सिर्फ़ गाड़ी, ड्राइवर और किसान दिखते हैं — कोई रकम नहीं.
              <br />
              This check shows the truck, driver and farmer only — no quantity and no money.
            </p>
          </section>
        ) : (
          <div className="mt-5 flex flex-col gap-3">
            {verdict ? (
              <div className={`flex items-center gap-4 rounded-hero p-6 shadow-hero ${verdict.bg}`}>
                <Icon name={verdict.icon} size={44} className="shrink-0" />
                <div className="min-w-0">
                  <div className="text-title leading-tight">{verdict.hi}</div>
                  <div className="t-label mt-1 opacity-90">{verdict.en}</div>
                </div>
              </div>
            ) : null}

            <section className="rounded-hero border border-line bg-card px-5 py-2 shadow-hero">
              <div className="py-4">
                <div className="t-label font-semibold text-ink">वाहन</div>
                <div className="t-caption uppercase tracking-wide text-ink-3">Vehicle</div>
                <div className="mt-1 t-display num break-words text-ink">{check.vehicleNo || '—'}</div>
              </div>
              <Row hi="ऑर्डर" en="Order">
                <div className="t-strong num text-ink">{check.orderNo}</div>
                <div className="t-caption num text-ink-2">टोकन {tokenGroups(check.token)}</div>
              </Row>
              <Row hi="पिकअप तारीख" en="Pickup date">
                <div className="t-section text-ink">{day(check.pickupDate)}</div>
              </Row>
              {check.pickedAt ? (
                <Row hi="उठाया गया" en="Picked up">
                  <div className="t-strong text-ink">{day(check.pickedAt)}</div>
                </Row>
              ) : null}
            </section>

            <section className="rounded-hero border border-line bg-card px-5 py-2 shadow-hero">
              <Person hi="किसान" en="Farmer" name={check.farmerName} mobile={check.mobile} />
              <Person hi="ड्राइवर" en="Driver" name={check.driverName} mobile={check.driverPhone} />
            </section>

            <p className="m-0 mt-1 text-center t-caption text-ink-2">
              यह पास सिर्फ़ पिकअप की पुष्टि के लिए है · This pass only confirms the pickup.
            </p>

            <Button
              variant="secondary"
              icon="scan"
              label="दूसरा पास देखें · Check another pass"
              block
              onClick={() => { setCheck(null); setNotFound(false); setErr(null); setInput(''); nav('/gate'); }}
              className="min-h-[52px]"
            />
          </div>
        )}
      </div>

      {scanOpen ? (
        <div className="fixed inset-0 z-50 flex flex-col bg-black" role="dialog" aria-modal="true" aria-label="Scan the gate pass">
          <div className="flex items-center gap-2 px-4 pb-2 pt-[calc(env(safe-area-inset-top)+8px)]">
            <button
              type="button"
              onClick={stopScan}
              aria-label="Close the camera"
              className="grid h-12 w-12 place-items-center rounded-full bg-white/10 text-white active:bg-white/20"
            >
              <Icon name="x" size={24} />
            </button>
            <div className="min-w-0 flex-1 text-white">
              <div className="t-section truncate">पास स्कैन करें</div>
              <div className="t-caption truncate text-white/70">Point the camera at the QR on the pass</div>
            </div>
          </div>

          <div className="relative flex flex-1 items-center justify-center overflow-hidden">
            <video ref={videoRef} playsInline muted className="h-full w-full object-cover" />
            <canvas ref={canvasRef} className="hidden" aria-hidden="true" />
            {scanState === 'active' ? (
              <div className="pointer-events-none absolute inset-8 rounded-hero border-2 border-cyan-400/90" aria-hidden="true" />
            ) : null}
            {scanState !== 'active' ? (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 bg-black/80 px-8 text-center text-white">
                {scanState === 'starting' ? <span className="t-body text-white/80">कैमरा खुल रहा है… / Opening the camera…</span> : null}
                {scanState === 'denied' ? (
                  <>
                    <Icon name="camera" size={36} />
                    <div className="text-section">कैमरा की अनुमति नहीं मिली</div>
                    <div className="t-body text-white/80">
                      Camera access was refused. Allow it in the browser, or type the token instead.
                    </div>
                  </>
                ) : null}
                {scanState === 'nocamera' ? (
                  <>
                    <Icon name="camera" size={36} />
                    <div className="text-section">इस फ़ोन पर कैमरा नहीं चला</div>
                    <div className="t-body text-white/80">No camera here. Type the token from the pass instead.</div>
                  </>
                ) : null}
                {scanState === 'notours' ? (
                  <>
                    <Icon name="alert" size={36} />
                    <div className="text-section">यह Falgu’s का पास नहीं है</div>
                    <div className="t-body text-white/80">This QR isn’t a Falgu’s gate pass.</div>
                  </>
                ) : null}
              </div>
            ) : null}
          </div>

          <div className="px-4 pb-[calc(16px+env(safe-area-inset-bottom))] pt-3">
            {scanState === 'notours' ? (
              <div className="mb-2 grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => { setScanOpen(false); setTimeout(() => setScanOpen(true), 60); }}
                  className="min-h-[52px] rounded-field bg-white t-btn font-semibold text-black"
                >
                  फिर स्कैन करें
                </button>
                <button type="button" onClick={stopScan} className="min-h-[52px] rounded-field bg-white/15 t-btn font-semibold text-white">
                  टोकन डालें
                </button>
              </div>
            ) : (
              <button type="button" onClick={stopScan} className="min-h-[52px] w-full rounded-field bg-white/15 t-btn font-semibold text-white">
                टोकन डालें · Type the token instead
              </button>
            )}
          </div>
        </div>
      ) : null}
    </div>
  );
}
