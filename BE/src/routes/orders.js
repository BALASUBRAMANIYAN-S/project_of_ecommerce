const express = require('express');
const crypto = require('crypto');
const { z } = require('zod');
const Order = require('../models/Order');
const Cart = require('../models/Cart');
const validate = require('../middleware/validate');
const HttpError = require('../utils/httpError');
const { requireAuth } = require('../middleware/auth');
const { loadCart } = require('./cart');
const { addressSchema } = require('./auth');
const { summarize, toPaise } = require('../utils/pricing');
const { reserveStock, releaseStock } = require('../utils/stock');
const { razorpayEnabled, RAZORPAY_KEY_ID, createRazorpayOrder, isValidSignature } = require('../utils/razorpay');
const { PAYMENT_TIMEOUT_MIN } = require('../config/env');
const { getSettings } = require('../models/Setting');

const router = express.Router();
router.use(requireAuth);

const newOrderNumber = () => {
  const d = new Date();
  const date = `${d.getFullYear() % 100}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`;
  return `OD${date}${crypto.randomInt(100000, 999999)}`;
};

const addHistory = (order, status, note) => {
  order.status = status;
  order.statusHistory.push({ status, note, at: new Date() });
};

// Cancels an order and gives its stock back. A paid order is marked for refund.
const cancelOrder = async (order, note) => {
  if (order.stockReserved) {
    await releaseStock(order.items);
    order.stockReserved = false;
  }
  if (order.paymentStatus === 'paid') order.paymentStatus = 'refund_due';
  // an online payment that never completed is marked failed; COD simply stays unpaid
  else if (order.paymentStatus === 'pending' && order.paymentMethod === 'razorpay') order.paymentStatus = 'failed';
  addHistory(order, 'cancelled', note);
  await order.save();
};

const createSchema = z.object({
  address: addressSchema,
  paymentMethod: z.enum(['cod', 'razorpay']),
});

router.post('/', validate(createSchema), async (req, res) => {
  const { address, paymentMethod } = req.body;
  const settings = await getSettings();
  if (paymentMethod === 'cod' && !settings.codEnabled) {
    throw new HttpError(400, 'Cash on Delivery is not available right now. Please pay online');
  }
  if (paymentMethod === 'razorpay' && !razorpayEnabled) {
    throw new HttpError(400, 'Online payment is not available right now. Please choose Cash on Delivery');
  }

  const { view } = await loadCart(req.user._id);
  if (view.items.length === 0) throw new HttpError(400, 'Your cart is empty');
  if (view.hasProblems) throw new HttpError(409, 'Some items in your cart are out of stock. Please update your cart');

  // only one unpaid online order at a time: give back the stock of an earlier attempt
  const unpaid = await Order.find({ user: req.user._id, status: 'pending_payment' });
  for (const old of unpaid) await cancelOrder(old, 'Replaced by a new checkout');

  const items = view.items.map((i) => ({
    product: i.product._id,
    name: i.product.name,
    variant: i.variant?._id || null,
    variantLabel: i.variant?.label || '',
    image: i.product.image,
    price: i.product.price,
    quantity: i.quantity,
  }));
  const summary = summarize(items, settings);

  await reserveStock(items);

  const order = new Order({
    orderNumber: newOrderNumber(),
    user: req.user._id,
    items,
    shippingAddress: address,
    itemsTotal: summary.itemsTotal,
    shippingFee: summary.shippingFee,
    total: summary.total,
    paymentMethod,
    stockReserved: true,
  });
  addHistory(order, paymentMethod === 'cod' ? 'placed' : 'pending_payment');

  try {
    await order.save();
  } catch (err) {
    await releaseStock(items);
    throw err;
  }

  if (paymentMethod === 'cod') {
    await Cart.updateOne({ user: req.user._id }, { $set: { items: [] } });
    return res.status(201).json({ order });
  }

  let rzpOrder;
  try {
    rzpOrder = await createRazorpayOrder({ amountPaise: toPaise(order.total), receipt: order.orderNumber });
  } catch (err) {
    console.error('Razorpay order failed:', err?.error || err);
    await cancelOrder(order, 'Payment could not be started');
    throw new HttpError(502, 'Could not start the online payment. Please try again or choose Cash on Delivery');
  }
  order.razorpay.orderId = rzpOrder.id;
  await order.save();

  res.status(201).json({
    order,
    razorpay: {
      keyId: RAZORPAY_KEY_ID,
      orderId: rzpOrder.id,
      amount: rzpOrder.amount,
      currency: rzpOrder.currency,
      name: settings.storeName,
      prefill: { name: req.user.name, email: req.user.email, contact: address.phone },
    },
  });
});

const verifySchema = z.object({
  razorpay_order_id: z.string().min(1),
  razorpay_payment_id: z.string().min(1),
  razorpay_signature: z.string().min(1),
});

router.post('/:id/verify', validate(verifySchema), async (req, res) => {
  const order = await Order.findOne({ _id: req.params.id, user: req.user._id });
  if (!order) throw new HttpError(404, 'Order not found');
  if (order.paymentStatus === 'paid') return res.json({ order });

  const ok =
    order.razorpay.orderId === req.body.razorpay_order_id &&
    isValidSignature({
      orderId: req.body.razorpay_order_id,
      paymentId: req.body.razorpay_payment_id,
      signature: req.body.razorpay_signature,
    });
  if (!ok) throw new HttpError(400, 'Payment could not be verified. If money was deducted, it will be refunded');

  order.paymentStatus = 'paid';
  order.razorpay.paymentId = req.body.razorpay_payment_id;

  if (order.status === 'cancelled') {
    // paid after the order timed out: take the stock again if there is still enough
    try {
      await reserveStock(order.items);
      order.stockReserved = true;
      addHistory(order, 'placed', 'Payment received');
    } catch {
      order.paymentStatus = 'refund_due';
      order.statusHistory.push({ status: 'cancelled', note: 'Paid after timeout, items out of stock. Refund due', at: new Date() });
    }
  } else {
    addHistory(order, 'placed', 'Payment received');
  }
  await order.save();
  await Cart.updateOne({ user: req.user._id }, { $set: { items: [] } });
  res.json({ order });
});

router.post('/:id/cancel', validate(z.object({ reason: z.string().trim().max(200).optional() })), async (req, res) => {
  const order = await Order.findOne({ _id: req.params.id, user: req.user._id });
  if (!order) throw new HttpError(404, 'Order not found');
  if (!['pending_payment', 'placed', 'confirmed'].includes(order.status)) {
    throw new HttpError(400, 'This order can no longer be cancelled');
  }
  const note = order.status === 'pending_payment' ? 'Payment not completed' : req.body.reason || 'Cancelled by customer';
  await cancelOrder(order, note);
  res.json({ order });
});

router.get('/mine', async (req, res) => {
  const orders = await Order.find({ user: req.user._id }).sort({ createdAt: -1 }).limit(100).lean();
  res.json(orders);
});

router.get('/:id', async (req, res) => {
  const filter = { _id: req.params.id };
  if (req.user.role !== 'admin') filter.user = req.user._id;
  const order = await Order.findOne(filter).populate('user', 'name email').lean();
  if (!order) throw new HttpError(404, 'Order not found');
  res.json(order);
});

// Cancels online orders that were never paid, so their stock is free again.
const expireUnpaidOrders = async () => {
  const cutoff = new Date(Date.now() - PAYMENT_TIMEOUT_MIN * 60 * 1000);
  const stale = await Order.find({ status: 'pending_payment', createdAt: { $lt: cutoff } });
  for (const order of stale) await cancelOrder(order, 'Payment not completed in time');
  return stale.length;
};

module.exports = router;
module.exports.cancelOrder = cancelOrder;
module.exports.addHistory = addHistory;
module.exports.expireUnpaidOrders = expireUnpaidOrders;
