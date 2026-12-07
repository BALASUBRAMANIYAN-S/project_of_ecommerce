const jwt = require('jsonwebtoken');
const User = require('../models/User');
const HttpError = require('../utils/httpError');
const { JWT_SECRET, JWT_EXPIRES_DAYS, COOKIE_SAMESITE, isProd } = require('../config/env');

const COOKIE_NAME = 'token';

const cookieOptions = () => ({
  httpOnly: true,
  secure: isProd || COOKIE_SAMESITE === 'none',
  sameSite: COOKIE_SAMESITE,
  path: '/',
});

const setAuthCookie = (res, user) => {
  const token = jwt.sign({ sub: String(user._id), role: user.role }, JWT_SECRET, {
    expiresIn: `${JWT_EXPIRES_DAYS}d`,
  });
  res.cookie(COOKIE_NAME, token, { ...cookieOptions(), maxAge: JWT_EXPIRES_DAYS * 24 * 60 * 60 * 1000 });
};

const clearAuthCookie = (res) => res.clearCookie(COOKIE_NAME, cookieOptions());

const readToken = (req) => {
  if (req.cookies?.[COOKIE_NAME]) return req.cookies[COOKIE_NAME];
  const header = req.headers.authorization || '';
  return header.startsWith('Bearer ') ? header.slice(7) : null;
};

// Requires a signed-in user; sets req.user.
const requireAuth = async (req, res, next) => {
  const token = readToken(req);
  if (!token) throw new HttpError(401, 'Please sign in to continue');
  let payload;
  try {
    payload = jwt.verify(token, JWT_SECRET);
  } catch {
    clearAuthCookie(res);
    throw new HttpError(401, 'Your session has expired. Please sign in again');
  }
  const user = await User.findById(payload.sub);
  if (!user) {
    clearAuthCookie(res);
    throw new HttpError(401, 'Account not found');
  }
  req.user = user;
  next();
};

const requireAdmin = (req, res, next) => {
  if (req.user?.role !== 'admin') throw new HttpError(403, 'Admin access only');
  next();
};

module.exports = { requireAuth, requireAdmin, setAuthCookie, clearAuthCookie };
