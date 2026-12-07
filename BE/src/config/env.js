const path = require('path');
require('dotenv').config({ path: path.join(__dirname, '..', '..', '.env'), quiet: true });

const isProd = process.env.NODE_ENV === 'production';

const need = (key, devFallback) => {
  const value = process.env[key];
  if (value) return value;
  if (isProd || devFallback === undefined) {
    throw new Error(`Missing required environment variable: ${key}`);
  }
  return devFallback;
};

module.exports = {
  isProd,
  PORT: Number(process.env.PORT) || 3000,
  MONGODB_URI: need('MONGODB_URI', 'mongodb://127.0.0.1:27017/shopnest'),
  JWT_SECRET: need('JWT_SECRET', 'dev-only-secret-change-me'),
  JWT_EXPIRES_DAYS: Number(process.env.JWT_EXPIRES_DAYS) || 7,

  // Frontend address(es) allowed to call the API from another domain, comma separated.
  // Not needed when Express serves the built frontend itself.
  CLIENT_URLS: (process.env.CLIENT_URL || '').split(',').map((s) => s.trim()).filter(Boolean),
  // 'lax' when frontend and API share a domain, 'none' when they are on different domains.
  COOKIE_SAMESITE: process.env.COOKIE_SAMESITE || 'lax',
  // proxies in front of the server: 1 on Render alone, 2 behind the Cloudflare Pages proxy
  TRUST_PROXY: Number(process.env.TRUST_PROXY) || 1,

  RAZORPAY_KEY_ID: process.env.RAZORPAY_KEY_ID || '',
  RAZORPAY_KEY_SECRET: process.env.RAZORPAY_KEY_SECRET || '',

  ADMIN_NAME: process.env.ADMIN_NAME || 'Store Admin',
  ADMIN_EMAIL: process.env.ADMIN_EMAIL || '',
  ADMIN_PASSWORD: process.env.ADMIN_PASSWORD || '',

  STORE_NAME: process.env.STORE_NAME || 'ShopNest',
  FREE_SHIPPING_MIN: Number(process.env.FREE_SHIPPING_MIN) || 499,
  SHIPPING_FEE: Number(process.env.SHIPPING_FEE) || 49,
  // unpaid online orders give their stock back after this many minutes
  PAYMENT_TIMEOUT_MIN: Number(process.env.PAYMENT_TIMEOUT_MIN) || 30,
};
