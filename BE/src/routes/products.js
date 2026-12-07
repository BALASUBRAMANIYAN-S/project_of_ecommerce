const express = require('express');
const mongoose = require('mongoose');
const { z } = require('zod');
const Product = require('../models/Product');
const Category = require('../models/Category');
const validate = require('../middleware/validate');
const HttpError = require('../utils/httpError');

const router = express.Router();

const SORTS = {
  newest: { createdAt: -1 },
  price_asc: { price: 1 },
  price_desc: { price: -1 },
  name: { name: 1 },
};

const listSchema = z.object({
  q: z.string().trim().max(100).optional(),
  category: z.string().trim().max(40).optional(),
  minPrice: z.coerce.number().min(0).optional(),
  maxPrice: z.coerce.number().min(0).optional(),
  inStock: z.enum(['true', 'false']).optional(),
  featured: z.enum(['true', 'false']).optional(),
  sort: z.enum(Object.keys(SORTS)).optional().default('newest'),
  page: z.coerce.number().int().min(1).optional().default(1),
  limit: z.coerce.number().int().min(1).max(48).optional().default(12),
});

const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// Builds the product filter from the cleaned query. Used by the shop and by the admin list.
const buildFilter = (query, { includeInactive = false } = {}) => {
  const filter = includeInactive ? {} : { isActive: true };
  if (query.q) {
    const rx = new RegExp(escapeRegex(query.q), 'i');
    filter.$or = [{ name: rx }, { brand: rx }, { description: rx }, { category: rx }];
  }
  if (query.category) filter.category = query.category;
  if (query.minPrice !== undefined || query.maxPrice !== undefined) {
    filter.price = {};
    if (query.minPrice !== undefined) filter.price.$gte = query.minPrice;
    if (query.maxPrice !== undefined) filter.price.$lte = query.maxPrice;
  }
  if (query.inStock === 'true') filter.stock = { $gt: 0 };
  if (query.featured === 'true') filter.featured = true;
  return filter;
};

const paginate = async (filter, query) => {
  const { page, limit, sort } = query;
  const [items, total] = await Promise.all([
    Product.find(filter)
      .sort({ ...SORTS[sort], _id: 1 })
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    Product.countDocuments(filter),
  ]);
  return { items, total, page, pages: Math.max(1, Math.ceil(total / limit)) };
};

router.get('/', validate(listSchema, 'query'), async (req, res) => {
  res.json(await paginate(buildFilter(req.validQuery), req.validQuery));
});

router.get('/categories', async (req, res) => {
  const counts = await Product.aggregate([
    { $match: { isActive: true } },
    { $group: { _id: '$category', count: { $sum: 1 } } },
  ]);
  const byName = Object.fromEntries(counts.map((c) => [c._id, c.count]));
  const categories = await Category.find({ isActive: true }).sort({ sortOrder: 1, name: 1 }).lean();
  res.json(categories.map((c) => ({ name: c.name, image: c.image, count: byName[c.name] || 0 })));
});

// by id or slug
router.get('/:key', async (req, res) => {
  const { key } = req.params;
  const filter = mongoose.isValidObjectId(key) ? { _id: key } : { slug: key.toLowerCase() };
  const product = await Product.findOne({ ...filter, isActive: true }).lean();
  if (!product) throw new HttpError(404, 'Product not found');
  const related = await Product.find({ category: product.category, isActive: true, _id: { $ne: product._id } })
    .sort({ featured: -1, createdAt: -1 })
    .limit(4)
    .lean();
  res.json({ product, related });
});

module.exports = router;
module.exports.listSchema = listSchema;
module.exports.buildFilter = buildFilter;
module.exports.paginate = paginate;
