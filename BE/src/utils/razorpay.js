const crypto = require('crypto');
const Razorpay = require('razorpay');
const { RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET } = require('../config/env');

const enabled = Boolean(RAZORPAY_KEY_ID && RAZORPAY_KEY_SECRET);
const client = enabled ? new Razorpay({ key_id: RAZORPAY_KEY_ID, key_secret: RAZORPAY_KEY_SECRET }) : null;

const createRazorpayOrder = ({ amountPaise, receipt }) =>
  client.orders.create({ amount: amountPaise, currency: 'INR', receipt, payment_capture: true });

// Razorpay signs "<order_id>|<payment_id>" with the key secret.
// A matching signature proves the payment really came from Razorpay.
const isValidSignature = ({ orderId, paymentId, signature }) => {
  if (!enabled || !orderId || !paymentId || !signature) return false;
  const expected = crypto.createHmac('sha256', RAZORPAY_KEY_SECRET).update(`${orderId}|${paymentId}`).digest('hex');
  const a = Buffer.from(expected);
  const b = Buffer.from(String(signature));
  return a.length === b.length && crypto.timingSafeEqual(a, b);
};

module.exports = { razorpayEnabled: enabled, RAZORPAY_KEY_ID, createRazorpayOrder, isValidSignature };
