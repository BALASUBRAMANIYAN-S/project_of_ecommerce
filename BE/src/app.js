const fs = require('fs');
const path = require('path');
const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const compression = require('compression');
const cookieParser = require('cookie-parser');
const rateLimit = require('express-rate-limit');
const mongoose = require('mongoose');

const env = require('./config/env');
const { razorpayEnabled, RAZORPAY_KEY_ID } = require('./utils/razorpay');
const Category = require('./models/Category');
const Banner = require('./models/Banner');
const Image = require('./models/Image');
const { getSettings } = require('./models/Setting');
const { notFound, errorHandler } = require('./middleware/error');

const app = express();

// behind Render/Railway/Nginx (and Cloudflare) the real client IP comes from X-Forwarded-For
app.set('trust proxy', env.TRUST_PROXY);
app.disable('x-powered-by');

app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'", 'https://checkout.razorpay.com'],
        frameSrc: ["'self'", 'https://api.razorpay.com', 'https://checkout.razorpay.com'],
        connectSrc: ["'self'", 'https://api.razorpay.com', 'https://lumberjack.razorpay.com'],
        imgSrc: ["'self'", 'data:', 'https:'],
        styleSrc: ["'self'", "'unsafe-inline'", 'https://fonts.googleapis.com'],
        fontSrc: ["'self'", 'https://fonts.gstatic.com', 'data:'],
      },
    },
    crossOriginEmbedderPolicy: false,
  })
);

if (env.CLIENT_URLS.length) {
  app.use(cors({ origin: env.CLIENT_URLS, credentials: true }));
}

app.use(compression());
app.use(express.json({ limit: '100kb' }));
app.use(cookieParser());

app.use(
  '/api',
  rateLimit({
    windowMs: 60 * 1000,
    limit: 300,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    message: { message: 'Too many requests. Please slow down' },
  })
);

app.get('/api/health', (req, res) => {
  const db = mongoose.connection.readyState === 1 ? 'up' : 'down';
  res.status(db === 'up' ? 200 : 503).json({ ok: db === 'up', db });
});

// Everything the storefront needs to draw itself: settings, categories and home banners.
app.get('/api/config', async (req, res) => {
  const [settings, categories, banners] = await Promise.all([
    getSettings(),
    Category.find({ isActive: true }).sort({ sortOrder: 1, name: 1 }).select('name image').lean(),
    Banner.find({ isActive: true }).sort({ sortOrder: 1, createdAt: 1 }).select('-isActive -createdAt -updatedAt -__v').lean(),
  ]);
  const { _id, key, __v, createdAt, updatedAt, ...store } = settings;
  res.setHeader('Cache-Control', 'no-cache');
  res.json({
    ...store,
    categories: categories.map((c) => ({ name: c.name, image: c.image })),
    banners,
    razorpayKeyId: razorpayEnabled ? RAZORPAY_KEY_ID : null,
  });
});

// Pictures uploaded by the admin. Each upload gets a new id, so it can be cached forever.
app.get('/api/images/:id', async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).json({ message: 'Image not found' });
  const image = await Image.findById(req.params.id).select('data contentType').lean();
  if (!image) return res.status(404).json({ message: 'Image not found' });
  res.setHeader('Content-Type', image.contentType);
  res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
  res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
  res.send(Buffer.from(image.data.buffer ?? image.data));
});

app.use('/api/auth', require('./routes/auth'));
app.use('/api/products', require('./routes/products'));
app.use('/api/cart', require('./routes/cart'));
app.use('/api/orders', require('./routes/orders'));
app.use('/api/wishlist', require('./routes/wishlist'));
app.use('/api/admin', require('./routes/admin'));
app.use('/api', notFound);

// In production the built React app (FE/dist) is served from here too,
// so the whole store runs as one web service.
const clientDist = path.join(__dirname, '..', '..', 'FE', 'dist');
if (env.isProd && fs.existsSync(path.join(clientDist, 'index.html'))) {
  app.use(express.static(clientDist, { maxAge: '7d', index: false }));
  app.get('/{*path}', (req, res) => {
    res.setHeader('Cache-Control', 'no-cache');
    res.sendFile(path.join(clientDist, 'index.html'));
  });
}

app.use(errorHandler);

module.exports = app;
