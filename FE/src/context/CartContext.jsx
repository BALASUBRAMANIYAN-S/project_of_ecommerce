import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import api from '../lib/api';
import { lineKey, variantLabel, variantPrice } from '../lib/format';
import { useAuth } from './AuthContext';
import { useStore } from './StoreContext';

const CartContext = createContext(null);
const GUEST_KEY = 'shopnest-guest-cart';
const MAX_QTY = 10;

// Older saved carts have no `key`; one product per line then.
const readGuest = () => {
  try {
    const items = JSON.parse(localStorage.getItem(GUEST_KEY));
    return Array.isArray(items) ? items.map((i) => ({ variant: null, ...i, key: i.key || i.product._id })) : [];
  } catch {
    return [];
  }
};
const writeGuest = (items) => {
  try {
    localStorage.setItem(GUEST_KEY, JSON.stringify(items));
  } catch {
    /* storage full or blocked */
  }
};

// What the cart remembers about a product (and its chosen size / colour) for visitors.
const productSummary = (p, v) => ({
  _id: p._id,
  name: p.name,
  slug: p.slug,
  image: p.image || p.images?.[0] || '',
  price: variantPrice(p, v),
  mrp: p.mrp,
  stock: v ? v.stock : p.stock,
  category: p.category,
});

// Visitors keep their cart in the browser; signed-in users keep it on the server.
// When a visitor signs in, the browser cart is moved into their account.
// A line is one product, or one size / colour option of it, identified by `key`.
export const CartProvider = ({ children }) => {
  const { user, ready } = useAuth();
  const { freeShippingMin, shippingFee } = useStore();
  const [serverCart, setServerCart] = useState(null);
  const [guestItems, setGuestItems] = useState(readGuest);
  const [loading, setLoading] = useState(true);
  const lastUser = useRef(undefined); // undefined = not loaded yet, null = visitor

  const refresh = useCallback(async () => {
    const { data } = await api.get('/cart');
    setServerCart(data);
    return data;
  }, []);

  // load (and merge) when the signed-in user changes
  useEffect(() => {
    if (!ready) return;
    const userId = user?._id || null;
    if (lastUser.current === userId && (serverCart || !userId)) return;
    lastUser.current = userId;

    if (!userId) {
      setServerCart(null);
      setLoading(false);
      return;
    }

    setLoading(true);
    const guest = readGuest();
    const request = guest.length
      ? api.post('/cart/merge', {
          items: guest.map((i) => ({ productId: i.product._id, variantId: i.variant?._id || null, quantity: i.quantity })),
        })
      : api.get('/cart');
    request
      .then(({ data }) => {
        setServerCart(data);
        if (guest.length) {
          writeGuest([]);
          setGuestItems([]);
        }
      })
      .catch(() => setServerCart({ items: [], summary: null, hasProblems: false }))
      .finally(() => setLoading(false));
  }, [ready, user, serverCart]);

  const updateGuest = (fn) => {
    setGuestItems((prev) => {
      const next = fn(prev);
      writeGuest(next);
      return next;
    });
  };

  // `variant` is one of product.variants, required when the product has options
  const add = useCallback(
    async (product, quantity = 1, variant = null) => {
      if (user) {
        const { data } = await api.post('/cart/items', { productId: product._id, variantId: variant?._id || null, quantity });
        setServerCart(data);
        return data.notice || null;
      }
      const key = lineKey(product._id, variant?._id);
      const stock = variant ? variant.stock : product.stock;
      let notice = null;
      updateGuest((prev) => {
        const existing = prev.find((i) => i.key === key);
        const wanted = (existing?.quantity || 0) + quantity;
        const allowed = Math.min(wanted, stock, MAX_QTY);
        if (allowed < wanted) notice = `Only ${allowed} can be added for this product`;
        if (existing) return prev.map((i) => (i === existing ? { ...i, quantity: allowed } : i));
        return [
          ...prev,
          {
            key,
            product: productSummary(product, variant),
            variant: variant ? { _id: variant._id, label: variantLabel(variant) } : null,
            quantity: allowed,
          },
        ];
      });
      return notice;
    },
    [user]
  );

  const update = useCallback(
    async (key, quantity) => {
      if (user) {
        const { data } = await api.patch(`/cart/items/${key}`, { quantity });
        setServerCart(data);
        return;
      }
      updateGuest((prev) =>
        quantity <= 0
          ? prev.filter((i) => i.key !== key)
          : prev.map((i) => (i.key === key ? { ...i, quantity: Math.min(quantity, MAX_QTY) } : i))
      );
    },
    [user]
  );

  const remove = useCallback(
    async (key) => {
      if (user) {
        const { data } = await api.delete(`/cart/items/${key}`);
        setServerCart(data);
        return;
      }
      updateGuest((prev) => prev.filter((i) => i.key !== key));
    },
    [user]
  );

  const clearLocal = useCallback(() => {
    setServerCart((c) => (c ? { ...c, items: [], hasProblems: false } : c));
  }, []);

  const value = useMemo(() => {
    let items;
    let summary;
    let hasProblems;
    if (user) {
      items = serverCart?.items || [];
      summary = serverCart?.summary;
      hasProblems = Boolean(serverCart?.hasProblems);
    } else {
      items = guestItems.map((i) => ({
        ...i,
        lineTotal: Math.round(i.product.price * i.quantity * 100) / 100,
        problem: null,
      }));
      hasProblems = false;
    }
    if (!summary) {
      const itemsTotal = Math.round(items.reduce((s, i) => s + i.product.price * i.quantity, 0) * 100) / 100;
      const ship = itemsTotal === 0 || itemsTotal >= freeShippingMin ? 0 : shippingFee;
      summary = {
        itemCount: items.reduce((n, i) => n + i.quantity, 0),
        itemsTotal,
        shippingFee: ship,
        total: Math.round((itemsTotal + ship) * 100) / 100,
        freeShippingMin,
      };
    }
    const count = items.reduce((n, i) => n + i.quantity, 0);
    // quantity of one product (and option) in the cart; without a variant id, all options together
    const quantityOf = (productId, variantId) =>
      variantId === undefined
        ? items.filter((i) => i.product._id === productId).reduce((n, i) => n + i.quantity, 0)
        : items.find((i) => i.key === lineKey(productId, variantId))?.quantity || 0;
    return { items, summary, hasProblems, count, loading, add, update, remove, refresh, clearLocal, quantityOf, MAX_QTY };
  }, [user, serverCart, guestItems, loading, add, update, remove, refresh, clearLocal, freeShippingMin, shippingFee]);

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
};

// eslint-disable-next-line react-refresh/only-export-components
export const useCart = () => useContext(CartContext);
