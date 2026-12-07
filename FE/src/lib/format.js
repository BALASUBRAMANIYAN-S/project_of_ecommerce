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
