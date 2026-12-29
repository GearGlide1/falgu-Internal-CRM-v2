'use strict';
// Logins: one per person, login ID = 10-digit mobile number (an email can be used too, when the
// login has one). Staff password policy (owner's choice): mobile number + "@falgus", the same rule
// for every sales, ops and admin login, restored by an admin reset. STAFF_PASSWORD, if set, replaces
// it for everyone. Passwords are stored only as bcrypt hashes. A token stops working when the login
// is switched off or its password is reset (tokenVersion).
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { ApiError, forbidden } = require('./util');

const TOKEN_DAYS = 30;
const defaultPassword = phone => process.env.STAFF_PASSWORD || `${phone}@falgus`;
const hashPassword = pw => bcrypt.hash(String(pw), 10);
const checkPassword = (pw, hash) => bcrypt.compare(String(pw || ''), hash || '');

// One fixed hash so an unknown login costs the same time as a wrong password.
const DUMMY_HASH = '$2a$10$CwTycUXWue0Thq9StjUM0uJ8.6m2GZ3K0N2uGZ6y5o1o8GQ0Q6V0S';

function secret() {
  const s = process.env.JWT_SECRET;
  if (!s || s.length < 32) throw new Error('Set JWT_SECRET to a random string of at least 32 characters');
  return s;
}
const signToken = user => jwt.sign({ sub: user._id, tv: user.tokenVersion }, secret(), { expiresIn: TOKEN_DAYS + 'd' });

const publicUser = u => u && ({
  id: u._id, name: u.name, phone: u.phone, loginId: u.phone, email: u.email || '', team: u.team, active: u.active,
  createdAt: u.createdAt, createdBy: u.createdBy, resetAt: u.resetAt || null, lastLoginAt: u.lastLoginAt || null
});
const who = u => ({ id: u._id, name: u.name, team: u.team });

// Express middleware: loads the login from the token on every request.
function requireLogin(c) {
  return async (req, res, next) => {
    try {
      const m = /^Bearer (.+)$/.exec(req.get('authorization') || '');
      if (!m) throw new ApiError(401, 'auth', 'Please log in again');
      let payload;
      try { payload = jwt.verify(m[1], secret()); } catch { throw new ApiError(401, 'auth', 'Please log in again'); }
      const user = await c.users.findOne({ _id: payload.sub });
      if (!user || !user.active || user.tokenVersion !== payload.tv) throw new ApiError(401, 'auth', 'Please log in again');
      req.user = user;
      next();
    } catch (e) { next(e); }
  };
}

const allow = (...teams) => (req, res, next) => (teams.includes(req.user.team) ? next() : next(forbidden()));

module.exports = { TOKEN_DAYS, defaultPassword, hashPassword, checkPassword, DUMMY_HASH, secret, signToken, publicUser, who, requireLogin, allow };
