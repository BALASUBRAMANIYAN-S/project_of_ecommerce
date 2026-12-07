// Money is added in paise (whole numbers) to avoid floating point errors.
const toPaise = (rupees) => Math.round(Number(rupees) * 100);
const toRupees = (paise) => Math.round(paise) / 100;

// lines: [{ price, quantity }]; settings: store settings (delivery fee rules)
const summarize = (lines, settings) => {
  const itemsPaise = lines.reduce((sum, l) => sum + toPaise(l.price) * l.quantity, 0);
  const itemsTotal = toRupees(itemsPaise);
  const shippingFee = itemsTotal === 0 || itemsTotal >= settings.freeShippingMin ? 0 : settings.shippingFee;
  return {
    itemCount: lines.reduce((n, l) => n + l.quantity, 0),
    itemsTotal,
    shippingFee,
    total: toRupees(itemsPaise + toPaise(shippingFee)),
    freeShippingMin: settings.freeShippingMin,
  };
};

module.exports = { toPaise, toRupees, summarize };
