const Product = require('../models/Product');
const HttpError = require('./httpError');

// Takes the ordered quantities out of stock. Each update only succeeds when
// enough stock is left, so two buyers can never get the last item twice.
// If any item fails, the items already taken are put back.
const reserveStock = async (items) => {
  const done = [];
  for (const item of items) {
    const result = await Product.updateOne(
      { _id: item.product, isActive: true, stock: { $gte: item.quantity } },
      { $inc: { stock: -item.quantity } }
    );
    if (result.modifiedCount !== 1) {
      await releaseStock(done);
      throw new HttpError(409, `Sorry, "${item.name}" doesn't have enough stock left. Please update your cart`);
    }
    done.push(item);
  }
};

const releaseStock = async (items) => {
  for (const item of items) {
    await Product.updateOne({ _id: item.product }, { $inc: { stock: item.quantity } });
  }
};

module.exports = { reserveStock, releaseStock };
