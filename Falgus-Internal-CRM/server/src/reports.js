'use strict';
// Admin reports: sales per person, ops per person, and CSV downloads of the raw data.
const A = require('./auth');
const U = require('./util');

function range(q) {
  const from = U.cleanDate(q.from) || '0000-01-01', to = U.cleanDate(q.to) || '9999-12-31';
  return { from, to, has: v => { if (!v) return false; const d = U.ymd(new Date(v)); return d >= from && d <= to; } };
}

module.exports = (app, c, wrap) => {
  app.get('/api/reports', A.allow('admin'), wrap(async (req, res) => {
    const r = range(req.query);
    const [orders, payments] = await Promise.all([c.orders.find({}).toArray(), c.payments.find({}).toArray()]);
    const sales = {}, ops = {};
    const sRow = by => sales[by.id] = sales[by.id] || { id: by.id, name: by.name, orders: 0, kgOrdered: 0, kgPicked: 0, sales: 0, collected: 0, due: 0 };
    const oRow = by => ops[by.id] = ops[by.id] || { id: by.id, name: by.name, approved: 0, pickups: 0, kgLoaded: 0, payments: 0 };
    for (const o of orders) {
      if (r.has(o.createdAt)) {
        const s = sRow(o.createdBy); s.orders++; s.kgOrdered += o.kg;
        if (o.status === 'picked') { s.kgPicked += o.kgLoaded; s.sales += o.amount; s.collected += o.paid - o.refunded; s.due += Math.max(0, o.due); }
      }
      if (o.approvedBy && r.has(o.approvedAt)) oRow(o.approvedBy).approved++;
      if (o.pickedBy && r.has(o.pickedAt)) { const x = oRow(o.pickedBy); x.pickups++; x.kgLoaded += o.kgLoaded; }
    }
    for (const p of payments) if (p.kind === 'pay' && r.has(p.at)) oRow(p.by).payments += p.amount;
    const round = rows => rows.map(x => Object.fromEntries(Object.entries(x).map(([k, v]) => [k, typeof v === 'number' ? U.round2(v) : v])));
    res.json({ from: r.from, to: r.to, sales: round(Object.values(sales)), ops: round(Object.values(ops)) });
  }));

  // CSV with a byte-order mark so Excel opens Hindi names correctly.
  app.get('/api/export/:kind.csv', A.allow('admin'), wrap(async (req, res) => {
    const r = range(req.query);
    const kind = req.params.kind;
    let rows;
    if (kind === 'orders') rows = (await c.orders.find({}).sort({ createdAt: 1 }).toArray()).filter(o => r.has(o.createdAt)).map(o => ({
      orderNo: o.orderNo, createdAt: o.createdAt, createdBy: o.createdBy.name, farmer: o.farmer.name, mobile: o.farmer.mobile, village: o.farmer.village,
      district: o.farmer.district, kg: o.kg, kgLoaded: o.kgLoaded, rate: o.rate, amount: o.amount, paid: o.paid, refunded: o.refunded, due: o.due,
      status: o.status, pickupDate: o.pickupDate, token: o.token || '', vehicle: (o.vehicle && o.vehicle.number) || '', approvedBy: o.approvedBy ? o.approvedBy.name : '',
      pickedAt: o.pickedAt || '', pickedBy: o.pickedBy ? o.pickedBy.name : '', invoice: o.invoice ? o.invoice.number : '', creditNote: o.creditNote, note: o.note }));
    else if (kind === 'payments') rows = (await c.payments.find({}).sort({ at: 1 }).toArray()).filter(p => r.has(p.at)).map(p => ({
      at: p.at, orderNo: p.orderNo, kind: p.kind, amount: p.amount, mode: p.mode, ref: p.ref, stage: p.stage, by: p.by.name, note: p.note }));
    else if (kind === 'farmers') rows = (await c.farmers.find({}).sort({ name: 1 }).toArray()).map(f => ({
      mobile: f.mobile, name: f.name, village: f.village, district: f.district, createdAt: f.createdAt, createdBy: f.createdBy ? f.createdBy.name : '' }));
    else throw U.notFound();
    const cell = v => { const x = v instanceof Date ? v.toISOString() : String(v == null ? '' : v); return /[",\n]/.test(x) ? `"${x.replace(/"/g, '""')}"` : x; };
    const cols = rows.length ? Object.keys(rows[0]) : [];
    const text = '\ufeff' + [cols.join(','), ...rows.map(x => cols.map(k => cell(x[k])).join(','))].join('\n');
    res.set({ 'Content-Type': 'text/csv; charset=utf-8', 'Content-Disposition': `attachment; filename="falgus-${kind}-${U.today()}.csv"` }).send(text);
  }));

  app.get('/api/activity', A.allow('admin'), wrap(async (req, res) => res.json({ activity: await c.activity.find({}).sort({ at: -1 }).limit(Math.min(Number(req.query.limit) || 500, 5000)).toArray() })));
};
