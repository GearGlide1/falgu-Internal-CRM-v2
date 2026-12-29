import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { useSession } from '../lib/session';
import { extractToken, tokenGroups, TOKEN_LEN } from '../lib/format';
import { OfflineBanner, Rail, TopBar } from '../components/shell';
import { Button, Card, EmptyState, ErrorBanner, Field, ListRow, Section } from '../components/ui';
import { Icon } from '../components/icons';

const SCANS_KEY = 'fcp.recentScans';
type RecentScan = { token: string; orderId: string; farmer: string; at: string };
function loadScans(): RecentScan[] {
  try {
    const x = JSON.parse(sessionStorage.getItem(SCANS_KEY) || '[]');
    return Array.isArray(x) ? x.slice(0, 5) : [];
  } catch {
    return [];
  }
}
function saveScan(entry: RecentScan) {
  try {
    const next = [entry, ...loadScans().filter(s => s.token !== entry.token)].slice(0, 5);
    sessionStorage.setItem(SCANS_KEY, JSON.stringify(next));
  } catch { /* ignore */ }
}

type BarcodeDetectorLike = { detect: (source: ImageBitmapSource) => Promise<Array<{ rawValue: string }>> };
declare global {
  interface Window { BarcodeDetector?: new (opts?: { formats?: string[] }) => BarcodeDetectorLike; }
}

export default function Scan() {
  const nav = useNavigate();
  const { ready, user, data, t } = useSession();

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number>(0);

  const [manual, setManual] = useState('');
  const [camState, setCamState] = useState<'idle' | 'active' | 'denied' | 'unsupported'>('idle');
  const [torchOn, setTorchOn] = useState(false);
  const [hasTorch, setHasTorch] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [recents, setRecents] = useState<RecentScan[]>(loadScans);

  const handleDetected = useCallback((raw: string) => {
    const code = extractToken(raw);
    if (code.length !== TOKEN_LEN) return;
    const hit = data?.orders.find(o => (o.token || '').toUpperCase() === code);
    if (!hit) {
      setErr(t('scanNotFound'));
      return;
    }
    try { navigator.vibrate?.(30); } catch { /* ignore */ }
    saveScan({ token: code, orderId: hit._id, farmer: hit.farmer.name, at: new Date().toISOString() });
    setRecents(loadScans());
    nav(`/orders/${hit._id}`);
  }, [data, nav, t]);

  useEffect(() => {
    if (!user || user.team !== 'ops') return;
    if (!navigator.mediaDevices?.getUserMedia) {
      setCamState('unsupported');
      return;
    }
    let stopped = false;

    async function start() {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' } }, audio: false });
        if (stopped) {
          stream.getTracks().forEach(tr => tr.stop());
          return;
        }
        streamRef.current = stream;
        const track = stream.getVideoTracks()[0];
        const caps = (track.getCapabilities?.() || {}) as { torch?: boolean };
        setHasTorch(!!caps.torch);

        const video = videoRef.current;
        if (video) {
          video.srcObject = stream;
          await video.play();
        }
        setCamState('active');

        let nativeDetector: BarcodeDetectorLike | null = null;
        if (window.BarcodeDetector) {
          try { nativeDetector = new window.BarcodeDetector({ formats: ['qr_code'] }); } catch { nativeDetector = null; }
        }
        let jsQrFn: ((data: Uint8ClampedArray, w: number, h: number) => { data: string } | null) | null = null;
        if (!nativeDetector) {
          const mod = await import('jsqr');
          jsQrFn = mod.default;
        }

        const tick = async () => {
          if (stopped || !videoRef.current) return;
          const v = videoRef.current;
          if (v.readyState >= 2 && v.videoWidth > 0) {
            try {
              if (nativeDetector) {
                const hits = await nativeDetector.detect(v);
                if (hits[0]?.rawValue) {
                  handleDetected(hits[0].rawValue);
                  return;
                }
              } else if (jsQrFn && canvasRef.current) {
                const c = canvasRef.current;
                const w = 320;
                const h = Math.round((v.videoHeight / v.videoWidth) * w);
                c.width = w;
                c.height = h;
                const ctx = c.getContext('2d', { willReadFrequently: true });
                if (ctx) {
                  ctx.drawImage(v, 0, 0, w, h);
                  const img = ctx.getImageData(0, 0, w, h);
                  const hit = jsQrFn(img.data, w, h);
                  if (hit?.data) {
                    handleDetected(hit.data);
                    return;
                  }
                }
              }
            } catch { /* ignore frame error */ }
          }
          rafRef.current = window.requestAnimationFrame(() => { void tick(); });
        };
        rafRef.current = window.requestAnimationFrame(() => { void tick(); });
      } catch {
        if (!stopped) setCamState('denied');
      }
    }

    void start();

    return () => {
      stopped = true;
      window.cancelAnimationFrame(rafRef.current);
      streamRef.current?.getTracks().forEach(tr => tr.stop());
      streamRef.current = null;
    };
  }, [user, handleDetected]);

  async function toggleTorch() {
    const track = streamRef.current?.getVideoTracks()[0];
    if (!track) return;
    const next = !torchOn;
    try {
      await track.applyConstraints({ advanced: [{ torch: next } as MediaTrackConstraintSet] });
      setTorchOn(next);
    } catch { /* not supported */ }
  }

  if (ready && !user) return <Navigate to="/login" replace />;

  if (user && user.team !== 'ops') {
    return (
      <>
        <TopBar title={t('scanTitle')} onBack={() => nav('/')} />
        <main className="wrap">
          <div className="narrow">
            <Card>
              <EmptyState
                icon="shield"
                text={t('onlyOps')}
                action={<Button variant="secondary" label={t('goHome')} onClick={() => nav('/')} />}
              />
            </Card>
          </div>
        </main>
        <Rail active="home" />
      </>
    );
  }

  function submitManual(e: React.FormEvent) {
    e.preventDefault();
    setErr(null);
    const code = extractToken(manual);
    if (code.length !== TOKEN_LEN) {
      setErr(t('guardInvalidToken'));
      return;
    }
    handleDetected(code);
  }

  return (
    <>
      <TopBar
        title={t('scanTitle')}
        onBack={() => (window.history.length > 1 ? nav(-1) : nav('/'))}
        actions={
          hasTorch && camState === 'active' ? (
            <button
              type="button"
              onClick={() => { void toggleTorch(); }}
              aria-label={torchOn ? t('torchOff') : t('torchOn')}
              className="grid h-12 w-12 place-items-center rounded-full text-ink-2 active:bg-fill"
            >
              <Icon name="torch" size={22} />
            </button>
          ) : undefined
        }
      />

      <main className="wrap">
        <div className="narrow">
          <OfflineBanner />
          {err ? (
            <div className="mb-3">
              <ErrorBanner tone="danger">{err}</ErrorBanner>
            </div>
          ) : null}

          <Card flush className="overflow-hidden">
            <div className="relative flex aspect-square w-full max-h-[340px] items-center justify-center overflow-hidden bg-ink">
              <video ref={videoRef} playsInline muted className="h-full w-full object-cover" />
              <canvas ref={canvasRef} className="hidden" aria-hidden="true" />
              {camState === 'active' ? (
                <div className="pointer-events-none absolute inset-10 rounded-hero border-2 border-white/85" aria-hidden="true" />
              ) : (
                <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-fill px-6 text-center">
                  <span className="grid h-14 w-14 place-items-center rounded-full bg-card text-ink-2">
                    <Icon name="camera" size={28} />
                  </span>
                  <span className="t-body text-ink-2">
                    {camState === 'denied'
                      ? t('cameraDenied')
                      : camState === 'unsupported'
                        ? t('cameraUnsupported')
                        : t('loading')}
                  </span>
                </div>
              )}
            </div>
            <p className="m-0 border-t border-line px-4 py-3 text-center t-caption text-ink-2">{t('scanHint')}</p>
          </Card>

          <Card className="mt-3">
            <form onSubmit={submitManual}>
              <Field
                label={t('tokenLabel')}
                value={manual}
                onChange={v => {
                  setErr(null);
                  setManual(v.toUpperCase());
                }}
                placeholder="F7K29A1BQ4"
                maxLength={64}
              />
              <div className="mt-4">
                <Button type="submit" label={t('findOrder')} block disabled={extractToken(manual).length !== TOKEN_LEN} />
              </div>
            </form>
          </Card>

          {recents.length > 0 ? (
            <Section title={t('recentScans')}>
              <Card flush>
                {recents.map(r => (
                  <ListRow
                    key={r.token}
                    chevron
                    onClick={() => nav(`/orders/${r.orderId}`)}
                    title={<span className="num">{tokenGroups(r.token)}</span>}
                    sub={r.farmer}
                  />
                ))}
              </Card>
            </Section>
          ) : null}
        </div>
      </main>
      <Rail active="home" />
    </>
  );
}
