'use strict';
// MongoDB connection, collections, indexes and schema checks.
// See docs/database-design.md for what each field means.
const { MongoClient } = require('mongodb');

const NAMES = ['users', 'farmers', 'orders', 'payments', 'activity', 'settings', 'counters'];

// Mongo checks every write against these, so bad data can't get in even from outside the app.
const VALIDATORS = {
  users: { $jsonSchema: { bsonType: 'object', required: ['_id', 'name', 'phone', 'team', 'passwordHash', 'active', 'tokenVersion'],
    properties: {
      phone: { bsonType: 'string', pattern: '^[6-9][0-9]{9}$' }, team: { enum: ['sales', 'ops', 'admin'] }, active: { bsonType: 'bool' },
      email: { bsonType: 'string' },
      failedLogins: { bsonType: ['int', 'long', 'double'] }, lockedUntil: { bsonType: ['date', 'null'] }
    } } },
  farmers: { $jsonSchema: { bsonType: 'object', required: ['_id', 'mobile', 'name'], properties: { mobile: { bsonType: 'string', pattern: '^[6-9][0-9]{9}$' } } } },
  orders: { $jsonSchema: { bsonType: 'object', required: ['_id', 'orderNo', 'farmer', 'kg', 'rate', 'amount', 'status', 'paid', 'refunded', 'due', 'createdBy'],
    properties: { status: { enum: ['requested', 'approved', 'picked', 'rejected', 'cancelled'] }, kg: { bsonType: ['double', 'int', 'long', 'decimal'] } } } },
  payments: { $jsonSchema: { bsonType: 'object', required: ['_id', 'orderId', 'kind', 'amount', 'at', 'by'], properties: { kind: { enum: ['pay', 'refund'] } } } }
};

async function connect(uri, dbName) {
  const client = new MongoClient(uri);
  await client.connect();
  const db = client.db(dbName);
  await prepare(db);
  return { client, db };
}

async function prepare(db) {
  if (db.listCollections && db.createCollection) {
    const have = new Set((await db.listCollections({}, { nameOnly: true }).toArray()).map(c => c.name));
    for (const n of NAMES) {
      if (!have.has(n)) await db.createCollection(n, VALIDATORS[n] ? { validator: VALIDATORS[n], validationLevel: 'moderate' } : {});
      else if (VALIDATORS[n] && db.command) await db.command({ collMod: n, validator: VALIDATORS[n], validationLevel: 'moderate' }).catch(() => {});
    }
  }
  const c = cols(db);
  await Promise.all([
    c.users.createIndex({ phone: 1 }, { unique: true }),
    c.farmers.createIndex({ mobile: 1 }, { unique: true }),
    c.farmers.createIndex({ 'createdBy.id': 1 }),
    c.orders.createIndex({ orderNo: 1 }, { unique: true }),
    c.orders.createIndex({ token: 1 }, { unique: true, partialFilterExpression: { token: { $type: 'string' } } }),
    c.orders.createIndex({ 'createdBy.id': 1, createdAt: -1 }),
    c.orders.createIndex({ status: 1, pickupDate: 1 }),
    c.orders.createIndex({ status: 1, due: 1 }),
    c.orders.createIndex({ 'farmer.mobile': 1 }),
    c.payments.createIndex({ orderId: 1, at: 1 }),
    c.payments.createIndex({ at: -1 }),
    c.activity.createIndex({ at: -1 }),
    c.activity.createIndex({ orderId: 1, at: 1 })
  ]);
}

const cols = db => Object.fromEntries(NAMES.map(n => [n, db.collection(n)]));

module.exports = { connect, prepare, cols, NAMES };
