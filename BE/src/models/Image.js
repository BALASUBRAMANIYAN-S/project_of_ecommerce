const mongoose = require('mongoose');

// Uploaded pictures are kept in MongoDB, so they survive redeploys on hosts
// whose disk is wiped (Render free plan and similar). Max 2 MB each.
const imageSchema = new mongoose.Schema(
  {
    data: { type: Buffer, required: true },
    contentType: { type: String, required: true },
    size: { type: Number, required: true },
    uploadedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Image', imageSchema);
