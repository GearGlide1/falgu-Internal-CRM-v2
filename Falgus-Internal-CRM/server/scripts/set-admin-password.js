'use strict';
// Usage: node scripts/set-admin-password.js 9876543210 "new password"
// Sets a new password for an admin login and logs that admin out everywhere.
require('dotenv').config();
const { connect, cols } = require('../src/db');
const A = require('../src/auth');
(async () => {
  const [phone, pw] = process.argv.slice(2);
  if (!/^[6-9]\d{9}$/.test(phone || '') || !pw || pw.length < 8) throw new Error('Give a 10-digit mobile number and a password of 8+ characters');
  const { client, db } = await connect(process.env.MONGODB_URI, process.env.MONGODB_DB || 'falgus');
  const r = await cols(db).users.updateOne({ phone, team: 'admin' }, { $set: { passwordHash: await A.hashPassword(pw) }, $inc: { tokenVersion: 1 } });
  console.log(r.matchedCount ? 'Admin password changed' : 'No admin login with that number');
  await client.close();
})().catch(e => { console.error(e.message); process.exit(1); });
