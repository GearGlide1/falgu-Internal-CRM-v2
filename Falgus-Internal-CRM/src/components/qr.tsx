import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { useSession } from '../lib/session';

export function QrImage({ value, label, onReady }: { value: string; label?: string; onReady?: (dataUrl: string) => void }) {
  const { t } = useSession();
  const [src, setSrc] = useState('');
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let live = true;
    setFailed(false);
    const styles = typeof getComputedStyle !== 'undefined' ? getComputedStyle(document.documentElement) : null;
    const dark = styles?.getPropertyValue('--text').trim() || '#1F1E1B';
    const light = styles?.getPropertyValue('--card').trim() || '#FFFFFF';
    QRCode.toDataURL(value, { margin: 0, width: 440, errorCorrectionLevel: 'M', color: { dark, light } })
      .then(u => {
        if (!live) return;
        setSrc(u);
        onReady?.(u);
      })
      .catch(() => {
        if (!live) return;
        setSrc('');
        setFailed(true);
      });
    return () => { live = false; };
  }, [value, onReady]);

  if (failed) {
    return (
      <div className="qr flex items-center justify-center bg-fill text-center">
        <span className="px-4 t-caption text-ink-2">{t('qrFailed')}</span>
      </div>
    );
  }
  if (!src) return <div className="qr animate-pulse bg-fill" aria-hidden="true" />;
  return <div className="qr"><img src={src} alt={label || t('qrAlt', { v: value })} /></div>;
}
