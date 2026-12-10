const mongoose = require('mongoose');

// One size / colour option of a product, with its own stock and (optionally) its own price.
const variantSchema = new mongoose.Schema({
  size: { type: String, trim: true, maxlength: 30, default: '' },
  color: { type: String, trim: true, maxlength: 30, default: '' },
  // 0 means "same as the product price"
  price: { type: Number, min: 0, default: 0 },
  stock: { type: Number, min: 0, default: 0 },
});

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
    // for products with options this is always the total stock of all options
    stock: { type: Number, required: true, min: 0, default: 0 },
    variants: { type: [variantSchema], default: [] },
    isActive: { type: Boolean, default: true },
    featured: { type: Boolean, default: false },
  },
  { timestamps: true }
);

// keep the product's stock equal to the sum of its options
productSchema.pre('validate', function syncStock() {
  if (this.variants.length) this.stock = this.variants.reduce((n, v) => n + v.stock, 0);
});

productSchema.index({ name: 'text', description: 'text', brand: 'text' });
productSchema.index({ category: 1, isActive: 1, price: 1 });

const slugify = (text) =>
  String(text)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '')
    .slice(0, 80);

// "M / Red", "M" or "Red"
const variantLabel = (v) => (v ? [v.size, v.color].filter(Boolean).join(' / ') : '');
const variantPrice = (product, v) => (v && v.price > 0 ? v.price : product.price);

module.exports = mongoose.model('Product', productSchema);
module.exports.slugify = slugify;
module.exports.variantLabel = variantLabel;
module.exports.variantPrice = variantPrice;
