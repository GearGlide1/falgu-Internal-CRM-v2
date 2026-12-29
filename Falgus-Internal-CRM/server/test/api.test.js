'use strict';
// End-to-end API tests on the in-memory database: node --test
process.env.JWT_SECRET = 'test-secret-test-secret-test-secret-123';
process.env.MONGODB_URI = 'mongodb://127.0.0.1/test';
process.env.ADMIN_PHONE = '9000000000'; process.env.ADMIN_NAME = 'Anurag'; process.env.ADMIN_PASSWORD = 'admin-pass-1';
process.env.SMTP_HOST = 'smtp.test'; process.env.SMTP_USER = 'x@test'; process.env.SMTP_PASS = 'x';
delete process.env.STAFF_PASSWORD;
const sent = [];
require('nodemailer').createTransport = () => ({ sendMail: async m => { sent.push(m); } });

const test = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');
const { FakeDb } = require('./fake-db');
const { prepare, cols } = require('../src/db');
const { ensureAdmin } = require('../src/seed');
const { createApp } = require('../src/app');
const { checkEnv } = require('../src/env');

let app, db, T = {};
const api = (method, url, token, body) => { const r = request(app)[method](url); if (token) r.set('Authorization', 'Bearer ' + token); return body ? r.send(body) : r; };
const login = async (phone, password, team) => (await api('post', '/api/auth/login', null, { phone, password, team })).body;
const tomorrow = () => { const d = new Date(Date.now() + 86400000); return d.toISOString().slice(0, 10); };
const wait = ms => new Promise(r => setTimeout(r, ms));

// The owner's rule: a new login's password is its mobile number plus "@falgus".
async function makeUser(adminToken, name, phone, team) {
  const created = await api('post', '/api/users', adminToken, { name, phone, team });
  assert.equal(created.status, 201);
  assert.equal(created.body.password, phone + '@falgus');
  const signed = await login(phone, phone + '@falgus', team);
  assert.ok(signed.token, 'the rule must sign in');
  return { id: created.body.user.id, token: signed.token, password: phone + '@falgus' };
}

test.before(async () => {
  db = new FakeDb(); await prepare(db); await ensureAdmin(db);
  app = createApp(db, { noRateLimit: true });
});

test('admin logs in with the owner rule and reaches the API straight away', async () => {
  assert.equal((await api('post', '/api/auth/login', null, { phone: '9000000000', password: 'nope' })).status, 401);
  const r = await login('9000000000', 'admin-pass-1');
  assert.equal(r.user.team, 'admin');
  assert.equal(r.user.mustChangePassword, undefined);
  T.admin = r.token;
  assert.equal((await api('get', '/api/bootstrap', T.admin)).status, 200);
});

test('a created login gets mobile@falgus and signs in with it; no forced change', async () => {
  assert.equal((await api('put', '/api/settings', T.admin, { pricePerKg: 12, invoiceEmail: 'office@falgus.com' })).status, 200);
  const ravi = await makeUser(T.admin, 'Ravi', '9876500001', 'sales');
  const mohan = await makeUser(T.admin, 'Mohan', '9876500002', 'sales');
  const neha = await makeUser(T.admin, 'Neha', '9876500003', 'ops');
  T.ravi = ravi.token; T.mohan = mohan.token; T.neha = neha.token; T.Mohan = mohan.id; T.Ravi = ravi.id;
  assert.equal((await api('get', '/api/bootstrap', T.ravi)).status, 200);
  assert.equal((await api('post', '/api/users', T.admin, { name: 'Dup', phone: '9876500001', team: 'ops' })).status, 409);
  // The old client form "98765xxxxx@falgus" still logs in, as it always did.
  assert.ok((await login('9876500001@falgus', '9876500001@falgus')).token);
  // The team card must match the login's team.
  assert.equal((await login('9876500003', neha.password, 'sales')).error.code, 'wrong_team');
});

test('an admin login with an email address can sign in with it', async () => {
  const u = await api('post', '/api/users', T.admin, { name: 'Owner', phone: '9876500008', team: 'admin', email: 'owner@falgus.com' });
  assert.equal(u.status, 201);
  const byEmail = await login('owner@falgus.com', '9876500008@falgus');
  assert.ok(byEmail.token);
  assert.equal(byEmail.user.team, 'admin');
});

test('team rules are enforced on the server', async () => {
  assert.equal((await api('put', '/api/settings', T.neha, { pricePerKg: 1 })).status, 403);
  assert.equal((await api('post', '/api/users', T.ravi, { name: 'x', phone: '9111111111', team: 'sales' })).status, 403);
  assert.equal((await api('get', '/api/reports', T.neha)).status, 403);
  assert.equal((await api('post', '/api/orders', T.neha, {})).status, 403);
  assert.equal((await api('get', '/api/bootstrap')).status, 401);
});

test('sales orders, farmer reuse and visibility', async () => {
  const f = await api('post', '/api/farmers', T.ravi, { mobile: '9800000001', name: 'राम कुमार', village: 'Bodh Gaya' });
  assert.equal(f.status, 201);
  const again = await api('post', '/api/farmers', T.mohan, { mobile: '9800000001', name: 'Other' });
  assert.equal(again.body.existed, true); assert.equal(again.body.farmer.name, 'राम कुमार');
  assert.equal((await api('post', '/api/orders', T.ravi, { mobile: '9800000001', kg: 50, pickupDate: tomorrow() })).body.error.code, 'kg_range');
  assert.equal((await api('post', '/api/orders', T.ravi, { mobile: '9800000001', kg: 500, pickupDate: tomorrow(), extra: 1 })).body.error.code, 'bad_field');
  const o1 = await api('post', '/api/orders', T.ravi, { mobile: '9800000001', kg: 500, pickupDate: tomorrow() });
  const o2 = await api('post', '/api/orders', T.mohan, { mobile: '9800000001', kg: 300, pickupDate: tomorrow() });
  assert.equal(o1.status, 201); assert.match(o1.body.order.orderNo, /^FAL-\d{4}-00001$/);
  assert.equal(o1.body.order.rate, 12); assert.equal(o1.body.order.amount, 6000);
  assert.equal(o1.body.order.originalKg, 500);
  T.o1 = o1.body.order._id; T.o2 = o2.body.order._id;
  const rb = (await api('get', '/api/bootstrap', T.ravi)).body;
  assert.deepEqual(rb.orders.map(o => o._id), [T.o1]);
  assert.equal(rb.users, undefined);
  assert.equal((await api('post', `/api/orders/${T.o1}/cancel`, T.mohan, {})).status, 404);
});

test('changing the price never touches an existing order; a new order uses the new rate', async () => {
  assert.equal((await api('put', '/api/settings', T.admin, { pricePerKg: 15 })).status, 200);
  // The order placed at Rs 12 keeps Rs 12 and its old amount.
  const old = (await api('get', '/api/bootstrap', T.admin)).body.orders.find(o => o._id === T.o1);
  assert.equal(old.rate, 12); assert.equal(old.amount, 6000); assert.equal(old.due, 6000);
  // A new order is priced at the new rate.
  const fresh = await api('post', '/api/orders', T.ravi, { mobile: '9800000001', kg: 500, pickupDate: tomorrow() });
  assert.equal(fresh.body.order.rate, 15); assert.equal(fresh.body.order.amount, 7500);
  T.o3 = fresh.body.order._id;
  // Approval and pickup of the old order still use the order's own rate.
  const a = await api('post', `/api/orders/${T.o1}/approve`, T.neha, { kg: 480, reason: 'stock available' });
  assert.equal(a.body.order.rate, 12); assert.equal(a.body.order.amount, 5760);
  // Put the price back for the rest of the run.
  assert.equal((await api('put', '/api/settings', T.admin, { pricePerKg: 12 })).status, 200);
});

test('admin is refused every order action but keeps settings, logins and reports', async () => {
  assert.equal((await api('post', `/api/orders/${T.o2}/approve`, T.admin, {})).status, 403);
  assert.equal((await api('post', `/api/orders/${T.o2}/reject`, T.admin, { reason: 'x' })).status, 403);
  assert.equal((await api('post', `/api/orders/${T.o2}/vehicle`, T.admin, { number: 'BR01AB1234' })).status, 403);
  assert.equal((await api('post', `/api/orders/${T.o2}/pickup`, T.admin, {})).status, 403);
  assert.equal((await api('patch', `/api/orders/${T.o2}`, T.admin, { kg: 400 })).status, 403);
  assert.equal((await api('post', `/api/orders/${T.o2}/cancel`, T.admin, { reason: 'x' })).status, 403);
  assert.equal((await api('post', `/api/orders/${T.o2}/payments`, T.admin, { amount: 10 })).status, 403);
  assert.equal((await api('get', '/api/reports', T.admin)).status, 200);
});

test('the approved order has a 10-character token from the lookalike-free alphabet', async () => {
  const o = (await api('get', '/api/bootstrap', T.neha)).body.orders.find(x => x._id === T.o1);
  assert.equal(o.status, 'approved');
  assert.match(o.token, /^[A-Z0-9]{10}$/);
  assert.doesNotMatch(o.token, /[IO01]/);
  T.token = o.token;
  assert.equal(o.invoice.number, 'FAL/INV/0001');
});

test('pickup with no payment; invoice made and emailed; vehicle and refund rules', async () => {
  const nb = (await api('get', '/api/bootstrap', T.neha)).body;
  assert.equal(nb.farmers.length, 1);
  assert.equal(nb.farmers[0].mobile, '9800000001');
  assert.equal((await api('post', `/api/orders/${T.o1}/vehicle`, T.neha, { number: 'br 01 ab 1234' })).body.order.vehicle.number, 'BR01AB1234');
  assert.equal((await api('post', `/api/orders/${T.o1}/payments`, T.neha, { kind: 'refund', amount: 1 })).status, 403);
  const pk = await api('post', `/api/orders/${T.o1}/pickup`, T.neha, { kgLoaded: 510, creditNote: 'balance next week' });
  assert.equal(pk.body.order.status, 'picked'); assert.equal(pk.body.order.rate, 12);
  assert.equal(pk.body.order.amount, 6120); assert.equal(pk.body.order.due, 6120);
  assert.equal(pk.body.order.creditNote, 'balance next week');
  assert.equal(pk.body.order.invoice.number, 'FAL/INV/0001');
  await wait(300);
  assert.equal(sent.length, 1); assert.equal(sent[0].to, 'office@falgus.com'); assert.equal(sent[0].attachments[0].content.slice(0, 4).toString(), '%PDF');
  const pdf = await api('get', `/api/orders/${T.o1}/invoice.pdf`, T.ravi).buffer(true);
  assert.equal(pdf.status, 200); assert.equal(pdf.headers['content-type'], 'application/pdf'); assert.ok(pdf.body.length > 5000);
  const link = (await api('post', `/api/orders/${T.o1}/invoice-link`, T.neha, {})).body.url;
  const path = link.replace(/^https?:\/\/[^/]+/, '');
  const byLink = await request(app).get(path).buffer(true);
  assert.equal(byLink.status, 200); assert.equal(byLink.headers['content-type'], 'application/pdf');
  assert.equal((await request(app).get(path.replace(/sig=.*/, 'sig=bad'))).status, 404);
});

test('ops edits after pickup: invoice revised and emailed again; after-pickup payment with a proof name', async () => {
  const e = await api('patch', `/api/orders/${T.o1}`, T.neha, { kg: 500 });
  assert.equal(e.body.order.kgLoaded, 500); assert.equal(e.body.order.amount, 6000); assert.equal(e.body.order.rate, 12);
  assert.ok(e.body.order.invoice.revisedAt);
  await wait(300); assert.equal(sent.length, 2); assert.match(sent[1].subject, /revised/);
  assert.equal((await api('post', `/api/orders/${T.o1}/payments`, T.neha, { amount: 6000, mode: 'Cash', proofUrl: 'data:abc' })).body.error.code, 'bad_field');
  const p = await api('post', `/api/orders/${T.o1}/payments`, T.neha, { amount: 6000, mode: 'Cash', proofName: 'memo.jpg' });
  assert.equal(p.body.order.due, 0); assert.equal(p.body.payment.stage, 'after_pickup');
  assert.equal(p.body.payment.proofName, 'memo.jpg');
});

test('ops list drops fully paid pickups after the day ends', async () => {
  const c = cols(db);
  await c.orders.updateOne({ _id: T.o1 }, { $set: { pickedAt: new Date(Date.now() - 3 * 86400000) } });
  const nb = (await api('get', '/api/bootstrap', T.neha)).body;
  assert.deepEqual(nb.orders.map(o => o._id).sort(), [T.o2, T.o3].sort());
  assert.equal((await api('get', `/api/orders/${T.o1}/invoice.pdf`, T.neha)).status, 404);
  assert.equal((await api('get', '/api/bootstrap', T.admin)).body.orders.length, 3);
});

test('gate check needs no login, needs ten characters, and returns only what the guard needs', async () => {
  const g = await api('get', `/api/gate/${T.token.toLowerCase()}`);
  assert.equal(g.body.check.status, 'picked');
  assert.equal(g.body.check.mobile, '9800000001');
  assert.equal(g.body.check.driverName, '');
  assert.equal(g.body.check.driverPhone, '');
  assert.equal(g.body.check.orderNo, 'FAL-2026-00001');
  for (const k of ['kg', 'kgLoaded', 'due', 'paidInFull', 'mobileEnd', 'invoice']) assert.equal(g.body.check[k], undefined, k);
  assert.equal((await api('get', '/api/gate/ZZZZZZ')).status, 400);
  assert.equal((await api('get', '/api/gate/ZZZZZZZZZZ')).body.found, false);
});

test('reports and CSV export', async () => {
  const r = (await api('get', '/api/reports', T.admin)).body;
  const ravi = r.sales.find(x => x.name === 'Ravi');
  assert.equal(ravi.orders, 2); assert.equal(ravi.sales, 6000); assert.equal(ravi.collected, 6000);
  const neha = r.ops.find(x => x.name === 'Neha');
  assert.equal(neha.approved, 1); assert.equal(neha.pickups, 1); assert.equal(neha.payments, 6000);
  const csv = await api('get', '/api/export/orders.csv', T.admin);
  assert.equal(csv.status, 200); assert.match(csv.text, /orderNo,createdAt/); assert.match(csv.text, /राम कुमार/);
});

test('reset and switch off log people out; a reset puts the rule back', async () => {
  const before = (await login('9876500002', '9876500002@falgus')).token;
  assert.ok(before);
  const r = await api('post', `/api/users/${T.Mohan}/reset-password`, T.admin, {});
  assert.equal(r.body.password, '9876500002@falgus');
  assert.equal((await api('get', '/api/me', before)).status, 401);
  assert.ok((await login('9876500002', r.body.password)).token);
  await api('post', `/api/users/${T.Ravi}/active`, T.admin, { active: false });
  assert.equal((await api('get', '/api/me', T.ravi)).status, 401);
  assert.equal((await api('post', '/api/auth/login', null, { phone: '9876500001', password: '9876500001@falgus' })).status, 401);
  const users = (await cols(db).users.find({}).toArray());
  assert.ok(users.every(x => x.passwordHash.startsWith('$2')));
});

test('five wrong passwords lock the login for five minutes, on its own record', async () => {
  for (let i = 0; i < 5; i++) assert.equal((await api('post', '/api/auth/login', null, { phone: '9876500003', password: 'wrong-' + i })).status, 401);
  const locked = await api('post', '/api/auth/login', null, { phone: '9876500003', password: '9876500003@falgus' });
  assert.equal(locked.status, 429); assert.equal(locked.body.error.code, 'locked');
  assert.match(locked.body.error.message, /5 minutes/);
  const row = await cols(db).users.findOne({ phone: '9876500003' });
  assert.ok(row.lockedUntil);
  const mins = (new Date(row.lockedUntil).getTime() - Date.now()) / 60000;
  assert.ok(mins > 4 && mins <= 5.1, 'lock should be about five minutes, was ' + mins);
  await cols(db).users.updateOne({ phone: '9876500003' }, { $set: { lockedUntil: null } });
  assert.ok((await login('9876500003', '9876500003@falgus')).token);
});

test('the boot checks refuse a missing or weak setup', () => {
  const base = { MONGODB_URI: 'mongodb://x', NODE_ENV: 'test' };
  assert.ok(checkEnv(base).some(p => /JWT_SECRET is not set/.test(p)));
  assert.ok(checkEnv({ ...base, JWT_SECRET: 'short' }).some(p => /at least 32/.test(p)));
  assert.ok(checkEnv({ ...base, JWT_SECRET: 'secret' }).some(p => /too easy/.test(p)));
  assert.deepEqual(checkEnv({ ...base, JWT_SECRET: 'a'.repeat(32), STAFF_PASSWORD: '123' }), []);
  const prod = { MONGODB_URI: 'mongodb://x', NODE_ENV: 'production', JWT_SECRET: 'a'.repeat(32), CORS_ORIGINS: 'https://app.test', PUBLIC_API_URL: 'https://api.test' };
  assert.deepEqual(checkEnv(prod), []);
  assert.ok(checkEnv({ ...prod, CORS_ORIGINS: '' }).some(p => /CORS_ORIGINS/.test(p)));
  assert.ok(checkEnv({ ...prod, PUBLIC_API_URL: 'http://api.test' }).some(p => /https/.test(p)));
});
