// The invoice opens inside the app, with a separate Download button.
import React from 'react';
import { Icon } from './icons';

export function InvoiceViewer({ url, fileName, onClose }: { url: string; fileName: string; onClose: () => void }) {
  return (
    <div className="fixed inset-0 z-[60] flex flex-col bg-page" role="dialog" aria-modal="true" aria-label="Invoice">
      <header className="flex min-h-[60px] items-center gap-2 border-b border-line bg-card px-4 pt-[env(safe-area-inset-top)]">
        <button type="button" onClick={onClose} aria-label="Close" className="grid h-12 w-12 place-items-center rounded-full text-ink active:bg-fill">
          <Icon name="arrow-left" size={24} />
        </button>
        <div className="min-w-0 flex-1">
          <div className="truncate t-title text-ink">Invoice</div>
          <div className="truncate t-caption text-ink-2">{fileName}</div>
        </div>
        <a
          href={url}
          download={fileName}
          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-full border border-line px-4 t-label font-semibold text-navy active:bg-fill"
        >
          <Icon name="download" size={18} />
          Download
        </a>
      </header>
      <object data={url} type="application/pdf" className="min-h-0 flex-1 w-full bg-white">
        <div className="flex h-full flex-col items-center justify-center gap-3 p-6 text-center">
          <p className="m-0 t-body text-ink-2">This browser cannot show a PDF here. Use Download to open it.</p>
          <a href={url} download={fileName} className="inline-flex min-h-[48px] items-center rounded-full bg-navy px-5 t-label font-semibold text-white">
            Download the invoice
          </a>
        </div>
      </object>
      <div className="flex items-center justify-center border-t border-line bg-card px-4 py-3 pb-[calc(12px+env(safe-area-inset-bottom))]">
        <button type="button" onClick={onClose} className="min-h-[44px] t-label font-semibold text-ink-2">Close</button>
      </div>
    </div>
  );
}
