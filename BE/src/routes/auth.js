const express = require('express');
const rateLimit = require('express-rate-limit');
const { z } = require('zod');
const User = require('../models/User');
const validate = require('../middleware/validate');
const HttpError = require('../utils/httpError');
const { requireAuth, setAuthCookie, clearAuthCookie } = require('../middleware/auth');

const router = express.Router();

// slow down password guessing
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { message: 'Too many attempts. Please wait a few minutes and try again' },
});

const password = z.string().min(8, 'Password must be at least 8 characters').max(100);
const phone = z.string().trim().regex(/^[6-9]\d{9}$/, 'Enter a valid 10-digit mobile number');

const registerSchema = z.object({
  name: z.string().trim().min(2, 'Please enter your name').max(80),
  email: z.email('Enter a valid email address').trim().toLowerCase(),
  password,
});

const loginSchema = z.object({
  email: z.email('Enter a valid email address').trim().toLowerCase(),
  password: z.string().min(1, 'Enter your password'),
});

const profileSchema = z.object({
  name: z.string().trim().min(2, 'Please enter your name').max(80),
  phone: phone.or(z.literal('')).optional(),
});

const passwordSchema = z.object({
  currentPassword: z.string().min(1, 'Enter your current password'),
  newPassword: password,
});

const addressSchema = z.object({
  fullName: z.string().trim().min(2, 'Enter the full name').max(80),
  phone,
  line1: z.string().trim().min(3, 'Enter the address').max(160),
  line2: z.string().trim().max(160).optional().default(''),
  city: z.string().trim().min(2, 'Enter the city').max(60),
  state: z.string().trim().min(2, 'Enter the state').max(60),
  pincode: z.string().trim().regex(/^[1-9]\d{5}$/, 'Enter a valid 6-digit PIN code'),
  isDefault: z.boolean().optional().default(false),
});

router.post('/register', authLimiter, validate(registerSchema), async (req, res) => {
  const exists = await User.exists({ email: req.body.email });
  if (exists) throw new HttpError(409, 'This email is already registered. Please sign in');
  const user = await User.create(req.body);
  setAuthCookie(res, user);
  res.status(201).json({ user: user.toPublic() });
});

router.post('/login', authLimiter, validate(loginSchema), async (req, res) => {
  const user = await User.findOne({ email: req.body.email }).select('+password');
  if (!user || !(await user.checkPassword(req.body.password))) {
    throw new HttpError(401, 'Incorrect email or password');
  }
  setAuthCookie(res, user);
  res.json({ user: user.toPublic() });
});

router.post('/logout', (req, res) => {
  clearAuthCookie(res);
  res.json({ ok: true });
});

router.get('/me', requireAuth, (req, res) => {
  res.json({ user: req.user.toPublic() });
});

router.patch('/me', requireAuth, validate(profileSchema), async (req, res) => {
  req.user.name = req.body.name;
  if (req.body.phone !== undefined) req.user.phone = req.body.phone;
  await req.user.save();
  res.json({ user: req.user.toPublic() });
});

router.patch('/me/password', requireAuth, authLimiter, validate(passwordSchema), async (req, res) => {
  const user = await User.findById(req.user._id).select('+password');
  if (!(await user.checkPassword(req.body.currentPassword))) {
    throw new HttpError(400, 'Current password is incorrect');
  }
  user.password = req.body.newPassword;
  await user.save();
  setAuthCookie(res, user);
  res.json({ ok: true });
});

router.post('/me/addresses', requireAuth, validate(addressSchema), async (req, res) => {
  const user = req.user;
  if (user.addresses.length >= 5) throw new HttpError(400, 'You can save up to 5 addresses');
  const makeDefault = req.body.isDefault || user.addresses.length === 0;
  if (makeDefault) user.addresses.forEach((a) => { a.isDefault = false; });
  user.addresses.push({ ...req.body, isDefault: makeDefault });
  await user.save();
  res.status(201).json({ user: user.toPublic() });
});

router.patch('/me/addresses/:id/default', requireAuth, async (req, res) => {
  const user = req.user;
  const target = user.addresses.id(req.params.id);
  if (!target) throw new HttpError(404, 'Address not found');
  user.addresses.forEach((a) => { a.isDefault = String(a._id) === String(target._id); });
  await user.save();
  res.json({ user: user.toPublic() });
});

router.delete('/me/addresses/:id', requireAuth, async (req, res) => {
  const user = req.user;
  const target = user.addresses.id(req.params.id);
  if (!target) throw new HttpError(404, 'Address not found');
  const wasDefault = target.isDefault;
  target.deleteOne();
  if (wasDefault && user.addresses.length) user.addresses[0].isDefault = true;
  await user.save();
  res.json({ user: user.toPublic() });
});

module.exports = router;
module.exports.addressSchema = addressSchema;
