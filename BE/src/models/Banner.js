const mongoose = require('mongoose');

// A slide in the home page banner slider.
const bannerSchema = new mongoose.Schema(
  {
    tag: { type: String, trim: true, default: '', maxlength: 30 },
    title: { type: String, required: true, trim: true, maxlength: 80 },
    text: { type: String, trim: true, default: '', maxlength: 160 },
    buttonLabel: { type: String, trim: true, default: 'Shop now', maxlength: 30 },
    // page inside the store, e.g. /products?category=Mobiles
    link: { type: String, trim: true, default: '/products' },
    image: { type: String, default: '' },
    bgColor: { type: String, default: '#0b5a40' },
    sortOrder: { type: Number, default: 0 },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Banner', bannerSchema);
