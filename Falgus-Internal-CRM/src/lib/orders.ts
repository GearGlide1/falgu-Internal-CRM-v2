// Order helpers shared across home, lists, detail, WhatsApp, and gate pass.
import { api, apiBlob } from './api';
import { day, rs2, tokenGroups } from './format';
import type { Order } from './types';

export const net = (o: Order) => o.paid - o.refunded;
export const kgOf = (o: Order) => (o.status === 'picked' ? o.kgLoaded || o.kg : o.kg);
export const isOpen = (o: Order) => o.status === 'requested' || o.status === 'approved';
export const balanceOf = (o: Order) => (o.status === 'rejected' || o.status === 'cancelled' ? 0 : Math.max(0, o.due));
export const isAdjusted = (o: Order) => !!(o.editedAt && o.approvedAt && +new Date(o.editedAt) > +new Date(o.approvedAt));
export const gateUrlFor = (token: string) => `${window.location.origin}/gate/${token.toUpperCase()}`;

// The message the farmer gets. Hindi first, English beneath, so one message serves both.
// Editable in full by the staff member; nothing here is locked.
export function waText(o: Order, invoiceUrl?: string) {
  const L: string[] = [];
  const picked = o.status === 'picked';
  const edited = isAdjusted(o);
  L.push(picked ? `Falgu's खाद: ऑर्डर ${o.orderNo} की खाद ${day(o.pickedAt)} को उठा ली गई।` : edited
    ? `Falgu's खाद: आपका ऑर्डर ${o.orderNo} बदला गया है। नया विवरण:`
    : `Falgu's खाद: आपका ऑर्डर ${o.orderNo} स्वीकृत है।`);
  L.push(picked ? `Falgu's compost: order ${o.orderNo} was picked up on ${day(o.pickedAt)}.`
    : edited ? `Falgu's compost: your order ${o.orderNo} has been updated. Revised details:`
    : `Falgu's compost: your order ${o.orderNo} is approved.`);
  L.push('');
  if (!picked && o.token) {
    const grouped = tokenGroups(o.token);
    L.push(`पिकअप टोकन: ${grouped}`);
    L.push(`Pickup token: ${grouped}`);
    L.push('');
  }
  L.push(`मात्रा: ${kgOf(o).toLocaleString('en-IN')} किलो × ${rs2(o.rate)} प्रति किलो`);
  L.push(`Quantity: ${kgOf(o).toLocaleString('en-IN')} kg × ${rs2(o.rate)} per kg`);
  L.push('');
  L.push(`कुल राशि: ${rs2(o.amount)}`);
  L.push(`Total: ${rs2(o.amount)}`);
  if (net(o) > 0) { L.push(`जमा: ${rs2(net(o))}`); L.push(`Paid: ${rs2(net(o))}`); }
  if (o.due > 0.001) { L.push(`बाकी भुगतान: ${rs2(o.due)}`); L.push(`Balance to pay: ${rs2(o.due)}`); }
  else if (o.due < -0.001) { L.push(`अतिरिक्त जमा: ${rs2(Math.abs(o.due))}`); L.push(`Overpaid by: ${rs2(Math.abs(o.due))}`); }
  L.push('');
  if (picked && o.invoice) { L.push(`इनवॉइस: ${o.invoice.number}`); L.push(`Invoice: ${o.invoice.number}`); }
  if (!picked) {
    L.push(`उठाने की तारीख: ${day(o.pickupDate)}`);
    L.push(`Pickup date: ${day(o.pickupDate)}`);
    L.push('गेट पर यह टोकन दिखाएँ। / Show this token at the gate.');
  }
  if (invoiceUrl) { L.push(''); L.push(`इनवॉइस PDF / Invoice PDF: ${invoiceUrl}`); }
  L.push('');
  L.push('धन्यवाद। / Thank you.');
  return L.join('\n');
}

export function waHref(mobile: string, text: string) {
  const digits = (mobile || '').replace(/\D/g, '').slice(-10);
  return `https://wa.me/91${digits}?text=${encodeURIComponent(text)}`;
}

// Opens the farmer's own chat with the text prefilled. Returns whether the browser opened a window.
export function openWhatsApp(mobile: string, text: string): boolean {
  const win = window.open(waHref(mobile, text), '_blank', 'noopener');
  return !!win;
}

export async function invoiceLink(o: Order) {
  const r = await api<{ url: string }>('POST', `/api/orders/${o._id}/invoice-link`, {});
  return r.url;
}

// The invoice as a blob URL the app can show in its own viewer.
export async function invoiceBlobUrl(o: Order): Promise<string> {
  const blob = await apiBlob(`/api/orders/${o._id}/invoice.pdf`);
  if (blob.type !== 'application/pdf') throw new Error('The server did not return a PDF');
  return URL.createObjectURL(blob);
}

export async function openInvoice(o: Order): Promise<{ url: string; opened: boolean }> {
  const blob = await apiBlob(`/api/orders/${o._id}/invoice.pdf`);
  if (blob.type !== 'application/pdf') {
    throw new Error('The server did not return a PDF');
  }
  const url = URL.createObjectURL(blob);
  const win = window.open(url, '_blank', 'noopener');
  if (win) window.setTimeout(() => URL.revokeObjectURL(url), 60000);
  else URL.revokeObjectURL(url);
  return { url, opened: !!win };
}
