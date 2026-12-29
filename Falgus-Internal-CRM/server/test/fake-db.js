'use strict';
// A small in-memory stand-in for the MongoDB driver, used only by the tests, so they run
// without a database server. It covers the calls the app makes and enforces unique indexes.
const { Query } = require('mingo');

const clone = v => (v instanceof Date ? new Date(v) : Array.isArray(v) ? v.map(clone) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, clone(x)])) : v);
const getPath = (o, p) => p.split('.').reduce((a, k) => (a == null ? undefined : a[k]), o);
function setPath(o, p, v) { const ks = p.split('.'); let a = o; ks.slice(0, -1).forEach(k => { if (a[k] == null || typeof a[k] !== 'object') a[k] = {}; a = a[k]; }); a[ks[ks.length - 1]] = v; }
function applyUpdate(doc, u, inserting) {
  for (const [k, v] of Object.entries(u.$set || {})) setPath(doc, k, clone(v));
  for (const [k, v] of Object.entries(u.$inc || {})) setPath(doc, k, Math.round(((getPath(doc, k) || 0) + v) * 1e6) / 1e6);
  if (inserting) for (const [k, v] of Object.entries(u.$setOnInsert || {})) setPath(doc, k, clone(v));
}
const cmp = (a, b) => (a instanceof Date ? +a : a) < (b instanceof Date ? +b : b) ? -1 : (a instanceof Date ? +a : a) > (b instanceof Date ? +b : b) ? 1 : 0;

class Cursor {
  constructor(rows) { this.rows = rows; }
  sort(spec) { const ks = Object.entries(spec); this.rows.sort((a, b) => { for (const [k, d] of ks) { const r = cmp(getPath(a, k), getPath(b, k)); if (r) return r * d; } return 0; }); return this; }
  limit(n) { this.rows = this.rows.slice(0, n); return this; }
  async toArray() { return this.rows.map(clone); }
}
class Collection {
  constructor() { this.docs = []; this.unique = []; }
  async createIndex(spec, opts = {}) { if (opts.unique) this.unique.push({ key: Object.keys(spec)[0], partial: !!opts.partialFilterExpression }); }
  checkUnique(doc, self) {
    for (const { key, partial } of this.unique) {
      const v = getPath(doc, key);
      if (partial && typeof v !== 'string') continue;
      if (this.docs.some(d => d !== self && getPath(d, key) === v)) throw Object.assign(new Error('E11000 duplicate key ' + key), { code: 11000 });
    }
  }
  match(filter) { const q = new Query(filter || {}); return this.docs.filter(d => q.test(d)); }
  async insertOne(doc) { const d = clone(doc); this.checkUnique(d, null); this.docs.push(d); return { insertedId: d._id }; }
  async findOne(filter) { const d = this.match(filter)[0]; return d ? clone(d) : null; }
  find(filter) { return new Cursor(this.match(filter)); }
  async countDocuments(filter) { return this.match(filter).length; }
  async updateOne(filter, u, opts = {}) {
    let d = this.match(filter)[0], inserting = false;
    if (!d) { if (!opts.upsert) return { matchedCount: 0 }; d = { ...(filter._id !== undefined ? { _id: filter._id } : {}) }; inserting = true; }
    const next = clone(d); applyUpdate(next, u, inserting); this.checkUnique(next, inserting ? null : d);
    if (inserting) this.docs.push(next); else Object.keys(d).forEach(k => delete d[k]), Object.assign(d, next);
    return { matchedCount: inserting ? 0 : 1, upsertedCount: inserting ? 1 : 0 };
  }
  async findOneAndUpdate(filter, u, opts = {}) {
    await this.updateOne(filter, u, opts);
    return this.findOne(filter);
  }
}
class FakeDb {
  constructor() { this.cols = {}; }
  collection(n) { return (this.cols[n] = this.cols[n] || new Collection()); }
}
module.exports = { FakeDb };
