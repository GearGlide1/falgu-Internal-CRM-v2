'use strict';
// Small helpers shared by the routes.

class ApiError extends Error {
  constructor(status, code, message) { super(message || code); this.status = status; this.code = code; }
}
const bad = (code, message) => new ApiError(400, code, message);
const forbidden = (message = "Your login can't do this") => new ApiError(403, 'not_allowed', message);
const notFound = (message = 'Not found') => new ApiError(404, 'not_found', message);

const TZ = process.env.APP_TZ || 'Asia/Kolkata';

// YYYY-MM-DD in the business time zone.
function ymd(date = new Date()) {
  const p = new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(date);
  const g = t => p.find(x => x.type === t).value;
  return `${g('year')}-${g('month')}-${g('day')}`;
}
const today = () => ymd(new Date());
// The moment today started in the business time zone, as a Date.
function startOfToday() {
  const now = new Date();
  const local = new Date(now.toLocaleString('en-US', { timeZone: TZ }));
  const offsetMs = local.getTime() - now.getTime();
  const d = new Date(local); d.setHours(0, 0, 0, 0);
  return new Date(d.getTime() - offsetMs);
}

const round2 = n => Math.round(Number(n) * 100) / 100;
const pad = (n, w) => String(n).padStart(w, '0');
const cleanText = (v, max = 120) => String(v == null ? '' : v).replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max);
const cleanMobile = v => String(v || '').replace(/\D/g, '').slice(-10);
const isMobile = m => /^[6-9]\d{9}$/.test(m);
const cleanKg = v => { const n = Math.round(Number(v) * 100) / 100; return isFinite(n) && n > 0 && n < 1e7 ? n : 0; };
const cleanDate = v => { const s = String(v || '').trim(); return /^\d{4}-\d{2}-\d{2}$/.test(s) ? s : ''; };
const cleanVehicle = v => cleanText(v, 20).toUpperCase().replace(/\s+/g, '');
function cleanEmails(v) {
  const list = String(v || '').split(/[,;\s]+/).filter(Boolean);
  list.forEach(e => { if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e)) throw bad('bad_email', 'Check the invoice email: ' + e); });
  if (list.length > 5) throw bad('bad_email', 'Up to 5 invoice emails');
  return list.join(', ');
}
// Rejects a body that carries a key this route does not accept (400 bad_field), and a body that
// is not a plain object. Every write route names its exact fields here.
function only(body, fields) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) throw bad('bad_field', 'Send a JSON object');
  const ok = new Set(fields);
  const extra = Object.keys(body).filter(k => !ok.has(k));
  if (extra.length) throw bad('bad_field', `Unknown field: ${extra[0]}`);
  return body;
}

// Ids are ObjectId hex strings, so they sort by time and read the same in the app and the database.
const newId = () => new (require('mongodb').ObjectId)().toHexString();

module.exports = { ApiError, bad, forbidden, notFound, only, TZ, ymd, today, startOfToday, round2, pad, cleanText, cleanMobile, isMobile, cleanKg, cleanDate, cleanVehicle, cleanEmails, newId };
