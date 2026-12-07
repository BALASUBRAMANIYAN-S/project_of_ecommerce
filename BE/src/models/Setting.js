const mongoose = require('mongoose');
const env = require('../config/env');

// Store settings the admin can change. There is only one document (key "store").
const settingSchema = new mongoose.Schema(
  {
    key: { type: String, required: true, unique: true, default: 'store' },
    storeName: { type: String, trim: true, default: env.STORE_NAME, maxlength: 40 },
    tagline: { type: String, trim: true, default: '', maxlength: 120 },
    freeShippingMin: { type: Number, min: 0, default: env.FREE_SHIPPING_MIN },
    shippingFee: { type: Number, min: 0, default: env.SHIPPING_FEE },
    codEnabled: { type: Boolean, default: true },
    contactPhone: { type: String, trim: true, default: '' },
    contactEmail: { type: String, trim: true, default: '' },
    address: { type: String, trim: true, default: '', maxlength: 200 },
    announcement: { type: String, trim: true, default: '', maxlength: 120 },
  },
  { timestamps: true }
);

const Setting = mongoose.model('Setting', settingSchema);

// Kept in memory; refreshed whenever the admin saves.
let cache = null;

const getSettings = async () => {
  if (!cache) {
    cache = await Setting.findOneAndUpdate({ key: 'store' }, {}, { upsert: true, returnDocument: 'after', setDefaultsOnInsert: true }).lean();
  }
  return cache;
};

const saveSettings = async (changes) => {
  cache = await Setting.findOneAndUpdate({ key: 'store' }, { $set: changes }, { upsert: true, returnDocument: 'after', setDefaultsOnInsert: true, runValidators: true }).lean();
  return cache;
};

module.exports = Setting;
module.exports.getSettings = getSettings;
module.exports.saveSettings = saveSettings;
