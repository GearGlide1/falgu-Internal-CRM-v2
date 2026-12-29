'use strict';
// Makes the first admin login from ADMIN_PHONE, ADMIN_NAME and ADMIN_PASSWORD when there is none.
const { cols } = require('./db');
const A = require('./auth');
const U = require('./util');

async function ensureAdmin(db) {
  const c = cols(db);
  if (await c.users.findOne({ team: 'admin', active: true })) return null;
  const phone = U.cleanMobile(process.env.ADMIN_PHONE), password = process.env.ADMIN_PASSWORD;
  if (!U.isMobile(phone) || !password || password.length < 8) {
    console.warn('No admin login yet. Set ADMIN_PHONE, ADMIN_NAME and ADMIN_PASSWORD (8+ characters) and restart.');
    return null;
  }
  const existing = await c.users.findOne({ phone });
  const set = { name: U.cleanText(process.env.ADMIN_NAME, 60) || 'Admin', team: 'admin', active: true, passwordHash: await A.hashPassword(password) };
  if (existing) await c.users.updateOne({ _id: existing._id }, { $set: set, $inc: { tokenVersion: 1 } });
  else await c.users.insertOne({ _id: U.newId(), phone, ...set, tokenVersion: 1, createdAt: new Date(), createdBy: { id: 'system', name: 'setup', team: 'admin' }, resetAt: null, lastLoginAt: null });
  console.log(`Admin login ready for ${phone}`);
  return phone;
}

module.exports = { ensureAdmin };
