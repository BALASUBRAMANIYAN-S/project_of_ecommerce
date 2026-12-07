// Admin routes for store content: categories, home page banners, store settings and image uploads.
// Mounted inside the admin router, so every route here already requires an admin.
const express = require('express');
const mongoose = require('mongoose');
const { z } = require('zod');
const Category = require('../models/Category');
const Banner = require('../models/Banner');
const Product = require('../models/Product');
const Image = require('../models/Image');
const { saveSettings, getSettings } = require('../models/Setting');
const validate = require('../middleware/validate');
const HttpError = require('../utils/httpError');
const { razorpayEnabled } = require('../utils/razorpay');

const router = express.Router();

const imageField = z
  .string()
  .trim()
  .max(500)
  .refine((v) => v === '' || v.startsWith('/') || /^https:\/\//.test(v), 'Image must be an uploaded picture, an https:// link or a /file path')
  .optional()
  .default('');

const idList = z.object({ ids: z.array(z.string().refine((v) => mongoose.isValidObjectId(v), 'Invalid id')).max(200) });

const escapeRegex = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/* ---------- categories ---------- */

const categorySchema = z.object({
  name: z.string().trim().min(2, 'Category name must be at least 2 characters').max(40),
  image: imageField,
  isActive: z.boolean().optional().default(true),
});

const nameTaken = (name, exceptId) =>
  Category.exists({ name: new RegExp(`^${escapeRegex(name)}$`, 'i'), ...(exceptId ? { _id: { $ne: exceptId } } : {}) });

router.get('/categories', async (req, res) => {
  const [categories, counts] = await Promise.all([
    Category.find().sort({ sortOrder: 1, name: 1 }).lean(),
    Product.aggregate([{ $group: { _id: '$category', count: { $sum: 1 } } }]),
  ]);
  const byName = Object.fromEntries(counts.map((c) => [c._id, c.count]));
  res.json(categories.map((c) => ({ ...c, productCount: byName[c.name] || 0 })));
});

router.post('/categories', validate(categorySchema), async (req, res) => {
  if (await nameTaken(req.body.name)) throw new HttpError(409, 'A category with this name already exists', { name: 'Name already used' });
  const last = await Category.findOne().sort({ sortOrder: -1 }).lean();
  const category = await Category.create({ ...req.body, sortOrder: (last?.sortOrder ?? -1) + 1 });
  res.status(201).json(category);
});

router.put('/categories/:id', validate(categorySchema), async (req, res) => {
  const category = await Category.findById(req.params.id);
  if (!category) throw new HttpError(404, 'Category not found');
  if (await nameTaken(req.body.name, category._id)) throw new HttpError(409, 'A category with this name already exists', { name: 'Name already used' });
  const oldName = category.name;
  Object.assign(category, req.body);
  await category.save();
  if (oldName !== category.name) {
    // keep products in the renamed category
    await Product.updateMany({ category: oldName }, { $set: { category: category.name } });
  }
  res.json(category);
});

router.patch('/categories/reorder', validate(idList), async (req, res) => {
  await Promise.all(req.body.ids.map((id, i) => Category.updateOne({ _id: id }, { $set: { sortOrder: i } })));
  res.json({ ok: true });
});

router.delete('/categories/:id', async (req, res) => {
  const category = await Category.findById(req.params.id);
  if (!category) throw new HttpError(404, 'Category not found');
  const count = await Product.countDocuments({ category: category.name });
  if (count > 0) {
    throw new HttpError(409, `This category has ${count} product${count === 1 ? '' : 's'}. Move them to another category first, or hide the category instead`);
  }
  await category.deleteOne();
  res.json({ deleted: true });
});

/* ---------- banners ---------- */

const bannerSchema = z.object({
  tag: z.string().trim().max(30).optional().default(''),
  title: z.string().trim().min(2, 'Enter a title').max(80),
  text: z.string().trim().max(160).optional().default(''),
  buttonLabel: z.string().trim().max(30).optional().default('Shop now'),
  link: z
    .string()
    .trim()
    .max(300)
    .refine((v) => (v.startsWith('/') && !v.startsWith('//')) || /^https:\/\//.test(v), 'Link must be a page of the store (starting with /) or an https:// address'),
  image: imageField,
  bgColor: z.string().trim().regex(/^#[0-9a-fA-F]{6}$/, 'Choose a colour').optional().default('#0b5a40'),
  isActive: z.boolean().optional().default(true),
});

router.get('/banners', async (req, res) => {
  res.json(await Banner.find().sort({ sortOrder: 1, createdAt: 1 }).lean());
});

router.post('/banners', validate(bannerSchema), async (req, res) => {
  const last = await Banner.findOne().sort({ sortOrder: -1 }).lean();
  const banner = await Banner.create({ ...req.body, sortOrder: (last?.sortOrder ?? -1) + 1 });
  res.status(201).json(banner);
});

router.put('/banners/:id', validate(bannerSchema), async (req, res) => {
  const banner = await Banner.findByIdAndUpdate(req.params.id, { $set: req.body }, { returnDocument: 'after', runValidators: true });
  if (!banner) throw new HttpError(404, 'Banner not found');
  res.json(banner);
});

router.patch('/banners/reorder', validate(idList), async (req, res) => {
  await Promise.all(req.body.ids.map((id, i) => Banner.updateOne({ _id: id }, { $set: { sortOrder: i } })));
  res.json({ ok: true });
});

router.delete('/banners/:id', async (req, res) => {
  const result = await Banner.deleteOne({ _id: req.params.id });
  if (!result.deletedCount) throw new HttpError(404, 'Banner not found');
  res.json({ deleted: true });
});

/* ---------- store settings ---------- */

const optionalEmail = z.union([z.literal(''), z.email('Enter a valid email address')]);

const settingsSchema = z.object({
  storeName: z.string().trim().min(2, 'Enter the store name').max(40),
  tagline: z.string().trim().max(120).optional().default(''),
  freeShippingMin: z.coerce.number().min(0, 'Cannot be negative').max(1000000),
  shippingFee: z.coerce.number().min(0, 'Cannot be negative').max(10000),
  codEnabled: z.boolean(),
  contactPhone: z.string().trim().max(20).optional().default(''),
  contactEmail: optionalEmail.optional().default(''),
  address: z.string().trim().max(200).optional().default(''),
  announcement: z.string().trim().max(120).optional().default(''),
});

router.get('/settings', async (req, res) => {
  res.json({ ...(await getSettings()), razorpayEnabled });
});

router.put('/settings', validate(settingsSchema), async (req, res) => {
  if (!req.body.codEnabled && !razorpayEnabled) {
    throw new HttpError(400, 'Cash on Delivery cannot be turned off until Razorpay keys are set, or customers could not pay at all');
  }
  res.json({ ...(await saveSettings(req.body)), razorpayEnabled });
});

/* ---------- image upload ---------- */

const MAX_BYTES = 2 * 1024 * 1024;

// recognise the file from its first bytes instead of trusting the name or header
const sniff = (buf) => {
  if (buf.length > 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'image/jpeg';
  if (buf.length > 8 && buf.slice(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'image/png';
  if (buf.length > 12 && buf.toString('ascii', 0, 4) === 'RIFF' && buf.toString('ascii', 8, 12) === 'WEBP') return 'image/webp';
  if (buf.length > 6 && buf.toString('ascii', 0, 4) === 'GIF8') return 'image/gif';
  return null;
};

router.post(
  '/uploads',
  express.raw({ type: ['image/jpeg', 'image/png', 'image/webp', 'image/gif'], limit: MAX_BYTES }),
  async (req, res) => {
    if (!Buffer.isBuffer(req.body) || req.body.length === 0) {
      throw new HttpError(400, 'Choose a JPG, PNG, WebP or GIF picture');
    }
    const contentType = sniff(req.body);
    if (!contentType) throw new HttpError(400, 'This file is not a supported picture. Use JPG, PNG, WebP or GIF');
    const image = await Image.create({ data: req.body, contentType, size: req.body.length, uploadedBy: req.user._id });
    res.status(201).json({ url: `/api/images/${image._id}`, size: image.size });
  }
);

module.exports = router;
