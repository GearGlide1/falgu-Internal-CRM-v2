// A stand-in for the real Express API, for local development and screenshots.
// It answers the same routes with the same shapes; it is never imported or shipped.
import http from 'node:http';
import { createRequire } from 'node:module';

const require = createRequire(new URL('../server/package.json', import.meta.url));
const PDFDocument = require('pdfkit');

const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
const makeToken = () => Array.from({ length: 10 }, () => ALPHABET[Math.floor(Math.random() * ALPHABET.length)]).join('');

const users = [
  { id: 'u-9876543210', name: 'Sanjay Kumar', phone: '9876543210', email: '', team: 'sales', active: true, password: '9876543210@falgus', lastLoginAt: '2026-12-29T08:00:00+05:30', createdAt: '2026-10-01T10:00:00+05:30' },
  { id: 'u-9123456780', name: 'Ramesh Prasad', phone: '9123456780', email: '', team: 'ops', active: true, password: '9123456780@falgus', lastLoginAt: '2026-12-29T06:20:00+05:30', createdAt: '2026-10-01T10:00:00+05:30' },
  { id: 'u-8527290989', name: 'Falgu Admin', phone: '8527290989', email: 'admin@falgus.com', team: 'admin', active: true, password: '8527290989@falgus.com', lastLoginAt: '2026-12-29T09:00:00+05:30', createdAt: '2026-09-01T09:00:00+05:30' }
];
const stripUser = (u) => ({ id: u.id, name: u.name, phone: u.phone, email: u.email || undefined, team: u.team, active: u.active, lastLoginAt: u.lastLoginAt, createdAt: u.createdAt });
const who = (u) => ({ id: u.id, name: u.name, team: u.team });

const sales = who(users[0]);
const ops = who(users[1]);
const farmerObj = (name, village, mobile, district = 'Gaya') => ({ mobile, name, village, district });
let orderSeq = 42;
let invSeq = 38;

const mkOrder = (o) => ({
  _id: 'o' + o.no, orderNo: `FAL-2026-${String(o.no).padStart(5, '0')}`, farmer: o.farmer,
  kg: o.kg, originalKg: o.originalKg ?? o.kg, kgLoaded: o.kgLoaded ?? 0, rate: o.rate ?? 12, amount: o.amount,
  paid: o.paid ?? 0, refunded: 0, due: o.amount - (o.paid ?? 0),
  pickupDate: o.pickupDate, note: o.note || '', status: o.status, token: o.token || null,
  vehicle: o.vehicle || { number: '', driverName: '', driverPhone: '', type: '' },
  createdAt: o.createdAt, createdBy: o.createdBy || sales,
  approvedAt: o.approvedAt || null, approvedBy: o.approvedAt ? ops : null,
  pickedAt: o.pickedAt || null, pickedBy: o.pickedAt ? ops : null,
  rejectReason: o.rejectReason || '', cancelReason: o.cancelReason || '',
  dueAtPickup: o.dueAtPickup ?? undefined, creditNote: o.creditNote || '',
  editedAt: o.editedAt || null, invoice: o.invoice || null
});

const orders = [
  mkOrder({ no: 41, farmer: farmerObj('Sunita Devi', 'Belaganj', '9812345670'), kg: 2500, amount: 30000, pickupDate: '2026-12-31',
    status: 'requested', note: 'Wants it before the new year.', createdAt: '2026-12-29T08:12:00+05:30' }),
  mkOrder({ no: 40, farmer: farmerObj('Ramdev Yadav', 'Sherghati', '9823456781'), kg: 1000, originalKg: 1200, amount: 12000, paid: 6000, pickupDate: '2026-12-30',
    status: 'approved', token: 'K7M2QX9A1B', createdAt: '2026-12-28T10:05:00+05:30', approvedAt: '2026-12-28T16:40:00+05:30',
    editedAt: '2026-12-28T17:15:00+05:30',
    vehicle: { number: 'BR 02 AB 1234', driverName: 'Mahesh Kumar', driverPhone: '9934567812', type: 'Tractor-trolley' }, note: 'Call before loading.' }),
  mkOrder({ no: 39, farmer: farmerObj('Meena Kumari', 'Wazirganj', '9834567892'), kg: 5000, amount: 60000, paid: 60000, pickupDate: '2026-12-30',
    status: 'approved', token: 'P4TR9X2C7D', createdAt: '2026-12-28T09:20:00+05:30', approvedAt: '2026-12-28T11:15:00+05:30' }),
  mkOrder({ no: 38, farmer: farmerObj('Ajay Singh', 'Bodh Gaya', '9845678903'), kg: 800, kgLoaded: 800, amount: 9600, paid: 9600,
    pickupDate: '2026-12-29', status: 'picked', token: 'W2NH7K4E8F', createdAt: '2026-12-27T12:00:00+05:30',
    approvedAt: '2026-12-27T18:00:00+05:30', pickedAt: '2026-12-29T07:45:00+05:30',
    vehicle: { number: 'BR 02 CD 8891', driverName: 'Ravi Paswan', driverPhone: '9912345678', type: 'Pickup van' },
    invoice: { number: 'FAL/INV/0038', issuedAt: '2026-12-29T07:45:00+05:30', revisedAt: null, emailedAt: '2026-12-29T07:46:00+05:30', emailedTo: 'accounts@falgus.in' } }),
  mkOrder({ no: 37, farmer: farmerObj('Lakshmi Devi', 'Tekari', '9856789014'), kg: 1500, kgLoaded: 1500, amount: 18000, paid: 9000,
    pickupDate: '2026-12-29', status: 'picked', token: 'M8YX3D6G5H', createdAt: '2026-12-26T15:30:00+05:30',
    approvedAt: '2026-12-27T09:10:00+05:30', pickedAt: '2026-12-29T06:30:00+05:30', dueAtPickup: 9000, creditNote: 'Will pay later',
    vehicle: { number: 'BR 02 EF 4410', driverName: 'Suresh Manjhi', driverPhone: '9923456789', type: 'Truck' },
    invoice: { number: 'FAL/INV/0037', issuedAt: '2026-12-29T06:30:00+05:30', revisedAt: null, emailedAt: null, emailedTo: '' } }),
  mkOrder({ no: 36, farmer: farmerObj('Ramesh Prasad', 'Belaganj', '9867890125'), kg: 1200, amount: 14400, pickupDate: '2026-12-28',
    status: 'rejected', rejectReason: 'No stock this week', createdAt: '2026-12-26T11:00:00+05:30' }),
  mkOrder({ no: 35, farmer: farmerObj('Sita Devi', 'Sherghati', '9878901236'), kg: 3000, amount: 36000, pickupDate: '2026-12-27',
    status: 'cancelled', cancelReason: 'Farmer asked to wait', createdAt: '2026-12-25T14:20:00+05:30' }),
  mkOrder({ no: 34, farmer: farmerObj('Sunita Devi', 'Belaganj', '9812345670'), kg: 2000, kgLoaded: 2000, amount: 24000, paid: 24000,
    pickupDate: '2026-11-22', status: 'picked', token: 'Q9LM2B7J3K', createdAt: '2026-11-20T10:00:00+05:30',
    approvedAt: '2026-11-21T09:00:00+05:30', pickedAt: '2026-11-22T14:10:00+05:30',
    vehicle: { number: 'BR 02 GH 2211', driverName: 'Vinod Rai', driverPhone: '9801122334' },
    invoice: { number: 'FAL/INV/0034', issuedAt: '2026-11-22T14:10:00+05:30', revisedAt: null, emailedAt: '2026-11-22T14:11:00+05:30', emailedTo: 'accounts@falgus.in' } })
];

const payments = [
  { _id: 'p1', orderId: 'o40', orderNo: 'FAL-2026-00040', kind: 'pay', amount: 6000, mode: 'UPI', ref: 'UTR 4412 8891', note: '', stage: 'before_pickup', at: '2026-12-28T17:05:00+05:30', by: ops, status: 'verified' },
  { _id: 'p2', orderId: 'o39', orderNo: 'FAL-2026-00039', kind: 'pay', amount: 60000, mode: 'Bank', ref: 'NEFT 7781', note: '', stage: 'before_pickup', at: '2026-12-28T12:00:00+05:30', by: ops, status: 'verified' },
  { _id: 'p3', orderId: 'o38', orderNo: 'FAL-2026-00038', kind: 'pay', amount: 9600, mode: 'Cash', ref: '', note: '', stage: 'at_pickup', at: '2026-12-29T07:45:00+05:30', by: ops, status: 'verified' },
  { _id: 'p4', orderId: 'o37', orderNo: 'FAL-2026-00037', kind: 'pay', amount: 9000, mode: 'UPI', ref: 'UTR 9902 1177', note: '', stage: 'before_pickup', at: '2026-12-28T18:20:00+05:30', by: ops, status: 'verified' },
  { _id: 'p5', orderId: 'o34', orderNo: 'FAL-2026-00034', kind: 'pay', amount: 24000, mode: 'Bank', ref: 'IMPS 3319', note: '', stage: 'before_pickup', at: '2026-11-21T16:00:00+05:30', by: ops, status: 'verified' }
];

const activity = [
  { _id: 'a1', at: '2026-12-29T08:12:00+05:30', by: sales, action: 'order', orderId: 'o41', orderNo: 'FAL-2026-00041', detail: '2,500 kg for Sunita Devi at ₹12/kg, pickup 2026-12-31' },
  { _id: 'a2', at: '2026-12-29T07:46:00+05:30', by: ops, action: 'picked', orderId: 'o38', orderNo: 'FAL-2026-00038', detail: '800 kg loaded (ordered 800), BR 02 CD 8891' },
  { _id: 'a3', at: '2026-12-29T06:30:00+05:30', by: ops, action: 'picked', orderId: 'o37', orderNo: 'FAL-2026-00037', detail: '1,500 kg loaded (ordered 1,500), BR 02 EF 4410, released on credit with ₹9,000 due' },
  { _id: 'a4', at: '2026-12-28T17:15:00+05:30', by: ops, action: 'edit', orderId: 'o40', orderNo: 'FAL-2026-00040', detail: 'Pickup date 2026-12-29 -> 2026-12-30' },
  { _id: 'a6', at: '2026-12-28T16:40:00+05:30', by: ops, action: 'approve', orderId: 'o40', orderNo: 'FAL-2026-00040', detail: 'Approved 1,000 kg · token K7M2QX5A · pickup 2026-12-29' },
  { _id: 'a7', at: '2026-12-28T11:15:00+05:30', by: ops, action: 'vehicle', orderId: 'o40', orderNo: 'FAL-2026-00040', detail: 'Assigned BR 02 AB 1234 (Tractor-trolley)' },
  { _id: 'a9', at: '2026-12-28T10:05:00+05:30', by: sales, action: 'order', orderId: 'o40', orderNo: 'FAL-2026-00040', detail: 'Requested 1,200 kg for Ramdev Yadav at ₹12/kg, pickup 2026-12-29' },
  { _id: 'a8', at: '2026-12-27T18:00:00+05:30', by: ops, action: 'approve', orderId: 'o38', orderNo: 'FAL-2026-00038', detail: 'token W2NH7K3C, pickup 2026-12-29' }
];

const seenMobiles = new Set();
const farmers = [];
for (const o of orders) {
  if (seenMobiles.has(o.farmer.mobile)) continue;
  seenMobiles.add(o.farmer.mobile);
  farmers.push({ _id: 'f-' + o.farmer.mobile, mobile: o.farmer.mobile, name: o.farmer.name, village: o.farmer.village, district: o.farmer.district, createdBy: sales, createdAt: o.createdAt });
}

const settings = {
  pricePerKg: 12, minKg: 100, maxKg: 15000, gstPct: 0,
  bizName: "Falgu's", legalName: 'Swadesh Agro Solution Private Limited',
  address: 'Belaganj, Gaya, Bihar 804403', phone: '8527290989', gstin: '',
  payNote: 'UPI falgu@upi', orderPrefix: 'FAL', invoicePrefix: 'FAL/INV/', invoiceEmail: 'accounts@falgus.in'
};

const addAct = (by, action, order, detail) => {
  activity.unshift({
    _id: 'a' + Date.now() + Math.floor(Math.random() * 1000),
    at: new Date().toISOString(), by, action,
    orderId: order?._id || null, orderNo: order?.orderNo || null, detail
  });
};

const ymdInIst = (d) => {
  if (!d) return '';
  if (/^\d{4}-\d{2}-\d{2}$/.test(d)) return d;
  return new Date(d).toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
};
const inRange = (d, from, to) => {
  const s = ymdInIst(d);
  if (!s) return false;
  if (from && s < from) return false;
  if (to && s > to) return false;
  return true;
};

const send = (res, code, body) => {
  res.writeHead(code, {
    'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'content-type,authorization,ngrok-skip-browser-warning', 'Access-Control-Allow-Methods': 'GET,POST,PATCH,PUT,OPTIONS'
  });
  res.end(JSON.stringify(body));
};
const readBody = (req) => new Promise(r => { let b = ''; req.on('data', c => b += c); req.on('end', () => { try { r(b ? JSON.parse(b) : {}); } catch { r({}); } }); });

const PORT = Number(process.env.PORT || 8080);

const makePdf = (o) => new Promise((resolve, reject) => {
  const doc = new PDFDocument({ size: 'A4', margin: 40 });
  const chunks = [];
  doc.on('data', chunk => chunks.push(chunk));
  doc.on('end', () => resolve(Buffer.concat(chunks)));
  doc.on('error', reject);

  const net = (o.paid || 0) - (o.refunded || 0);
  const outstanding = Math.max(0, (o.amount || 0) - net);
  doc.rect(0, 0, doc.page.width, 8).fill('#1F79C1');
  doc.fillColor('#1F2933').fontSize(16).text(settings.legalName || "Swadesh Agro Solution Private Limited", 40, 34);
  doc.fontSize(9).fillColor('#52616D').text(settings.address || '', 40, 58);
  doc.fontSize(9).text(settings.phone ? `Phone: +${settings.phone}` : '', 40, 72);
  doc.fontSize(22).fillColor('#1F79C1').text('Bill', 450, 34);

  doc.fillColor('#52616D').fontSize(9);
  doc.text('Bill no.', 390, 62); doc.text('Bill date', 390, 80); doc.text('Order no.', 390, 98); doc.text('Pickup date', 390, 116);
  doc.fillColor('#1F2933');
  doc.text(o.invoice?.number || o.orderNo, 470, 62);
  doc.text(new Date(o.invoice?.issuedAt || o.pickedAt || o.approvedAt || o.createdAt).toLocaleDateString('en-IN'), 470, 80);
  doc.text(o.orderNo, 470, 98);
  doc.text(new Date(o.pickedAt || o.pickupDate).toLocaleDateString('en-IN'), 470, 116);

  doc.moveTo(40, 150).lineTo(555, 150).strokeColor('#1F79C1').lineWidth(2).stroke();
  doc.fillColor('#52616D').fontSize(9).text('Billed to', 40, 168);
  doc.fillColor('#1F2933').fontSize(13).text(o.farmer.name, 40, 184);
  doc.fontSize(9).fillColor('#52616D').text(`${o.farmer.village || ''}, ${o.farmer.district || ''}`, 40, 202);
  doc.text(`Mobile: +${o.farmer.mobile}`, 40, 216);

  doc.rect(40, 238, 515, 34).fill('#EEF4F8');
  doc.fillColor('#1F2933').fontSize(9).text('Item', 50, 249).text('Quantity', 300, 249).text('Rate (per bag)', 390, 249).text('Amount', 500, 249);
  const kg = o.kgLoaded || o.kg || 0;
  doc.fontSize(10).text('Compost (organic manure)', 50, 286);
  doc.text(`${Math.round(kg / 10)} bags (${kg.toLocaleString('en-IN')} kg)`, 300, 286);
  doc.text(`Rs ${(o.rate * 10).toLocaleString('en-IN')}`, 390, 286);
  doc.text(`Rs ${(o.amount || 0).toLocaleString('en-IN')}`, 500, 286);

  doc.moveTo(40, 318).lineTo(555, 318).strokeColor('#AFC0CB').stroke();
  doc.fillColor('#52616D').fontSize(9).text('In words', 40, 338);
  doc.fillColor('#1F2933').fontSize(11).text(`Rs ${(o.amount || 0).toLocaleString('en-IN')} Only`, 40, 354);
  doc.fontSize(12).text('Total', 390, 338).text(`Rs ${(o.amount || 0).toLocaleString('en-IN')}`, 470, 338);
  doc.fontSize(9).fillColor('#52616D').text('Advance received', 390, 362);
  doc.fillColor('#1F2933').text(`Rs ${net.toLocaleString('en-IN')}`, 470, 362);
  doc.fillColor('#1F79C1').fontSize(12).text('Outstanding', 390, 386).text(`Rs ${outstanding.toLocaleString('en-IN')}`, 470, 386);

  doc.moveTo(40, 420).lineTo(555, 420).strokeColor('#D9E1E6').stroke();
  doc.fillColor('#52616D').fontSize(8).text(`Computer-generated bill. ${settings.legalName || ''}`, 40, 430, { width: 515, align: 'center' });
  doc.end();
});

http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x');
  if (req.method === 'OPTIONS') return send(res, 204, {});
  if (url.pathname === '/api/health') return send(res, 200, { ok: true });

  const publicInvoiceMatch = /^\/api\/invoice\/([^/]+)\.pdf$/.exec(url.pathname);
  if (publicInvoiceMatch && req.method === 'GET') {
    const o = orders.find(x => x._id === publicInvoiceMatch[1]);
    if (!o || !o.invoice) {
      res.writeHead(404, { 'Content-Type': 'application/json' });
      return res.end(JSON.stringify({ error: { code: 'not_found', message: 'Bill not found' } }));
    }
    const pdf = await makePdf(o);
    res.writeHead(200, {
      'Content-Type': 'application/pdf',
      'Content-Disposition': `inline; filename="Bill-${o.invoice.number.replace(/[^A-Za-z0-9-]+/g, '-')}.pdf"`,
      'Cache-Control': 'no-store'
    });
    return res.end(pdf);
  }

  // Public gate check endpoint — updated contract per PRD decision 8
  const gateMatch = /^\/api\/gate\/([^/]+)$/.exec(url.pathname);
  if (gateMatch && req.method === 'GET') {
    const code = decodeURIComponent(gateMatch[1]).trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (code.length !== 10) return send(res, 400, { error: { code: 'invalid_token', message: 'Enter a valid 10-character token' } });
    const o = orders.find(x => (x.token || '').toUpperCase() === code);
    if (!o) return send(res, 200, { found: false });
    return send(res, 200, {
      found: true,
      check: {
        token: o.token, id: o._id, orderNo: o.orderNo, status: o.status,
        farmerName: o.farmer.name, village: o.farmer.village, mobile: o.farmer.mobile,
        pickupDate: o.pickupDate, vehicleNo: o.vehicle?.number || '',
        driverName: o.vehicle?.driverName || '', driverPhone: o.vehicle?.driverPhone || '',
        pickedAt: o.pickedAt || null
      }
    });
  }

  // Login accepts 10-digit mobile or email
  if (url.pathname === '/api/auth/login' && req.method === 'POST') {
    const b = await readBody(req);
    const rawId = String(b.email || b.phone || '').trim();
    const isEmail = rawId.includes('@');
    const u = isEmail
      ? users.find(x => x.email && x.email.toLowerCase() === rawId.toLowerCase())
      : users.find(x => x.phone === rawId.replace(/\D/g, '').slice(-10));
    if (!u || !u.active || b.password !== u.password) {
      return send(res, 401, { error: { code: 'bad_password', message: 'Wrong login details or password' } });
    }
    u.lastLoginAt = new Date().toISOString();
    return send(res, 200, { token: 'mock-' + u.id, user: stripUser(u) });
  }

  const tok = (req.headers.authorization || '').replace(/^Bearer mock-/, '');
  const u = users.find(x => x.id === tok && x.active);
  if (!u) return send(res, 401, { error: { code: 'unauthorized', message: 'Sign in again' } });
  const me = stripUser(u);
  const meWho = who(u);

  if (url.pathname === '/api/me') return send(res, 200, me);

  const authenticatedInvoiceMatch = /^\/api\/orders\/([^/]+)\/invoice\.pdf$/.exec(url.pathname);
  if (authenticatedInvoiceMatch && req.method === 'GET') {
    const o = orders.find(x => x._id === authenticatedInvoiceMatch[1]);
    if (!o || !o.invoice) {
      return send(res, 404, { error: { code: 'no_invoice', message: 'Bill not found' } });
    }
    const pdf = await makePdf(o);
    res.writeHead(200, {
      'Content-Type': 'application/pdf',
      'Content-Disposition': `inline; filename="Bill-${o.invoice.number.replace(/[^A-Za-z0-9-]+/g, '-')}.pdf"`,
      'Cache-Control': 'no-store'
    });
    return res.end(pdf);
  }

  if (url.pathname === '/api/bootstrap') {
    const today = '2026-12-29';
    const visOrders = me.team === 'sales'
      ? orders.filter(o => o.createdBy.id === me.id)
      : me.team === 'ops'
        ? orders.filter(o => o.status === 'requested' || o.status === 'approved' || (o.status === 'picked' && (o.due > 0.001 || ymdInIst(o.pickedAt) === today)))
        : orders;
    const visOrderIds = new Set(visOrders.map(o => o._id));
    const visPayments = payments.filter(p => visOrderIds.has(p.orderId));
    const out = {
      user: me, settings, today, mailReady: true,
      orders: visOrders, payments: visPayments,
      farmers: me.team === 'ops' ? [] : farmers
    };
    if (me.team === 'admin') {
      out.users = users.map(stripUser);
      out.activity = activity;
    } else if (me.team === 'ops') {
      out.activity = activity.filter(a => !a.orderId || visOrderIds.has(a.orderId));
    }
    return send(res, 200, out);
  }

  if (url.pathname === '/api/farmers' && req.method === 'POST') {
    if (me.team === 'ops') return send(res, 403, { error: { code: 'forbidden', message: 'Forbidden' } });
    const b = await readBody(req);
    const mobile = String(b.mobile || '').replace(/\D/g, '').slice(-10);
    if (mobile.length !== 10) return send(res, 400, { error: { code: 'bad_mobile', message: 'Enter a 10-digit mobile number' } });
    const existing = farmers.find(f => f.mobile === mobile);
    if (existing) return send(res, 200, { farmer: existing, existed: true });
    const f = { _id: 'f-' + mobile, mobile, name: String(b.name || '').trim(), village: String(b.village || '').trim(), district: String(b.district || '').trim(), createdBy: meWho, createdAt: new Date().toISOString() };
    farmers.unshift(f);
    addAct(meWho, 'farmer_new', null, `${f.name} (${f.mobile})`);
    return send(res, 201, { farmer: f, existed: false });
  }

  if (url.pathname === '/api/orders' && req.method === 'POST') {
    if (me.team === 'ops') return send(res, 403, { error: { code: 'forbidden', message: 'Forbidden' } });
    const b = await readBody(req);
    if (!(settings.pricePerKg > 0)) return send(res, 400, { error: { code: 'no_price', message: 'Price per kg is not set' } });
    const mobile = String(b.mobile || '').replace(/\D/g, '').slice(-10);
    const f = farmers.find(x => x.mobile === mobile);
    if (!f) return send(res, 400, { error: { code: 'no_farmer', message: 'Farmer not found' } });
    const kg = Number(b.kg);
    if (!(kg >= settings.minKg && kg <= settings.maxKg)) return send(res, 400, { error: { code: 'bad_kg', message: `Weight must be between ${settings.minKg} and ${settings.maxKg} kg` } });
    const no = orderSeq++;
    const o = mkOrder({
      no, farmer: { mobile: f.mobile, name: f.name, village: f.village, district: f.district },
      kg, rate: settings.pricePerKg, amount: Math.round(kg * settings.pricePerKg * 100) / 100,
      pickupDate: String(b.pickupDate || '2026-12-30'), note: String(b.note || ''),
      status: 'requested', createdAt: new Date().toISOString(), createdBy: meWho
    });
    orders.unshift(o);
    addAct(meWho, 'order', o, `${kg.toLocaleString('en-IN')} kg for ${f.name} at Rs ${settings.pricePerKg}/kg, pickup ${o.pickupDate}`);
    return send(res, 201, { order: o });
  }

  const patchOrder = /^\/api\/orders\/([^/]+)$/.exec(url.pathname);
  if (patchOrder && req.method === 'PATCH') {
    const o = orders.find(x => x._id === patchOrder[1]);
    if (!o) return send(res, 404, { error: { code: 'not_found', message: 'Order not found' } });
    if (o.status === 'rejected' || o.status === 'cancelled') return send(res, 409, { error: { code: 'closed', message: 'Cannot edit a closed order' } });
    const b = await readBody(req);
    const changes = [];
    if (b.kg !== undefined && Number(b.kg) !== o.kg) { changes.push(`kg ${o.kg} -> ${b.kg}`); o.kg = Number(b.kg); if (o.status === 'picked') o.kgLoaded = Number(b.kg); }
    if (b.rate !== undefined && Number(b.rate) !== o.rate) { changes.push(`rate ${o.rate} -> ${b.rate}`); o.rate = Number(b.rate); }
    if (b.pickupDate && b.pickupDate !== o.pickupDate) { changes.push(`date ${o.pickupDate} -> ${b.pickupDate}`); o.pickupDate = b.pickupDate; }
    if (b.note !== undefined && b.note !== o.note) { changes.push('note updated'); o.note = String(b.note); }
    const effKg = o.status === 'picked' ? (o.kgLoaded || o.kg) : o.kg;
    o.amount = Math.round(effKg * o.rate * 100) / 100;
    o.due = Math.round((o.amount - o.paid + o.refunded) * 100) / 100;
    o.editedAt = new Date().toISOString();
    if (o.status === 'picked' && o.invoice) o.invoice.revisedAt = o.editedAt;
    addAct(meWho, 'edit', o, changes.join(', ') || 'edited');
    return send(res, 200, { order: o });
  }

  const paymentReview = /^\/api\/payments\/([^/]+)\/review$/.exec(url.pathname);
  if (paymentReview && req.method === 'POST') {
    if (me.team !== 'ops') return send(res, 403, { error: { code: 'forbidden', message: 'Only Operations can review payments' } });
    const p = payments.find(x => x._id === paymentReview[1]);
    if (!p) return send(res, 404, { error: { code: 'not_found', message: 'Payment not found' } });
    const b = await readBody(req);
    const decision = b.decision === 'rejected' ? 'rejected' : 'verified';
    p.status = decision;
    p.reviewedAt = new Date().toISOString();
    p.reviewedBy = meWho;
    const o = orders.find(x => x._id === p.orderId);
    if (decision === 'verified' && o) {
      o.paid = Math.round((o.paid + p.amount) * 100) / 100;
      o.due = Math.round((o.amount - o.paid + o.refunded) * 100) / 100;
      addAct(meWho, 'payment', o, `Rs ${p.amount.toLocaleString('en-IN')} ${p.mode} verified`);
    } else if (o) {
      addAct(meWho, 'payment', o, `Rs ${p.amount.toLocaleString('en-IN')} ${p.mode} rejected`);
    }
    return send(res, 200, { payment: p, order: o });
  }

  const m = /^\/api\/orders\/([^/]+)\/(approve|reject|vehicle|payments|cancel|pickup|invoice-link|invoice\/email)$/.exec(url.pathname);
  if (m && req.method === 'POST') {
    const o = orders.find(x => x._id === m[1]);
    if (!o) return send(res, 404, { error: { code: 'not_found', message: 'Order not found' } });
    const b = await readBody(req);
    if (m[2] === 'approve') {
      if (o.status !== 'requested') return send(res, 409, { error: { code: 'bad_state', message: 'Order is no longer pending' } });
        if (b.kg !== undefined) {
          const approvedKg = Number(b.kg);
          if (!(approvedKg >= settings.minKg && approvedKg <= settings.maxKg)) return send(res, 400, { error: { code: 'bad_kg', message: `Weight must be between ${settings.minKg} and ${settings.maxKg} kg` } });
          o.kg = approvedKg;
          o.amount = Math.round(approvedKg * o.rate * 100) / 100;
          o.due = Math.round((o.amount - o.paid + o.refunded) * 100) / 100;
        }
      o.status = 'approved'; o.approvedAt = new Date().toISOString(); o.approvedBy = meWho;
      o.token = o.token || makeToken();
      if (b.pickupDate) o.pickupDate = b.pickupDate;
      if (!o.invoice) {
        o.invoice = {
          number: `${settings.invoicePrefix}${String(++invSeq).padStart(4, '0')}`,
          issuedAt: o.approvedAt,
          revisedAt: null,
          emailedAt: null,
          emailedTo: ''
        };
      }
      addAct(meWho, 'approve', o, `token ${o.token}, pickup ${o.pickupDate}`);
    }
    if (m[2] === 'reject') {
      if (o.status !== 'requested') return send(res, 409, { error: { code: 'bad_state', message: 'Order is no longer pending' } });
      o.status = 'rejected'; o.rejectReason = String(b.reason || '');
      addAct(meWho, 'reject', o, o.rejectReason);
    }
    if (m[2] === 'cancel') {
      if (o.status !== 'requested' && o.status !== 'approved') return send(res, 409, { error: { code: 'bad_state', message: 'Cannot cancel this order' } });
      o.status = 'cancelled'; o.cancelReason = String(b.reason || '');
      addAct(meWho, 'cancel', o, o.cancelReason);
    }
    if (m[2] === 'vehicle') {
      o.vehicle = { number: String(b.number || '').trim(), driverName: String(b.driverName || '').trim(), driverPhone: String(b.driverPhone || '').trim() };
      addAct(meWho, 'vehicle', o, o.vehicle.number);
    }
    if (m[2] === 'payments') {
      const amount = Number(b.amount) || 0;
      const status = 'pending_review';
      payments.unshift({
        _id: 'p' + Date.now(), orderId: o._id, orderNo: o.orderNo, kind: 'pay', amount,
        mode: b.mode || 'UPI', ref: b.ref || '', note: b.note || '',
        stage: o.status === 'picked' ? 'after_pickup' : 'before_pickup',
        at: new Date().toISOString(), by: meWho, status,
        proofName: String(b.proofName || ''), proofUrl: String(b.proofUrl || '')
      });
      addAct(meWho, 'payment', o, `Rs ${amount.toLocaleString('en-IN')} ${b.mode || 'UPI'} · submitted for review`);
    }
    if (m[2] === 'pickup') {
      if (o.status !== 'approved') return send(res, 409, { error: { code: 'bad_state', message: 'Only approved orders can be picked up' } });
      const vehicleNo = String(b.vehicleNo || o.vehicle?.number || '').trim();
      if (!vehicleNo) return send(res, 400, { error: { code: 'no_vehicle', message: 'Vehicle number is required' } });
      const kgLoaded = Number(b.kgLoaded || o.kg);
      o.kgLoaded = kgLoaded;
      o.amount = Math.round(kgLoaded * o.rate * 100) / 100;
      o.due = Math.round((o.amount - o.paid + o.refunded) * 100) / 100;
      o.vehicle = { ...(o.vehicle || { driverName: '', driverPhone: '' }), number: vehicleNo };
      o.status = 'picked'; o.pickedAt = new Date().toISOString(); o.pickedBy = meWho;
      o.dueAtPickup = Math.max(0, o.due); o.creditNote = String(b.creditNote || '');
      const invNo = `${settings.invoicePrefix}${String(++invSeq).padStart(4, '0')}`;
      o.invoice = { number: invNo, issuedAt: o.pickedAt, revisedAt: null, emailedAt: o.pickedAt, emailedTo: settings.invoiceEmail };
      addAct(meWho, 'picked', o, `${kgLoaded.toLocaleString('en-IN')} kg loaded, ${vehicleNo}${o.due > 0.001 ? `, credit: ${o.creditNote}` : ''}`);
    }
    if (m[2] === 'invoice-link') {
      const base = `http://${req.headers.host || `127.0.0.1:${PORT}`}`;
      return send(res, 200, { url: `${base}/api/invoice/${o._id}.pdf?sig=mock`, fileName: `Bill-${(o.invoice?.number || o.orderNo).replace(/[^A-Za-z0-9-]+/g, '-')}.pdf` });
    }
    if (m[2] === 'invoice/email') { if (o.invoice) { o.invoice.emailedAt = new Date().toISOString(); o.invoice.emailedTo = settings.invoiceEmail; } return send(res, 200, { sent: true, to: settings.invoiceEmail }); }
    return send(res, 200, { order: o });
  }

  if (url.pathname === '/api/settings' && req.method === 'GET') return send(res, 200, settings);
  if (url.pathname === '/api/settings' && req.method === 'PUT') {
    if (me.team !== 'admin') return send(res, 403, { error: { code: 'forbidden', message: 'Admin only' } });
    const b = await readBody(req);
    const oldPrice = settings.pricePerKg;
    Object.assign(settings, b);
    if (b.pricePerKg !== undefined && Number(b.pricePerKg) !== oldPrice) addAct(meWho, 'price', null, `Rs ${oldPrice} -> Rs ${b.pricePerKg}/kg`);
    else addAct(meWho, 'settings', null, 'Settings updated');
    return send(res, 200, settings);
  }

  if (url.pathname === '/api/users' && req.method === 'GET') {
    if (me.team !== 'admin') return send(res, 403, { error: { code: 'forbidden', message: 'Admin only' } });
    return send(res, 200, { users: users.map(stripUser) });
  }
  if (url.pathname === '/api/users' && req.method === 'POST') {
    if (me.team !== 'admin') return send(res, 403, { error: { code: 'forbidden', message: 'Admin only' } });
    const b = await readBody(req);
    const phone = String(b.phone || '').replace(/\D/g, '').slice(-10);
    if (phone.length !== 10) return send(res, 400, { error: { code: 'bad_phone', message: 'Enter a 10-digit mobile number' } });
    if (users.some(x => x.phone === phone)) return send(res, 409, { error: { code: 'exists', message: 'Mobile already registered' } });
    const password = `${phone}@falgus`;
    const newUser = { id: 'u-' + phone, name: String(b.name || '').trim(), phone, email: '', team: b.team || 'sales', active: true, password, lastLoginAt: null, createdAt: new Date().toISOString() };
    users.push(newUser);
    addAct(meWho, 'user_new', null, `${newUser.name} (${newUser.team})`);
    return send(res, 201, { user: stripUser(newUser), password });
  }
  const um = /^\/api\/users\/([^/]+)\/(reset-password|active)$/.exec(url.pathname);
  if (um && req.method === 'POST') {
    if (me.team !== 'admin') return send(res, 403, { error: { code: 'forbidden', message: 'Admin only' } });
    const target = users.find(x => x.id === um[1]);
    if (!target) return send(res, 404, { error: { code: 'not_found', message: 'User not found' } });
    if (target.id === me.id) return send(res, 400, { error: { code: 'self', message: 'Cannot change your own login' } });
    const b = await readBody(req);
    if (um[2] === 'reset-password') {
      const password = `${target.phone}@${Math.floor(1000 + Math.random() * 9000)}`;
      target.password = password;
      addAct(meWho, 'user_reset', null, target.name);
      return send(res, 200, { password });
    }
    target.active = !!b.active;
    addAct(meWho, target.active ? 'user_on' : 'user_off', null, target.name);
    return send(res, 200, { user: stripUser(target) });
  }

  if (url.pathname === '/api/reports' && req.method === 'GET') {
    if (me.team !== 'admin') return send(res, 403, { error: { code: 'forbidden', message: 'Admin only' } });
    const from = url.searchParams.get('from') || '';
    const to = url.searchParams.get('to') || '';
    const salesMap = new Map();
    const opsMap = new Map();
    const getS = (p) => {
      if (!salesMap.has(p.id)) salesMap.set(p.id, { id: p.id, name: p.name, orders: 0, picked: 0, kg: 0, sales: 0, collected: 0, due: 0 });
      return salesMap.get(p.id);
    };
    const getO = (p) => {
      if (!opsMap.has(p.id)) opsMap.set(p.id, { id: p.id, name: p.name, approved: 0, rejected: 0, picked: 0, kgLoaded: 0, collected: 0 });
      return opsMap.get(p.id);
    };
    for (const o of orders) {
      if (inRange(o.createdAt, from, to)) {
        const s = getS(o.createdBy);
        s.orders += 1;
        if (o.status === 'picked') {
          s.picked += 1;
          s.kg += o.kgLoaded || o.kg;
          s.sales += o.amount;
          s.collected += o.paid - o.refunded;
          s.due += Math.max(0, o.due);
        }
      }
      if (o.approvedBy && o.approvedAt && inRange(o.approvedAt, from, to)) getO(o.approvedBy).approved += 1;
      if (o.pickedBy && o.pickedAt && inRange(o.pickedAt, from, to)) {
        const r = getO(o.pickedBy);
        r.picked += 1;
        r.kgLoaded += o.kgLoaded || o.kg;
      }
    }
    for (const p of payments) {
      if (inRange(p.at, from, to)) getO(p.by).collected += p.kind === 'refund' ? -p.amount : p.amount;
    }
    return send(res, 200, { from, to, sales: [...salesMap.values()], ops: [...opsMap.values()] });
  }

  send(res, 404, { error: { code: 'not_found', message: 'Not found' } });
}).listen(PORT, '0.0.0.0', () => console.log(`mock API listening on http://0.0.0.0:${PORT} (LAN/tunnel-ready)`));
