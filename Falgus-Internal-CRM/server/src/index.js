'use strict';
require('dotenv').config();
const { connect } = require('./db');
const { createApp } = require('./app');
const { ensureAdmin } = require('./seed');
const { assertProdEnv } = require('./env');

(async () => {
  const warnings = assertProdEnv();
  warnings.forEach(w => console.warn('Warning: ' + w));
  const { db } = await connect(process.env.MONGODB_URI, process.env.MONGODB_DB || 'falgus');
  await ensureAdmin(db);
  const port = Number(process.env.PORT || 8080);
  createApp(db).listen(port, '0.0.0.0', () => console.log(`Compost API listening on 0.0.0.0:${port}`));
})().catch(e => { console.error(e.message || e); process.exit(1); });
