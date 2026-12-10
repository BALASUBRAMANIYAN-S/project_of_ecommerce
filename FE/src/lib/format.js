const inr = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 2, minimumFractionDigits: 0 });

export const formatINR = (value) => inr.format(Number(value) || 0);

export const discountPercent = (price, mrp) => (mrp > price ? Math.round(((mrp - price) / mrp) * 100) : 0);

export const formatDate = (value, withTime = false) =>
  new Date(value).toLocaleString('en-IN', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    ...(withTime ? { hour: 'numeric', minute: '2-digit' } : {}),
  });

export const ORDER_STATUS = {
  pending_payment: { label: 'Awaiting payment', tone: 'amber' },
  placed: { label: 'Placed', tone: 'blue' },
  confirmed: { label: 'Confirmed', tone: 'indigo' },
  shipped: { label: 'Shipped', tone: 'violet' },
  delivered: { label: 'Delivered', tone: 'green' },
  cancelled: { label: 'Cancelled', tone: 'red' },
};

export const PAYMENT_STATUS = {
  pending: { label: 'Payment pending', tone: 'amber' },
  paid: { label: 'Paid', tone: 'green' },
  failed: { label: 'Payment failed', tone: 'red' },
  refund_due: { label: 'Refund due', tone: 'amber' },
  refunded: { label: 'Refunded', tone: 'gray' },
};

export const PAYMENT_METHOD = { cod: 'Cash on Delivery', razorpay: 'Online (Razorpay)' };

// steps shown on the order tracker
export const ORDER_STEPS = ['placed', 'confirmed', 'shipped', 'delivered'];

// Uploaded pictures live on the API (/api/images/<id>). When the API is on another domain
// (VITE_API_URL), point them there.
const API_URL = import.meta.env.VITE_API_URL || '';
export const imageUrl = (src) => {
  if (!src) return '';
  if (API_URL && src.startsWith('/api/')) return API_URL.replace(/\/api\/?$/, '') + src;
  return src;
};

export const productImage = (product) => imageUrl(product?.image || product?.images?.[0]) || '/favicon.svg';

/* ---------- size / colour options ---------- */

// "M / Red", "M" or "Red"
export const variantLabel = (v) => (v ? [v.size, v.color].filter(Boolean).join(' / ') : '');

// an option's price, or the product's when the option has none of its own
export const variantPrice = (product, v) => (v && v.price > 0 ? v.price : product.price);

// a cart line is one product, or one option of it
export const lineKey = (productId, variantId) => (variantId ? `${productId}.${variantId}` : String(productId));

export const hasOptions = (product) => Boolean(product?.variants?.length);

// Lowest price to show on a product card, and whether options cost different amounts.
export const cardPrice = (product) => {
  if (!hasOptions(product)) return { price: product.price, from: false };
  const prices = product.variants.map((v) => variantPrice(product, v));
  const min = Math.min(...prices);
  return { price: min, from: Math.max(...prices) > min };
};

// Colour wash laid over a banner photo so the text stays readable: solid banner colour on
// the left (or bottom on phones) fading to clear, so the photo shows on the other side.
const withAlpha = (hex, alpha) => {
  const h = /^#[0-9a-f]{6}$/i.test(hex || '') ? hex : '#0b5a40';
  return h + Math.round(alpha * 255).toString(16).padStart(2, '0');
};
export const bannerShade = (hex, direction = 'side') =>
  direction === 'side'
    ? `linear-gradient(90deg, ${withAlpha(hex, 0.96)} 0%, ${withAlpha(hex, 0.82)} 38%, ${withAlpha(hex, 0.2)} 72%, ${withAlpha(hex, 0)} 100%)`
    : `linear-gradient(0deg, ${withAlpha(hex, 0.97)} 0%, ${withAlpha(hex, 0.75)} 55%, ${withAlpha(hex, 0.35)} 100%)`;
