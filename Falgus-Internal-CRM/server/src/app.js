'use strict';
// The HTTP API. Every route checks the login and the team on the server; the app only hides
// buttons, it never decides who may do what.
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const jwt = require('jsonwebtoken');
const { cols } = require('./db');
const U = require('./util');
const A = require('./auth');
const O = require('./orders');
const { readSettings, saveSettings } = require('./settings');
const { invoicePdf, invoiceFileName } = require('./invoice');
const { sendInvoiceMail, mailReady } = require('./mail');

const wrap = fn => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

function createApp(db, opts = {}) {
  const c = cols(db);
  const app = express();
  app.set('trust proxy', 1);
  app.use(helmet());
  // Fail closed: only the exact origins listed may call this API. No wildcard, no reflected origin.
  // In development, an empty list falls back to the Vite dev server only.
  const listed = (process.env.CORS_ORIGINS || '').split(',').map(s => s.trim()).filter(Boolean);
  const origins = listed.length
    ? listed
    : process.env.NODE_ENV === 'production'
      ? []
      : ['http://localhost:5173', 'http://127.0.0.1:5173'];
  app.use(cors({
    origin: (origin, cb) => cb(null, !origin || origins.includes(origin) ||
      (process.env.NODE_ENV !== 'production' && /^https:\/\/[^.]+\.inc\d+\.devtunnels\.ms$/.test(origin || ''))),
    credentials: false
  }));
  app.use(express.json({ limit: '200kb' }));
  const limiter = (max, windowMin) => opts.noRateLimit ? (q, r, n) => n() : rateLimit({ windowMs: windowMin * 60000, max, standardHeaders: true, legacyHeaders: false,
    handler: (req, res) => res.status(429).json({ error: { code: 'busy', message: 'Too many tries. Wait a little and try again.' } }) });

  // Background email of an invoice. Never blocks the response; failures show on the order.
  async function emailInvoice(orderId) {
    const s = await readSettings(c);
    const o = await c.orders.findOne({ _id: orderId });
    if (!o || !o.invoice || !s.invoiceEmail || !mailReady()) return { sent: false };
    const pays = await c.payments.find({ orderId }).sort({ at: 1 }).toArray();
    const pdf = await invoicePdf(o, pays, s);
    await sendInvoiceMail({ to: s.invoiceEmail, order: o, pdf, fileName: invoiceFileName(o), settings: s });
    await c.orders.updateOne({ _id: orderId }, { $set: { 'invoice.emailedAt': new Date(), 'invoice.emailedTo': s.invoiceEmail } });
    return { sent: true, to: s.invoiceEmail };
  }
  const emailLater = id => { if (!opts.noMail) setImmediate(() => emailInvoice(id).catch(e => console.error('invoice email failed', id, e.message))); };

  app.get('/api/health', (req, res) => res.json({ ok: true }));

  /* ---------- public ---------- */
  app.post('/api/auth/login', limiter(30, 15), wrap(async (req, res) => {
    U.only(req.body || {}, ['phone', 'loginId', 'password', 'team', 'email']);
    const raw = String(req.body.phone || req.body.loginId || req.body.email || '').trim();
    let user = null;
    if (raw.includes('@')) {
      // The old client form "98765xxxxx@falgus" is a phone number, not a password.
      if (/^\d+@falgus$/i.test(raw)) user = await c.users.findOne({ phone: U.cleanMobile(raw.replace(/@falgus$/i, '')) });
      else user = await c.users.findOne({ email: raw.toLowerCase() });
    } else {
      const phone = U.cleanMobile(raw);
      user = U.isMobile(phone) ? await c.users.findOne({ phone }) : null;
    }
    // A locked login is refused before bcrypt runs.
    const lockedUntil = user && user.lockedUntil ? new Date(user.lockedUntil) : null;
    if (lockedUntil && lockedUntil > new Date()) throw new U.ApiError(429, 'locked', 'Too many wrong tries. Wait 5 minutes.');
    const ok = await A.checkPassword(req.body.password, user ? user.passwordHash : A.DUMMY_HASH);
    if (!user || !user.active || !ok) {
      // The count lives on the login record, so it survives a restart and is shared by every instance.
      if (user) {
        const n = Number(user.failedLogins || 0) + 1;
        const set = n >= 5 ? { failedLogins: 0, lockedUntil: new Date(Date.now() + 5 * 60000) } : { failedLogins: n };
        await c.users.updateOne({ _id: user._id }, { $set: set });
      }
      throw new U.ApiError(401, 'bad_password', 'Wrong mobile number or password');
    }
    // The card picked on the first screen must match the login's team (an admin can use any).
    const want = req.body.team;
    if (want && user.team !== 'admin' && want !== user.team) throw U.bad('wrong_team', user.team === 'ops' ? 'This login is for the Ops team' : 'This login is for the Sales team');
    await c.users.updateOne({ _id: user._id }, { $set: { lastLoginAt: new Date(), failedLogins: 0, lockedUntil: null } });
    res.json({ token: A.signToken(user), user: A.publicUser(user) });
  }));

  // Gate check with no password: read-only, and only what the guard needs. No money, no quantity.
  app.get('/api/gate/:code', limiter(30, 1), wrap(async (req, res) => {
    const code = String(req.params.code || '').trim().toUpperCase();
    if (!/^[A-Z0-9]{10}$/.test(code)) throw U.bad('bad_code', 'Enter the 10-character token');
    const o = await c.orders.findOne({ token: code });
    if (!o) return res.json({ found: false });
    const v = o.vehicle || {};
    res.json({ found: true, check: {
      token: code, id: o._id, orderNo: o.orderNo, status: o.status,
      farmerName: o.farmer.name, village: o.farmer.village, mobile: o.farmer.mobile,
      pickupDate: o.pickupDate, vehicleNo: v.number || '', driverName: v.driverName || '', driverPhone: v.driverPhone || '',
      pickedAt: o.pickedAt
    } });
  }));

  // Invoice by link, for opening on a phone and for the farmer's WhatsApp message.
  // The link is signed for one order and works for 30 days; it shows only that invoice.
  app.get('/api/invoice/:id.pdf', limiter(120, 1), wrap(async (req, res) => {
    let p;
    try { p = jwt.verify(String(req.query.sig || ''), A.secret()); } catch { throw U.notFound('This invoice link has expired'); }
    if (p.inv !== req.params.id) throw U.notFound('Invoice not found');
    const o = await c.orders.findOne({ _id: req.params.id });
    if (!o || !o.invoice) throw U.notFound('Invoice not found');
    const pdf = await invoicePdf(o, await c.payments.find({ orderId: o._id }).sort({ at: 1 }).toArray(), await readSettings(c));
    res.set({ 'Content-Type': 'application/pdf', 'Content-Disposition': `inline; filename="${invoiceFileName(o)}"`, 'Cache-Control': 'no-store' }).send(pdf);
  }));

  /* ---------- logged in ---------- */
  app.use('/api', A.requireLogin(c));
  const me = req => req.user;

  app.get('/api/me', (req, res) => res.json({ user: A.publicUser(me(req)) }));

  // Everything this login may see, in one call. The app refreshes it after each change.
  app.get('/api/bootstrap', wrap(async (req, res) => {
    const u = me(req);
    const orders = await c.orders.find(O.visibleFilter(u)).sort({ createdAt: -1 }).limit(u.team === 'admin' ? 5000 : 2000).toArray();
    const ids = orders.map(o => o._id), mobiles = [...new Set(orders.map(o => o.farmer.mobile))];
    const out = {
      user: A.publicUser(u), settings: await readSettings(c), today: U.today(), mailReady: mailReady(), orders,
      payments: await c.payments.find(u.team === 'admin' ? {} : { orderId: { $in: ids } }).sort({ at: 1 }).toArray(),
      farmers: u.team === 'admin' || u.team === 'ops'
        ? await c.farmers.find({}).sort({ name: 1 }).toArray()
        : await c.farmers.find({ $or: [{ 'createdBy.id': u._id }, { mobile: { $in: mobiles } }] }).sort({ name: 1 }).toArray()
    };
    if (u.team === 'admin') {
      out.users = (await c.users.find({}).sort({ name: 1 }).toArray()).map(A.publicUser);
      out.activity = await c.activity.find({}).sort({ at: -1 }).limit(2000).toArray();
    } else if (u.team === 'ops') {
      out.activity = await c.activity.find({ orderId: { $in: ids } }).sort({ at: -1 }).limit(500).toArray();
    }
    res.json(out);
  }));

  /* farmers */
  app.post('/api/farmers', A.allow('sales', 'admin'), wrap(async (req, res) => {
    U.only(req.body || {}, ['mobile', 'name', 'village', 'district']);
    const mobile = U.cleanMobile(req.body.mobile), name = U.cleanText(req.body.name, 60);
    if (!U.isMobile(mobile)) throw U.bad('bad_mobile', 'Enter a valid 10-digit mobile number');
    if (!name) throw U.bad('bad_name', "Enter the farmer's name");
    const found = await c.farmers.findOne({ mobile });
    // Already registered by someone else: hand that record back so the order can go ahead.
    if (found) return res.json({ farmer: found, existed: true });
    const now = new Date();
    const farmer = { _id: U.newId(), mobile, name, village: U.cleanText(req.body.village, 60), district: U.cleanText(req.body.district, 60), createdAt: now, createdBy: A.who(me(req)), updatedAt: now };
    try { await c.farmers.insertOne(farmer); } catch (e) { if (e.code === 11000) return res.json({ farmer: await c.farmers.findOne({ mobile }), existed: true }); throw e; }
    await O.log(c, me(req), 'farmer_new', null, `${name} ${mobile}`);
    res.status(201).json({ farmer });
  }));
  app.patch('/api/farmers/:mobile', A.allow('admin'), wrap(async (req, res) => {
    U.only(req.body || {}, ['name', 'village', 'district']);
    const f = await c.farmers.findOne({ mobile: U.cleanMobile(req.params.mobile) });
    if (!f) throw U.notFound('Farmer not found');
    const set = { updatedAt: new Date(), updatedBy: A.who(me(req)) };
    if (req.body.name !== undefined) { set.name = U.cleanText(req.body.name, 60); if (!set.name) throw U.bad('bad_name', "Enter the farmer's name"); }
    if (req.body.village !== undefined) set.village = U.cleanText(req.body.village, 60);
    if (req.body.district !== undefined) set.district = U.cleanText(req.body.district, 60);
    await c.farmers.updateOne({ _id: f._id }, { $set: set });
    await O.log(c, me(req), 'farmer_update', null, `${set.name || f.name} ${f.mobile}`);
    res.json({ farmer: await c.farmers.findOne({ _id: f._id }) });
  }));

  /* orders */
  const one = (fn, teams, after) => [A.allow(...teams), wrap(async (req, res) => {
    const r = await fn(c, me(req), req.params.id, req.body || {});
    const order = r.order || r;
    if (after) after(order, r);
    res.json(r.order ? r : { order });
  })];
  app.post('/api/orders', A.allow('sales', 'admin'), wrap(async (req, res) => {
    U.only(req.body || {}, ['mobile', 'kg', 'pickupDate', 'note']);
    res.status(201).json({ order: await O.createOrder(c, me(req), req.body || {}) });
  }));
  const fields = f => (req, res, next) => { try { U.only(req.body || {}, f); next(); } catch (e) { next(e); } };
  app.patch('/api/orders/:id', fields(['kg', 'rate', 'pickupDate', 'note']), ...one(O.edit, ['ops'], (o, r) => { if (o.invoice && o.invoice.revisedAt && o.editedAt && +new Date(o.invoice.revisedAt) === +new Date(o.editedAt)) emailLater(o._id); }));
  app.post('/api/orders/:id/approve', fields(['pickupDate', 'kg', 'reason']), ...one(O.approve, ['ops']));
  app.post('/api/orders/:id/reject', fields(['reason']), ...one((c2, u, id, b) => O.close(c2, u, id, 'rejected', b), ['ops']));
  app.post('/api/orders/:id/cancel', fields(['reason']), ...one((c2, u, id, b) => O.close(c2, u, id, 'cancelled', b), ['sales', 'ops']));
  app.post('/api/orders/:id/vehicle', fields(['number', 'vehicleNo', 'driverName', 'driverPhone']), ...one(O.setVehicle, ['ops']));
  app.post('/api/orders/:id/payments', fields(['kind', 'amount', 'mode', 'ref', 'note', 'atGate', 'proofName']), ...one(O.addPayment, ['ops', 'admin']));
  app.post('/api/orders/:id/pickup', fields(['kgLoaded', 'vehicleNo', 'credit', 'creditNote']), ...one(O.markPicked, ['ops'], o => emailLater(o._id)));

  // Invoice PDF: download, WhatsApp share and email copy all use this file.
  app.get('/api/orders/:id/invoice.pdf', wrap(async (req, res) => {
    const o = await O.getOrderFor(c, req.params.id, me(req));
    if (!o.invoice) throw U.bad('no_invoice', 'The invoice is made at pickup');
    const pdf = await invoicePdf(o, await c.payments.find({ orderId: o._id }).sort({ at: 1 }).toArray(), await readSettings(c));
    res.set({ 'Content-Type': 'application/pdf', 'Content-Disposition': `inline; filename="${invoiceFileName(o)}"` }).send(pdf);
  }));
  app.post('/api/orders/:id/invoice-link', wrap(async (req, res) => {
    const o = await O.getOrderFor(c, req.params.id, me(req));
    if (!o.invoice) throw U.bad('no_invoice', 'The invoice is made at pickup');
    const sig = jwt.sign({ inv: o._id }, A.secret(), { expiresIn: '30d' });
    let configuredBase = String(process.env.PUBLIC_API_URL || '').trim();
    try {
      const u = new URL(configuredBase);
      if (u.hostname === 'example.com' || u.hostname.endsWith('.example.com')) configuredBase = '';
    } catch {
      configuredBase = '';
    }
    const base = (configuredBase || `${req.protocol}://${req.get('host')}`).replace(/\/$/, '');
    res.json({ url: `${base}/api/invoice/${o._id}.pdf?sig=${sig}`, fileName: invoiceFileName(o) });
  }));
  app.post('/api/orders/:id/invoice/email', A.allow('ops', 'admin'), wrap(async (req, res) => {
    const o = await O.getOrderFor(c, req.params.id, me(req));
    if (!o.invoice) throw U.bad('no_invoice', 'The invoice is made at pickup');
    if (!mailReady()) throw U.bad('no_mail', 'Email is not set up on the server');
    const r = await emailInvoice(o._id);
    res.json({ ...r, order: await c.orders.findOne({ _id: o._id }) });
  }));

  /* settings */
  app.get('/api/settings', wrap(async (req, res) => res.json({ settings: await readSettings(c) })));
  app.put('/api/settings', A.allow('admin'), wrap(async (req, res) => {
    U.only(req.body || {}, Object.keys(require('./settings').DEFAULTS));
    const r = await saveSettings(c, req.body || {});
    if ('pricePerKg' in r.changes) await O.log(c, me(req), 'price', null, `Rs ${r.before.pricePerKg} to Rs ${r.changes.pricePerKg} per kg`);
    if (Object.keys(r.changes).length) await O.log(c, me(req), 'settings', null, Object.keys(r.changes).join(', '));
    res.json({ settings: r.settings });
  }));

  /* team logins (admin) */
  app.get('/api/users', A.allow('admin'), wrap(async (req, res) => res.json({ users: (await c.users.find({}).sort({ name: 1 }).toArray()).map(A.publicUser) })));
  app.post('/api/users', A.allow('admin'), wrap(async (req, res) => {
    U.only(req.body || {}, ['name', 'phone', 'team', 'email']);
    const name = U.cleanText(req.body.name, 60), phone = U.cleanMobile(req.body.phone), team = req.body.team;
    if (!name) throw U.bad('bad_name', 'Enter the name');
    if (!U.isMobile(phone)) throw U.bad('bad_mobile', 'Enter a valid 10-digit mobile number');
    if (!['sales', 'ops', 'admin'].includes(team)) throw U.bad('bad_team', 'Choose Sales, Ops or Admin');
    if (await c.users.findOne({ phone })) throw new U.ApiError(409, 'user_exists', 'This mobile number already has a login');
    const password = A.defaultPassword(phone);
    const user = { _id: U.newId(), name, phone, team, email: U.cleanText(req.body.email, 80).toLowerCase(), passwordHash: await A.hashPassword(password), active: true, tokenVersion: 1,
      failedLogins: 0, lockedUntil: null,
      createdAt: new Date(), createdBy: A.who(me(req)), resetAt: null, lastLoginAt: null };
    try { await c.users.insertOne(user); } catch (e) { if (e.code === 11000) throw new U.ApiError(409, 'user_exists', 'This mobile number already has a login'); throw e; }
    await O.log(c, me(req), 'user_new', null, `${name} ${phone} (${team})`);
    res.status(201).json({ user: A.publicUser(user), password });
  }));
  app.post('/api/users/:id/reset-password', A.allow('admin'), wrap(async (req, res) => {
    const u = await c.users.findOne({ _id: req.params.id });
    if (!u) throw U.notFound('Login not found');
    if (u._id === me(req)._id) throw U.bad('not_self', 'Use another admin login, or the set-admin-password script, to reset your own');
    const password = A.defaultPassword(u.phone);
    await c.users.updateOne({ _id: u._id }, { $set: { passwordHash: await A.hashPassword(password), resetAt: new Date(), failedLogins: 0, lockedUntil: null }, $inc: { tokenVersion: 1 } });
    await O.log(c, me(req), 'user_reset', null, `${u.name} ${u.phone}`);
    res.json({ user: A.publicUser(await c.users.findOne({ _id: u._id })), password });
  }));
  app.post('/api/users/:id/active', A.allow('admin'), wrap(async (req, res) => {
    U.only(req.body || {}, ['active']);
    const u = await c.users.findOne({ _id: req.params.id });
    if (!u) throw U.notFound('Login not found');
    if (u._id === me(req)._id) throw U.bad('not_self', "You can't switch off your own login");
    const active = !!req.body.active;
    await c.users.updateOne({ _id: u._id }, { $set: { active }, $inc: { tokenVersion: 1 } });
    await O.log(c, me(req), active ? 'user_on' : 'user_off', null, `${u.name} ${u.phone}`);
    res.json({ user: A.publicUser(await c.users.findOne({ _id: u._id })) });
  }));

  /* reports and exports (admin) */
  require('./reports')(app, c, wrap);

  /* errors */
  app.use((req, res) => res.status(404).json({ error: { code: 'not_found', message: 'Not found' } }));
  // eslint-disable-next-line no-unused-vars
  app.use((err, req, res, next) => {
    if (err instanceof U.ApiError) return res.status(err.status).json({ error: { code: err.code, message: err.message } });
    if (err.type === 'entity.parse.failed') return res.status(400).json({ error: { code: 'bad_json', message: 'Bad request' } });
    if (err.type === 'entity.too.large') return res.status(413).json({ error: { code: 'too_large', message: 'That file is too large to send here' } });
    console.error(err);
    res.status(500).json({ error: { code: 'server', message: 'Something went wrong on the server' } });
  });
  app.locals.emailInvoice = emailInvoice;
  return app;
}

module.exports = { createApp };
