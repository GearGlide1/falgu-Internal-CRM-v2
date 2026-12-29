'use strict';
// One settings document (_id "app"): price, order limits, invoice details.
const { bad, cleanText, cleanEmails } = require('./util');

const DEFAULTS = {
  pricePerKg: 0,          // rupees per kg; 0 = not set yet, orders are blocked
  minKg: 100, maxKg: 15000,
  gstPct: 0,              // GST included in the price, shown on the invoice when above 0
  bizName: "Falgu's", legalName: 'Swadesh Agro Solution Private Limited',
  address: '', phone: '', gstin: '',
  payNote: '',            // how farmers pay (UPI ID, bank), shown on screen
  orderPrefix: 'FAL', invoicePrefix: 'FAL/INV/',
  invoiceEmail: process.env.INVOICE_EMAIL_DEFAULT || ''   // every invoice is emailed here (comma for more)
};
const NUMBERS = ['pricePerKg', 'minKg', 'maxKg', 'gstPct'];
const EDITABLE = Object.keys(DEFAULTS);

async function readSettings(c) {
  const doc = await c.settings.findOne({ _id: 'app' });
  const out = { ...DEFAULTS, ...(doc || {}) };
  delete out._id;
  return out;
}

// Returns {settings, changes} after checking every value.
async function saveSettings(c, input) {
  const cur = await readSettings(c);
  const changes = {};
  for (const k of EDITABLE) {
    if (!(k in input)) continue;
    let v = input[k];
    if (NUMBERS.includes(k)) {
      v = Number(v);
      if (!isFinite(v) || v < 0) throw bad('bad_number', `${k} must be a number of 0 or more`);
      if ((k === 'minKg' || k === 'maxKg') && v <= 0) throw bad('bad_number', `${k} must be above 0`);
      if (k === 'gstPct' && v > 28) throw bad('bad_number', 'GST % looks too high');
    } else {
      v = cleanText(v, ['address', 'payNote', 'invoiceEmail'].includes(k) ? 300 : 80);
      if (k === 'invoiceEmail') v = cleanEmails(v);
    }
    if (v !== cur[k]) changes[k] = v;
  }
  const minK = changes.minKg ?? cur.minKg, maxK = changes.maxKg ?? cur.maxKg;
  if (minK > maxK) throw bad('bad_number', 'Minimum kg is more than maximum');
  if (Object.keys(changes).length) await c.settings.updateOne({ _id: 'app' }, { $set: changes }, { upsert: true });
  return { settings: { ...cur, ...changes }, changes, before: cur };
}

module.exports = { DEFAULTS, readSettings, saveSettings };
