// Entry point for serverless hosting (Vercel). index.js is still used everywhere else.
// A function has no long-running server: the database connection is opened on the first
// request and reused while the instance stays warm, and the job that frees the stock of
// unpaid online orders runs at most every 5 minutes, triggered by incoming requests.
const express = require('express');
const mongoose = require('mongoose');
const connectDB = require('./config/db');
const { getSettings } = require('./models/Setting');
const { expireUnpaidOrders } = require('./routes/orders');
const app = require('./app');

let ready = null;
const ensureDB = () => {
  if (mongoose.connection.readyState === 1) return Promise.resolve();
  if (!ready) {
    ready = connectDB()
      .then(() => getSettings())
      .catch((err) => {
        ready = null; // try again on the next request
        throw err;
      });
  }
  return ready;
};

const SWEEP_EVERY = 5 * 60 * 1000;
let lastSweep = 0;
const sweepIfDue = () => {
  if (Date.now() - lastSweep < SWEEP_EVERY) return;
  lastSweep = Date.now();
  expireUnpaidOrders().catch((err) => console.error('Expire job failed:', err.message));
};

const handler = express();
handler.use(async (req, res, next) => {
  try {
    await ensureDB();
    sweepIfDue();
    next();
  } catch (err) {
    console.error('Database connection failed:', err.message);
    res.status(503).json({ message: 'The store is temporarily unavailable. Please try again in a minute' });
  }
});
handler.use(app);

module.exports = handler;
