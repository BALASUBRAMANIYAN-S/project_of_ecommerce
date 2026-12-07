const express = require('express');
const mongoose = require('mongoose');
const { z } = require('zod');
const Cart = require('../models/Cart');
const Product = require('../models/Product');
const validate = require('../middleware/validate');
const HttpError = require('../utils/httpError');
const { requireAuth } = require('../middleware/auth');
const { summarize } = require('../utils/pricing');
const { getSettings } = require('../models/Setting');

const router = express.Router();
router.use(requireAuth);

const MAX_QTY = 10;
const objectId = z.string().refine((v) => mongoose.isValidObjectId(v), 'Invalid product');

// Loads the cart with current product data. Items whose product was removed are
// dropped; items with less stock than asked for are marked so the user can fix them.
const loadCart = async (userId) => {
  const cart = await Cart.findOne({ user: userId }).populate('items.product');
  const settings = await getSettings();
  if (!cart) return { cart: null, view: emptyView(settings) };

  const kept = cart.items.filter((i) => i.product && i.product.isActive);
  if (kept.length !== cart.items.length) {
    cart.items = kept;
    await cart.save();
  }

  const items = kept.map((i) => {
    const p = i.product;
    return {
      product: {
        _id: p._id,
        name: p.name,
        slug: p.slug,
        image: p.images[0] || '',
        price: p.price,
        mrp: p.mrp,
        stock: p.stock,
        category: p.category,
      },
      quantity: i.quantity,
      lineTotal: Math.round(p.price * i.quantity * 100) / 100,
      problem: p.stock === 0 ? 'Out of stock' : p.stock < i.quantity ? `Only ${p.stock} left` : null,
    };
  });

  const okLines = items.filter((i) => !i.problem).map((i) => ({ price: i.product.price, quantity: i.quantity }));
  return { cart, view: { items, summary: summarize(okLines, settings), hasProblems: items.some((i) => i.problem) } };
};

const emptyView = (settings) => ({ items: [], summary: summarize([], settings), hasProblems: false });

const getOrCreate = async (userId) => (await Cart.findOne({ user: userId })) || new Cart({ user: userId, items: [] });

const findActiveProduct = async (id) => {
  const product = await Product.findOne({ _id: id, isActive: true });
  if (!product) throw new HttpError(404, 'This product is no longer available');
  return product;
};

router.get('/', async (req, res) => {
  res.json((await loadCart(req.user._id)).view);
});

router.post(
  '/items',
  validate(z.object({ productId: objectId, quantity: z.coerce.number().int().min(1).max(MAX_QTY).default(1) })),
  async (req, res) => {
    const product = await findActiveProduct(req.body.productId);
    if (product.stock === 0) throw new HttpError(409, 'Sorry, this product is out of stock');

    const cart = await getOrCreate(req.user._id);
    const line = cart.items.find((i) => String(i.product) === String(product._id));
    const wanted = (line ? line.quantity : 0) + req.body.quantity;
    const allowed = Math.min(wanted, product.stock, MAX_QTY);
    if (line) line.quantity = allowed;
    else cart.items.push({ product: product._id, quantity: allowed });
    await cart.save();

    const { view } = await loadCart(req.user._id);
    res.status(201).json({
      ...view,
      notice: allowed < wanted ? `Only ${allowed} can be added for this product` : null,
    });
  }
);

router.patch(
  '/items/:productId',
  validate(z.object({ quantity: z.coerce.number().int().min(0).max(MAX_QTY) })),
  async (req, res) => {
    const cart = await getOrCreate(req.user._id);
    const line = cart.items.find((i) => String(i.product) === req.params.productId);
    if (!line) throw new HttpError(404, 'This item is not in your cart');
    if (req.body.quantity === 0) {
      cart.items = cart.items.filter((i) => i !== line);
    } else {
      const product = await findActiveProduct(req.params.productId);
      if (req.body.quantity > product.stock) throw new HttpError(409, `Only ${product.stock} left in stock`);
      line.quantity = req.body.quantity;
    }
    await cart.save();
    res.json((await loadCart(req.user._id)).view);
  }
);

router.delete('/items/:productId', async (req, res) => {
  await Cart.updateOne({ user: req.user._id }, { $pull: { items: { product: req.params.productId } } });
  res.json((await loadCart(req.user._id)).view);
});

router.delete('/', async (req, res) => {
  await Cart.updateOne({ user: req.user._id }, { $set: { items: [] } });
  res.json(emptyView(await getSettings()));
});

// adds the items a visitor collected before signing in
router.post(
  '/merge',
  validate(z.object({ items: z.array(z.object({ productId: objectId, quantity: z.coerce.number().int().min(1).max(MAX_QTY) })).max(50) })),
  async (req, res) => {
    const cart = await getOrCreate(req.user._id);
    const ids = req.body.items.map((i) => i.productId);
    const products = await Product.find({ _id: { $in: ids }, isActive: true, stock: { $gt: 0 } });
    const byId = Object.fromEntries(products.map((p) => [String(p._id), p]));

    for (const item of req.body.items) {
      const product = byId[item.productId];
      if (!product) continue;
      const line = cart.items.find((i) => String(i.product) === item.productId);
      const qty = Math.min((line ? line.quantity : 0) + item.quantity, product.stock, MAX_QTY);
      if (line) line.quantity = qty;
      else cart.items.push({ product: product._id, quantity: qty });
    }
    await cart.save();
    res.json((await loadCart(req.user._id)).view);
  }
);

module.exports = router;
module.exports.loadCart = loadCart;
