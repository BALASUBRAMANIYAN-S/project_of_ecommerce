const Product = require('../models/Product');
const HttpError = require('./httpError');

// Takes one order line out of stock. The update only succeeds when enough stock
// is left, so two buyers can never get the last item twice. For a size / colour
// option both the option's stock and the product's total go down together.
const takeOne = (item) => {
  if (item.variant) {
    return Product.updateOne(
      { _id: item.product, isActive: true, variants: { $elemMatch: { _id: item.variant, stock: { $gte: item.quantity } } } },
      { $inc: { 'variants.$.stock': -item.quantity, stock: -item.quantity } }
    );
  }
  return Product.updateOne(
    { _id: item.product, isActive: true, stock: { $gte: item.quantity } },
    { $inc: { stock: -item.quantity } }
  );
};

// Takes the ordered quantities out of stock. If any item fails, the items
// already taken are put back.
const reserveStock = async (items) => {
  const done = [];
  for (const item of items) {
    const result = await takeOne(item);
    if (result.modifiedCount !== 1) {
      await releaseStock(done);
      const name = item.variantLabel ? `${item.name} (${item.variantLabel})` : item.name;
      throw new HttpError(409, `Sorry, "${name}" doesn't have enough stock left. Please update your cart`);
    }
    done.push(item);
  }
};

// Puts stock back. If the admin deleted the option in the meantime, there is
// nothing to put it back into, so that line is skipped.
const releaseStock = async (items) => {
  for (const item of items) {
    if (item.variant) {
      await Product.updateOne(
        { _id: item.product, 'variants._id': item.variant },
        { $inc: { 'variants.$.stock': item.quantity, stock: item.quantity } }
      );
    } else {
      await Product.updateOne({ _id: item.product }, { $inc: { stock: item.quantity } });
    }
  }
};

module.exports = { reserveStock, releaseStock };
