'use strict';
// Order rules: who sees which order, and every step from request to pickup.
const crypto = require('crypto');
const { bad, forbidden, notFound, round2, pad, cleanText, cleanMobile, cleanKg, cleanDate, cleanVehicle, today, startOfToday, newId } = require('./util');
const { readSettings } = require('./settings');
const { who } = require('./auth');

const TOKEN_CHARS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; // no I, O, 0 or 1: they survive being read aloud
const TOKEN_LEN = 10;
const OPEN = ['requested', 'approved'];

// Sales: only their own orders. Ops: current orders only, meaning to approve, approved,
// picked up with money still due, and today's pickups (so the invoice can still be sent).
// A fully paid pickup leaves the ops list the next day. Admin: everything.
function visibleFilter(user) {
  if (user.team === 'admin') return {};
  if (user.team === 'sales') return { 'createdBy.id': user._id };
  return { $or: [
    { status: { $in: OPEN } },
    { status: 'picked', due: { $gt: 0.001 } },
    { status: 'picked', pickedAt: { $gte: startOfToday() } }
  ] };
}
function canSee(user, o) {
  if (user.team === 'admin') return true;
  if (user.team === 'sales') return o.createdBy && o.createdBy.id === user._id;
  return OPEN.includes(o.status) || (o.status === 'picked' && (o.due > 0.001 || new Date(o.pickedAt) >= startOfToday()));
}
async function getOrderFor(c, id, user) {
  const o = await c.orders.findOne({ _id: String(id || '') });
  if (!o || !canSee(user, o)) throw notFound('Order not found');
  return o;
}

async function nextSeq(c, key) {
  const r = await c.counters.findOneAndUpdate({ _id: key }, { $inc: { seq: 1 } }, { upsert: true, returnDocument: 'after' });
  return (r && (r.value || r).seq) || 1;
}
async function newToken(c) {
  for (let i = 0; i < 50; i++) {
    let t = '';
    const bytes = crypto.randomBytes(TOKEN_LEN);
    for (let j = 0; j < TOKEN_LEN; j++) t += TOKEN_CHARS[bytes[j] % TOKEN_CHARS.length];
    if (!(await c.orders.findOne({ token: t }))) return t;
  }
  throw new Error('Could not make a token');
}

async function log(c, user, action, order, detail) {
  await c.activity.insertOne({ _id: newId(), at: new Date(), by: who(user), action, orderId: order ? order._id : null, orderNo: order ? order.orderNo : null, detail: detail || '' });
}

// Writes the changes and returns the updated order.
async function update(c, order, set, user, inc) {
  const upd = { $set: { ...set, updatedAt: new Date(), updatedBy: who(user) } };
  if (inc) upd.$inc = inc;
  await c.orders.updateOne({ _id: order._id }, upd);
  return c.orders.findOne({ _id: order._id });
}

async function createOrder(c, user, body) {
  const s = await readSettings(c);
  if (!(s.pricePerKg > 0)) throw bad('no_price', 'The admin must set the price per kg first');
  const farmer = await c.farmers.findOne({ mobile: cleanMobile(body.mobile) });
  if (!farmer) throw bad('no_farmer', 'Register the farmer first');
  const kg = cleanKg(body.kg);
  if (!kg) throw bad('bad_kg', 'Enter the quantity in kg');
  if (kg < s.minKg || kg > s.maxKg) throw bad('kg_range', `Order between ${s.minKg} and ${s.maxKg} kg`);
  const pickupDate = cleanDate(body.pickupDate);
  if (!pickupDate) throw bad('bad_date', 'Choose a pickup date');
  if (pickupDate < today()) throw bad('past_date', 'The pickup date has passed');
  const year = today().slice(0, 4);
  const seq = await nextSeq(c, 'order-' + year);
  const now = new Date();
  const amount = round2(kg * s.pricePerKg);
  const order = {
    _id: newId(), orderNo: `${s.orderPrefix || 'FAL'}-${year}-${pad(seq, 5)}`, seq,
    farmer: { mobile: farmer.mobile, name: farmer.name, village: farmer.village || '', district: farmer.district || '' },
    kg, originalKg: kg, kgLoaded: 0, rate: s.pricePerKg, amount, paid: 0, refunded: 0, due: amount,
    pickupDate, note: cleanText(body.note, 200), status: 'requested', token: null,
    vehicle: { number: '', driverName: '', driverPhone: '' },
    createdAt: now, createdBy: who(user), updatedAt: now, updatedBy: who(user),
    approvedAt: null, approvedBy: null, rejectReason: '', cancelReason: '',
    pickedAt: null, pickedBy: null, dueAtPickup: 0, creditNote: '',
    invoice: null, editedAt: null
  };
  await c.orders.insertOne(order);
  await log(c, user, 'order', order, `${kg} kg for ${farmer.name} at Rs ${s.pricePerKg}/kg, pickup ${pickupDate}`);
  return order;
}

async function approve(c, user, id, body) {
  let o = await getOrderFor(c, id, user);
  if (o.status !== 'requested') throw bad('bad_state', 'Only a requested order can be approved');
  const set = { status: 'approved', approvedAt: new Date(), approvedBy: who(user), token: o.token || await newToken(c), originalKg: o.originalKg || o.kg };
  if (body.pickupDate) {
    const d = cleanDate(body.pickupDate);
    if (!d) throw bad('bad_date', 'Choose a pickup date');
    set.pickupDate = d;
  }
  // The approved quantity may differ from what the farmer asked for; the amount and balance follow it.
  const changes = [];
  if (body.kg !== undefined && body.kg !== '' && body.kg !== null) {
    const kg = cleanKg(body.kg);
    if (!kg) throw bad('bad_kg', 'Enter the quantity in kg');
    if (kg !== o.kg) {
      set.kg = kg;
      set.amount = round2(kg * (o.rate || 0));
      set.due = round2(set.amount - o.paid + o.refunded);
      changes.push(`quantity ${o.kg} to ${kg} kg`);
    }
  }
  if (!o.invoice) {
    const s = await readSettings(c);
    const seq = await nextSeq(c, 'invoice');
    set.invoice = { number: (s.invoicePrefix || 'FAL/INV/') + pad(seq, 4), issuedAt: set.approvedAt, revisedAt: null, emailedAt: null, emailedTo: '' };
  }
  if (set.pickupDate && set.pickupDate !== o.pickupDate) changes.push(`pickup ${o.pickupDate} to ${set.pickupDate}`);
  const reason = cleanText(body.reason, 120);
  o = await update(c, o, set, user);
  await log(c, user, 'approve', o, `token ${o.token}, pickup ${o.pickupDate}` + (changes.length ? `, ${changes.join(', ')}${reason ? ` (${reason})` : ''}` : ''));
  return o;
}

async function close(c, user, id, status, body) {
  let o = await getOrderFor(c, id, user);
  const ok = status === 'rejected' ? (o.status === 'requested' && user.team !== 'sales')
    : (o.status === 'requested' || (o.status === 'approved' && user.team !== 'sales'));
  if (!ok) throw bad('bad_state', status === 'rejected' ? 'Only a requested order can be rejected' : 'This order cannot be cancelled now');
  const reason = cleanText(body.reason, 120);
  o = await update(c, o, { status, [status === 'rejected' ? 'rejectReason' : 'cancelReason']: reason }, user);
  await log(c, user, status === 'rejected' ? 'reject' : 'cancel', o, reason);
  return o;
}

// Operations only. After pickup an edit is still allowed, and the issued invoice is marked revised.
async function edit(c, user, id, body) {
  let o = await getOrderFor(c, id, user);
  if (user.team !== 'ops') throw forbidden('Only Operations can change an order');
  if (o.status === 'rejected' || o.status === 'cancelled') throw bad('bad_state', 'This order is closed');
  const set = {}, changes = [];
  const kgField = o.status === 'picked' ? 'kgLoaded' : 'kg';
  if (body.kg !== undefined && body.kg !== '' && body.kg !== null) {
    const kg = cleanKg(body.kg);
    if (!kg) throw bad('bad_kg', 'Enter the quantity in kg');
    if (kg !== o[kgField]) { set[kgField] = kg; changes.push(`${kgField === 'kgLoaded' ? 'kg loaded' : 'kg'} ${o[kgField]} to ${kg}`); }
  }
  if (body.rate !== undefined && body.rate !== '' && body.rate !== null) {
    const rate = round2(body.rate);
    if (!isFinite(rate) || rate <= 0) throw bad('bad_number', 'Enter a price above 0');
    if (rate !== o.rate) { set.rate = rate; changes.push(`rate Rs ${o.rate} to Rs ${rate}`); }
  }
  if (body.pickupDate) {
    const d = cleanDate(body.pickupDate);
    if (!d) throw bad('bad_date', 'Choose a pickup date');
    if (d !== o.pickupDate) { set.pickupDate = d; changes.push(`pickup ${o.pickupDate} to ${d}`); }
  }
  if (body.note !== undefined) {
    const note = cleanText(body.note, 200);
    if (note !== o.note) { set.note = note; changes.push('note'); }
  }
  if (!changes.length) return o;
  set.editedAt = new Date();
  set.amount = round2((set[kgField] ?? o[kgField]) * (set.rate ?? o.rate));
  set.due = round2(set.amount - o.paid + o.refunded);
  if (o.invoice && set.amount !== o.amount) set['invoice.revisedAt'] = set.editedAt;
  o = await update(c, o, set, user);
  await log(c, user, 'edit', o, changes.join(', ') + (set[kgField] || set.rate ? `, amount now Rs ${o.amount}` : ''));
  return o;
}

async function setVehicle(c, user, id, body) {
  let o = await getOrderFor(c, id, user);
  if (!OPEN.includes(o.status)) throw bad('bad_state', 'This order is closed');
  const number = cleanVehicle(body.number || body.vehicleNo);
  if (!number) throw bad('bad_vehicle', 'Enter the vehicle number');
  o = await update(c, o, { vehicle: { number, driverName: cleanText(body.driverName, 60), driverPhone: cleanMobile(body.driverPhone) } }, user);
  await log(c, user, 'vehicle', o, number);
  return o;
}

// Payments can come in before, at or after pickup. Refunds are admin-only.
async function addPayment(c, user, id, body) {
  let o = await getOrderFor(c, id, user);
  const kind = body.kind === 'refund' ? 'refund' : 'pay';
  if (kind === 'refund' && user.team !== 'admin') throw forbidden('Only the admin can record a refund');
  if (kind === 'pay' && user.team === 'admin') throw forbidden('Only Operations can record a payment');
  const amount = round2(body.amount);
  if (!isFinite(amount) || amount <= 0) throw bad('bad_amount', 'Enter an amount above 0');
  if (kind === 'pay' && !['requested', 'approved', 'picked'].includes(o.status)) throw bad('bad_state', 'This order is closed');
  if (kind === 'refund' && amount > o.paid - o.refunded + 0.001) throw bad('too_much', 'Refund is more than what was paid');
  const payment = {
    _id: newId(), orderId: o._id, orderNo: o.orderNo, kind, amount,
    mode: cleanText(body.mode, 20) || 'UPI', ref: cleanText(body.ref, 60), note: cleanText(body.note, 120),
    proofName: cleanText(body.proofName, 120),
    stage: body.atGate ? 'at_pickup' : o.status === 'picked' ? 'after_pickup' : 'before_pickup',
    at: new Date(), by: who(user)
  };
  // $inc keeps two payments made at the same moment from overwriting each other.
  o = await update(c, o, {}, user, kind === 'pay' ? { paid: amount, due: -amount } : { refunded: amount, due: amount });
  await c.payments.insertOne(payment);
  await log(c, user, kind === 'pay' ? 'payment' : 'refund', o, `Rs ${amount} ${payment.mode}${payment.ref ? ' ' + payment.ref : ''}`);
  return { order: o, payment };
}

// Pickup: the amount follows the kg actually loaded, and the invoice is issued whether or not it's paid.
async function markPicked(c, user, id, body) {
  let o = await getOrderFor(c, id, user);
  if (o.status !== 'approved') throw bad('bad_state', 'Only an approved order can be picked up');
  const kgLoaded = cleanKg(body.kgLoaded) || o.kg;
  const amount = round2(kgLoaded * o.rate);
  const due = round2(amount - o.paid + o.refunded);
  // An order can be picked up with money still due. That is the rule; nothing here blocks it.
  const set = { status: 'picked', kgLoaded, amount, due, pickedAt: new Date(), pickedBy: who(user), dueAtPickup: Math.max(0, due), creditNote: cleanText(body.creditNote, 120) };
  const v = cleanVehicle(body.vehicleNo);
  if (v) set.vehicle = { ...(o.vehicle || {}), number: v };
  if (!v && !(o.vehicle && o.vehicle.number)) throw bad('bad_vehicle', 'Enter the vehicle number');
  if (!o.invoice) {
    const s = await readSettings(c);
    const seq = await nextSeq(c, 'invoice');
    set.invoice = { number: (s.invoicePrefix || 'FAL/INV/') + pad(seq, 4), issuedAt: set.pickedAt, revisedAt: null, emailedAt: null, emailedTo: '' };
  }
  o = await update(c, o, set, user);
  await log(c, user, 'picked', o, `${kgLoaded} kg loaded (ordered ${o.kg}), ${o.vehicle.number}` + (o.dueAtPickup > 0 ? `, released on credit with Rs ${o.dueAtPickup} due: ${o.creditNote}` : ''));
  return o;
}

module.exports = { OPEN, TOKEN_CHARS, TOKEN_LEN, visibleFilter, canSee, getOrderFor, createOrder, approve, close, edit, setVehicle, addPayment, markPicked, log, update };
