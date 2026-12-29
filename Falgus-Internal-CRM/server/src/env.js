'use strict';
// Boot checks, in one place. A missing or weak value refuses to boot in production with one plain
// line each; outside production it warns and the server still runs, so a laptop works.
const WEAK_SECRETS = ['secret', 'changeme', 'test', 'password', 'jwtsecret'];

function checkEnv(env = process.env) {
  const problems = [];
  if (!env.MONGODB_URI) problems.push('MONGODB_URI is not set.');
  const s = env.JWT_SECRET || '';
  if (!s) problems.push('JWT_SECRET is not set.');
  else if (WEAK_SECRETS.includes(s.toLowerCase())) problems.push('JWT_SECRET is too easy to guess. Use a random string.');
  else if (s.length < 32) problems.push('JWT_SECRET must be at least 32 characters.');
  if (env.NODE_ENV === 'production') {
    if (!String(env.CORS_ORIGINS || '').trim()) problems.push('CORS_ORIGINS is empty. List the web addresses allowed to call this API.');
    if (!String(env.PUBLIC_API_URL || '').startsWith('https://')) problems.push('PUBLIC_API_URL must be an https address in production.');
  }
  return problems;
}

// Throws on the first problem in production. Returns the warnings otherwise.
function assertProdEnv(env = process.env) {
  const problems = checkEnv(env);
  if (env.NODE_ENV === 'production' && problems.length) throw new Error(problems[0]);
  return problems;
}

module.exports = { checkEnv, assertProdEnv };
