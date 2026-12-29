// The single authored confirmation animation in the app: used once on pickup success.
// Pure CSS keyframe checkmark ring (React Bits-inspired pop/draw), disabled under reduced motion.
import { useEffect } from 'react';
import { useSession } from '../lib/session';

export function PickupSuccess({ orderNo, invoiceNo, onDone }: { orderNo: string; invoiceNo?: string | null; onDone: () => void }) {
  const { t } = useSession();

  useEffect(() => {
    const id = window.setTimeout(onDone, 1800);
    return () => window.clearTimeout(id);
  }, [onDone]);

  return (
    <div role="status" aria-live="polite"
      className="fixed inset-0 z-[80] flex flex-col items-center justify-center bg-page/95 px-6 text-center">
      <div className="relative flex h-24 w-24 items-center justify-center">
        <span className="pickup-pulse absolute inset-0 rounded-full bg-green-tint" aria-hidden="true" />
        <div className="pickup-pop relative flex h-20 w-20 items-center justify-center rounded-full bg-green-tint border border-green/30">
          <svg width="40" height="40" viewBox="0 0 36 36" fill="none" aria-hidden="true">
            <path d="M8 18.5L15 25.5L28 11" stroke="var(--green)" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" className="pickup-check" />
          </svg>
        </div>
      </div>
      <h2 className="mt-5 t-title text-ink">{t('pickupDoneTitle')}</h2>
      <p className="mt-1 t-body text-ink-2 num">{orderNo}{invoiceNo ? ` · ${invoiceNo}` : ''}</p>
    </div>
  );
}
