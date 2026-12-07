const mongoose = require('mongoose');

const productSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true, maxlength: 120 },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    description: { type: String, required: true, trim: true, maxlength: 4000 },
    brand: { type: String, trim: true, default: '' },
    // name of a Category; renaming a category updates its products too
    category: { type: String, required: true, trim: true },
    price: { type: Number, required: true, min: 0 },
    // original price, shown crossed out when higher than price
    mrp: { type: Number, min: 0, default: 0 },
    images: { type: [String], default: [] },
    stock: { type: Number, required: true, min: 0, default: 0 },
    isActive: { type: Boolean, default: true },
    featured: { type: Boolean, default: false },
  },
  { timestamps: true }
);

productSchema.index({ name: 'text', description: 'text', brand: 'text' });
productSchema.index({ category: 1, isActive: 1, price: 1 });

const slugify = (text) =>
  String(text)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '')
    .slice(0, 80);

module.exports = mongoose.model('Product', productSchema);
module.exports.slugify = slugify;
