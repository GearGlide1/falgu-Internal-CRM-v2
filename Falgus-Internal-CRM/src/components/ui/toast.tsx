import { useCallback, useEffect, useState } from 'react';
import { cn } from '../../lib/utils';

export function useToast() {
  const [msg, setMsg] = useState<string | null>(null);
  useEffect(() => {
    if (!msg) return;
    const id = window.setTimeout(() => setMsg(null), 4000);
    return () => window.clearTimeout(id);
  }, [msg]);
  const show = useCallback((text: string) => setMsg(text), []);
  return { msg, show };
}

export function Toast({ msg, solo }: { msg: string | null; solo?: boolean }) {
  return (
    <div role="status" aria-live="polite" aria-atomic="true"
      className={cn(
        'pointer-events-none fixed left-1/2 z-[70] max-w-[calc(100vw-32px)] -translate-x-1/2 transition-opacity duration-base ease-token',
        solo ? 'bottom-[calc(88px+env(safe-area-inset-bottom))]' : 'bottom-[calc(140px+env(safe-area-inset-bottom))]',
        'md:bottom-8',
        msg ? 'opacity-100' : 'opacity-0'
      )}>
      {msg ? (
        <div className="rounded-full bg-ink px-5 py-3 t-label text-white shadow-toast">
          {msg}
        </div>
      ) : null}
    </div>
  );
}
