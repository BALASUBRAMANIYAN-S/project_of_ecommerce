const express = require('express');
const mongoose = require('mongoose');
const { z } = require('zod');
const User = require('../models/User');
const Product = require('../models/Product');
const validate = require('../middleware/validate');
const HttpError = require('../utils/httpError');
const { requireAuth } = require('../middleware/auth');

const router = express.Router();
router.use(requireAuth);

const MAX_ITEMS = 100;
const CARD_FIELDS = 'name slug brand category price mrp images stock variants';

// The saved products that are still for sale, newest first.
const view = async (userId) => {
  const user = await User.findById(userId).select('wishlist').lean();
  const ids = (user?.wishlist || []).map(String);
  const products = await Product.find({ _id: { $in: ids }, isActive: true }).select(CARD_FIELDS).lean();
  const byId = Object.fromEntries(products.map((p) => [String(p._id), p]));
  const items = ids.reverse().map((id) => byId[id]).filter(Boolean);
  return { ids: items.map((p) => String(p._id)), items };
};

const checkId = (id) => {
  if (!mongoose.isValidObjectId(id)) throw new HttpError(404, 'Product not found');
};

router.get('/', async (req, res) => {
  res.json(await view(req.user._id));
});

// adds the products a visitor saved before signing in
router.post(
  '/merge',
  validate(z.object({ productIds: z.array(z.string().refine((v) => mongoose.isValidObjectId(v))).max(MAX_ITEMS) })),
  async (req, res) => {
    const existing = await Product.find({ _id: { $in: req.body.productIds }, isActive: true }).select('_id').lean();
    const valid = new Set(existing.map((p) => String(p._id)));
    const current = (req.user.wishlist || []).map(String);
    const added = req.body.productIds.filter((id) => valid.has(id) && !current.includes(id));
    const next = [...current, ...new Set(added)].slice(-MAX_ITEMS);
    await User.updateOne({ _id: req.user._id }, { $set: { wishlist: next } });
    res.json(await view(req.user._id));
  }
);

router.post('/:productId', async (req, res) => {
  checkId(req.params.productId);
  if (!(await Product.exists({ _id: req.params.productId, isActive: true }))) {
    throw new HttpError(404, 'This product is no longer available');
  }
  const count = req.user.wishlist?.length || 0;
  if (count >= MAX_ITEMS && !req.user.wishlist.some((id) => String(id) === req.params.productId)) {
    throw new HttpError(400, `Your wishlist can hold up to ${MAX_ITEMS} products`);
  }
  // remove then add, so a product saved again moves to the top
  await User.updateOne({ _id: req.user._id }, { $pull: { wishlist: req.params.productId } });
  await User.updateOne({ _id: req.user._id }, { $push: { wishlist: req.params.productId } });
  res.status(201).json(await view(req.user._id));
});

router.delete('/:productId', async (req, res) => {
  checkId(req.params.productId);
  await User.updateOne({ _id: req.user._id }, { $pull: { wishlist: req.params.productId } });
  res.json(await view(req.user._id));
});

module.exports = router;
