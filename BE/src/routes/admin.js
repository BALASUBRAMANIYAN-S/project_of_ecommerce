const express = require('express');
const mongoose = require('mongoose');
const { z } = require('zod');
const Product = require('../models/Product');
const Order = require('../models/Order');
const User = require('../models/User');
const Category = require('../models/Category');
const validate = require('../middleware/validate');
const HttpError = require('../utils/httpError');
const { requireAuth, requireAdmin } = require('../middleware/auth');
const { listSchema, buildFilter, paginate } = require('./products');
const { cancelOrder, addHistory } = require('./orders');

const router = express.Router();
router.use(requireAuth, requireAdmin);

/* ---------- dashboard ---------- */

router.get('/stats', async (req, res) => {
  const since = new Date();
  since.setHours(0, 0, 0, 0);
  since.setDate(since.getDate() - 6);

  const counted = { status: { $nin: ['cancelled', 'pending_payment'] } };

  const [revenue, byStatus, daily, products, lowStock, customers, recent] = await Promise.all([
    Order.aggregate([{ $match: counted }, { $group: { _id: null, total: { $sum: '$total' }, count: { $sum: 1 } } }]),
    Order.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]),
    Order.aggregate([
      { $match: { ...counted, createdAt: { $gte: since } } },
      {
        $group: {
          _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt', timezone: 'Asia/Kolkata' } },
          total: { $sum: '$total' },
          count: { $sum: 1 },
        },
      },
    ]),
    Product.countDocuments({ isActive: true }),
    Product.find({ isActive: true, stock: { $lte: 5 } }).sort({ stock: 1 }).limit(8).select('name stock images').lean(),
    User.countDocuments({ role: 'customer' }),
    Order.find({ status: { $ne: 'pending_payment' } }).sort({ createdAt: -1 }).limit(6).populate('user', 'name').lean(),
  ]);

  // fill missing days with zero so the chart always has 7 bars
  const days = [];
  for (let i = 0; i < 7; i++) {
    const d = new Date(since);
    d.setDate(since.getDate() + i);
    const key = d.toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
    const hit = daily.find((x) => x._id === key);
    days.push({ date: key, total: hit ? hit.total : 0, count: hit ? hit.count : 0 });
  }

  res.json({
    revenue: revenue[0]?.total || 0,
    orders: revenue[0]?.count || 0,
    byStatus: Object.fromEntries(byStatus.map((s) => [s._id, s.count])),
    days,
    products,
    customers,
    lowStock,
    recent,
  });
});

/* ---------- products ---------- */

const objectIdString = z.string().refine((v) => mongoose.isValidObjectId(v), 'Invalid option');

// One size / colour option. An existing option keeps its _id, so carts and
// orders that point at it stay correct after the product is edited.
const variantInput = z
  .object({
    _id: objectIdString.optional(),
    size: z.string().trim().max(30).optional().default(''),
    color: z.string().trim().max(30).optional().default(''),
    price: z.coerce.number().min(0).max(10000000).optional().default(0),
    stock: z.coerce.number().int('Stock must be a whole number').min(0).max(100000),
  })
  .refine((v) => v.size || v.color, 'Each option needs a size or a colour');

const productSchema = z.object({
  name: z.string().trim().min(2, 'Enter the product name').max(120),
  description: z.string().trim().min(10, 'Description should be at least 10 characters').max(4000),
  brand: z.string().trim().max(60).optional().default(''),
  category: z.string().trim().min(1, 'Choose a category').max(40),
  price: z.coerce.number().positive('Price must be more than 0').max(10000000),
  mrp: z.coerce.number().min(0).max(10000000).optional().default(0),
  stock: z.coerce.number().int('Stock must be a whole number').min(0).max(100000),
  images: z
    .array(z.string().trim().refine((v) => v.startsWith('/') || /^https:\/\//.test(v), 'Image must be an https:// link or a /file path'))
    .max(8)
    .optional()
    .default([]),
  isActive: z.boolean().optional().default(true),
  featured: z.boolean().optional().default(false),
  variants: z
    .array(variantInput)
    .max(50, 'A product can have up to 50 options')
    .optional()
    .default([])
    .superRefine((list, ctx) => {
      const seen = new Set();
      list.forEach((v, i) => {
        const key = `${v.size.toLowerCase()}|${v.color.toLowerCase()}`;
        if (seen.has(key)) ctx.addIssue({ code: 'custom', path: [i], message: 'The same size and colour is listed twice' });
        seen.add(key);
      });
    }),
});

const checkCategory = async (name) => {
  if (!(await Category.exists({ name }))) throw new HttpError(400, `Category "${name}" does not exist`, { category: 'Choose a category' });
};

const uniqueSlug = async (name, exceptId) => {
  const base = Product.slugify(name) || 'product';
  let slug = base;
  for (let n = 2; await Product.exists({ slug, ...(exceptId ? { _id: { $ne: exceptId } } : {}) }); n++) {
    slug = `${base}-${n}`;
  }
  return slug;
};

router.get('/products', validate(listSchema.extend({ status: z.enum(['active', 'hidden']).optional() }), 'query'), async (req, res) => {
  const filter = buildFilter(req.validQuery, { includeInactive: true });
  if (req.validQuery.status) filter.isActive = req.validQuery.status === 'active';
  res.json(await paginate(filter, req.validQuery));
});

router.get('/products/:id', async (req, res) => {
  const product = await Product.findById(req.params.id).lean();
  if (!product) throw new HttpError(404, 'Product not found');
  res.json(product);
});

router.post('/products', validate(productSchema), async (req, res) => {
  await checkCategory(req.body.category);
  const product = await Product.create({ ...req.body, slug: await uniqueSlug(req.body.name) });
  res.status(201).json(product);
});

router.put('/products/:id', validate(productSchema), async (req, res) => {
  await checkCategory(req.body.category);
  const product = await Product.findById(req.params.id);
  if (!product) throw new HttpError(404, 'Product not found');
  if (product.name !== req.body.name) product.slug = await uniqueSlug(req.body.name, product._id);
  Object.assign(product, req.body);
  await product.save();
  res.json(product);
});

// Products that appear in orders are hidden instead of deleted, so old orders stay intact.
router.delete('/products/:id', async (req, res) => {
  const product = await Product.findById(req.params.id);
  if (!product) throw new HttpError(404, 'Product not found');
  const used = await Order.exists({ 'items.product': product._id });
  if (used) {
    product.isActive = false;
    await product.save();
    return res.json({ hidden: true, message: 'This product has orders, so it was hidden instead of deleted' });
  }
  await product.deleteOne();
  res.json({ deleted: true });
});

/* ---------- orders ---------- */

const NEXT_STATUS = {
  placed: ['confirmed', 'cancelled'],
  confirmed: ['shipped', 'cancelled'],
  shipped: ['delivered'],
  pending_payment: ['cancelled'],
  delivered: [],
  cancelled: [],
};

const orderListSchema = z.object({
  status: z.enum(Order.STATUSES).optional(),
  q: z.string().trim().max(60).optional(),
  page: z.coerce.number().int().min(1).optional().default(1),
  limit: z.coerce.number().int().min(1).max(50).optional().default(20),
});

router.get('/orders', validate(orderListSchema, 'query'), async (req, res) => {
  const { status, q, page, limit } = req.validQuery;
  const filter = {};
  if (status) filter.status = status;
  else filter.status = { $ne: 'pending_payment' };
  if (q) {
    const rx = new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    const users = await User.find({ $or: [{ name: rx }, { email: rx }] }).select('_id').lean();
    filter.$or = [{ orderNumber: rx }, { 'shippingAddress.fullName': rx }, { user: { $in: users.map((u) => u._id) } }];
  }
  const [items, total] = await Promise.all([
    Order.find(filter).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).populate('user', 'name email').lean(),
    Order.countDocuments(filter),
  ]);
  res.json({ items, total, page, pages: Math.max(1, Math.ceil(total / limit)), nextStatus: NEXT_STATUS });
});

router.patch(
  '/orders/:id/status',
  validate(z.object({ status: z.enum(Order.STATUSES), note: z.string().trim().max(200).optional() })),
  async (req, res) => {
    const order = await Order.findById(req.params.id);
    if (!order) throw new HttpError(404, 'Order not found');
    const { status, note } = req.body;
    if (!NEXT_STATUS[order.status].includes(status)) {
      throw new HttpError(400, `An order that is "${order.status}" cannot be changed to "${status}"`);
    }
    if (status === 'cancelled') {
      await cancelOrder(order, note || 'Cancelled by store');
    } else {
      addHistory(order, status, note);
      if (status === 'delivered' && order.paymentMethod === 'cod') order.paymentStatus = 'paid';
      await order.save();
    }
    res.json(order);
  }
);

router.patch('/orders/:id/refunded', async (req, res) => {
  const order = await Order.findById(req.params.id);
  if (!order) throw new HttpError(404, 'Order not found');
  if (order.paymentStatus !== 'refund_due') throw new HttpError(400, 'This order has no refund due');
  order.paymentStatus = 'refunded';
  order.statusHistory.push({ status: order.status, note: 'Refund completed', at: new Date() });
  await order.save();
  res.json(order);
});

/* ---------- customers ---------- */

router.get('/users', async (req, res) => {
  const users = await User.find().sort({ createdAt: -1 }).limit(200).lean();
  const counts = await Order.aggregate([
    { $match: { status: { $nin: ['cancelled', 'pending_payment'] } } },
    { $group: { _id: '$user', orders: { $sum: 1 }, spent: { $sum: '$total' } } },
  ]);
  const byUser = Object.fromEntries(counts.map((c) => [String(c._id), c]));
  res.json(
    users.map((u) => ({
      _id: u._id,
      name: u.name,
      email: u.email,
      phone: u.phone,
      role: u.role,
      createdAt: u.createdAt,
      orders: byUser[String(u._id)]?.orders || 0,
      spent: byUser[String(u._id)]?.spent || 0,
    }))
  );
});

router.use(require('./adminContent'));

module.exports = router;
