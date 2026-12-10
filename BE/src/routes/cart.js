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

const { variantLabel, variantPrice } = Product;

const router = express.Router();
router.use(requireAuth);

const MAX_QTY = 10;
const objectId = z.string().refine((v) => mongoose.isValidObjectId(v), 'Invalid product');
const optionalVariant = z
  .string()
  .refine((v) => mongoose.isValidObjectId(v), 'Invalid option')
  .nullish()
  .transform((v) => v || null);

// A cart line is one product, or one size / colour option of a product.
// Its key is "<productId>" or "<productId>.<variantId>".
const lineKey = (productId, variantId) => (variantId ? `${productId}.${variantId}` : String(productId));
const parseKey = (key) => {
  const [productId, variantId = null] = String(key).split('.');
  if (!mongoose.isValidObjectId(productId) || (variantId && !mongoose.isValidObjectId(variantId))) {
    throw new HttpError(404, 'This item is not in your cart');
  }
  return { productId, variantId };
};
const sameLine = (item, productId, variantId) =>
  String(item.product?._id || item.product) === String(productId) && String(item.variant || '') === String(variantId || '');

// Loads the cart with current product data. Items whose product or option was removed
// are dropped; items with less stock than asked for are marked so the user can fix them.
const loadCart = async (userId) => {
  const cart = await Cart.findOne({ user: userId }).populate('items.product');
  const settings = await getSettings();
  if (!cart) return { cart: null, view: emptyView(settings) };

  const kept = cart.items.filter((i) => i.product && i.product.isActive && (!i.variant || i.product.variants.id(i.variant)));
  if (kept.length !== cart.items.length) {
    cart.items = kept;
    await cart.save();
  }

  const items = kept.map((i) => {
    const p = i.product;
    const v = i.variant ? p.variants.id(i.variant) : null;
    const price = variantPrice(p, v);
    const stock = v ? v.stock : p.stock;
    const needsOption = !v && p.variants.length > 0;
    return {
      key: lineKey(p._id, v?._id),
      product: {
        _id: p._id,
        name: p.name,
        slug: p.slug,
        image: p.images[0] || '',
        price,
        mrp: p.mrp,
        stock,
        category: p.category,
      },
      variant: v ? { _id: v._id, label: variantLabel(v) } : null,
      quantity: i.quantity,
      lineTotal: Math.round(price * i.quantity * 100) / 100,
      problem: needsOption
        ? 'Please remove this and add it again with a size or colour'
        : stock === 0
          ? 'Out of stock'
          : stock < i.quantity
            ? `Only ${stock} left`
            : null,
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

// The option a customer picked, checked against the product.
const findVariant = (product, variantId) => {
  if (!variantId) {
    if (product.variants.length) throw new HttpError(400, 'Please choose a size or colour first');
    return null;
  }
  const v = product.variants.id(variantId);
  if (!v) throw new HttpError(404, 'This size or colour is no longer available');
  return v;
};

router.get('/', async (req, res) => {
  res.json((await loadCart(req.user._id)).view);
});

router.post(
  '/items',
  validate(
    z.object({
      productId: objectId,
      variantId: optionalVariant,
      quantity: z.coerce.number().int().min(1).max(MAX_QTY).default(1),
    })
  ),
  async (req, res) => {
    const product = await findActiveProduct(req.body.productId);
    const variant = findVariant(product, req.body.variantId);
    const stock = variant ? variant.stock : product.stock;
    if (stock === 0) throw new HttpError(409, 'Sorry, this is out of stock');

    const cart = await getOrCreate(req.user._id);
    const line = cart.items.find((i) => sameLine(i, product._id, variant?._id));
    const wanted = (line ? line.quantity : 0) + req.body.quantity;
    const allowed = Math.min(wanted, stock, MAX_QTY);
    if (line) line.quantity = allowed;
    else cart.items.push({ product: product._id, variant: variant?._id || null, quantity: allowed });
    await cart.save();

    const { view } = await loadCart(req.user._id);
    res.status(201).json({
      ...view,
      notice: allowed < wanted ? `Only ${allowed} can be added for this product` : null,
    });
  }
);

router.patch(
  '/items/:key',
  validate(z.object({ quantity: z.coerce.number().int().min(0).max(MAX_QTY) })),
  async (req, res) => {
    const { productId, variantId } = parseKey(req.params.key);
    const cart = await getOrCreate(req.user._id);
    const line = cart.items.find((i) => sameLine(i, productId, variantId));
    if (!line) throw new HttpError(404, 'This item is not in your cart');
    if (req.body.quantity === 0) {
      cart.items = cart.items.filter((i) => i !== line);
    } else {
      const product = await findActiveProduct(productId);
      const variant = variantId ? findVariant(product, variantId) : null;
      const stock = variant ? variant.stock : product.stock;
      if (req.body.quantity > stock) throw new HttpError(409, `Only ${stock} left in stock`);
      line.quantity = req.body.quantity;
    }
    await cart.save();
    res.json((await loadCart(req.user._id)).view);
  }
);

router.delete('/items/:key', async (req, res) => {
  const { productId, variantId } = parseKey(req.params.key);
  // variant: null also matches older cart lines that have no variant field
  await Cart.updateOne({ user: req.user._id }, { $pull: { items: { product: productId, variant: variantId } } });
  res.json((await loadCart(req.user._id)).view);
});

router.delete('/', async (req, res) => {
  await Cart.updateOne({ user: req.user._id }, { $set: { items: [] } });
  res.json(emptyView(await getSettings()));
});

// adds the items a visitor collected before signing in
router.post(
  '/merge',
  validate(
    z.object({
      items: z
        .array(z.object({ productId: objectId, variantId: optionalVariant, quantity: z.coerce.number().int().min(1).max(MAX_QTY) }))
        .max(50),
    })
  ),
  async (req, res) => {
    const cart = await getOrCreate(req.user._id);
    const ids = req.body.items.map((i) => i.productId);
    const products = await Product.find({ _id: { $in: ids }, isActive: true, stock: { $gt: 0 } });
    const byId = Object.fromEntries(products.map((p) => [String(p._id), p]));

    for (const item of req.body.items) {
      const product = byId[item.productId];
      if (!product) continue;
      const variant = item.variantId ? product.variants.id(item.variantId) : null;
      // skip lines whose option is gone, or that need an option but have none
      if (item.variantId ? !variant : product.variants.length) continue;
      const stock = variant ? variant.stock : product.stock;
      if (stock === 0) continue;
      const line = cart.items.find((i) => sameLine(i, product._id, variant?._id));
      const qty = Math.min((line ? line.quantity : 0) + item.quantity, stock, MAX_QTY);
      if (line) line.quantity = qty;
      else cart.items.push({ product: product._id, variant: variant?._id || null, quantity: qty });
    }
    await cart.save();
    res.json((await loadCart(req.user._id)).view);
  }
);

module.exports = router;
module.exports.loadCart = loadCart;
