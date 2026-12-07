import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import api from '../lib/api';
import { useAuth } from './AuthContext';
import { useStore } from './StoreContext';

const CartContext = createContext(null);
const GUEST_KEY = 'shopnest-guest-cart';
const MAX_QTY = 10;

const readGuest = () => {
  try {
    const items = JSON.parse(localStorage.getItem(GUEST_KEY));
    return Array.isArray(items) ? items : [];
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

const productSummary = (p) => ({
  _id: p._id,
  name: p.name,
  slug: p.slug,
  image: p.image || p.images?.[0] || '',
  price: p.price,
  mrp: p.mrp,
  stock: p.stock,
  category: p.category,
});

// Visitors keep their cart in the browser; signed-in users keep it on the server.
// When a visitor signs in, the browser cart is moved into their account.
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
      ? api.post('/cart/merge', { items: guest.map((i) => ({ productId: i.product._id, quantity: i.quantity })) })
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

  const add = useCallback(
    async (product, quantity = 1) => {
      if (user) {
        const { data } = await api.post('/cart/items', { productId: product._id, quantity });
        setServerCart(data);
        return data.notice || null;
      }
      let notice = null;
      updateGuest((prev) => {
        const existing = prev.find((i) => i.product._id === product._id);
        const wanted = (existing?.quantity || 0) + quantity;
        const allowed = Math.min(wanted, product.stock, MAX_QTY);
        if (allowed < wanted) notice = `Only ${allowed} can be added for this product`;
        if (existing) return prev.map((i) => (i === existing ? { ...i, quantity: allowed } : i));
        return [...prev, { product: productSummary(product), quantity: allowed }];
      });
      return notice;
    },
    [user]
  );

  const update = useCallback(
    async (productId, quantity) => {
      if (user) {
        const { data } = await api.patch(`/cart/items/${productId}`, { quantity });
        setServerCart(data);
        return;
      }
      updateGuest((prev) =>
        quantity <= 0
          ? prev.filter((i) => i.product._id !== productId)
          : prev.map((i) => (i.product._id === productId ? { ...i, quantity: Math.min(quantity, MAX_QTY) } : i))
      );
    },
    [user]
  );

  const remove = useCallback(
    async (productId) => {
      if (user) {
        const { data } = await api.delete(`/cart/items/${productId}`);
        setServerCart(data);
        return;
      }
      updateGuest((prev) => prev.filter((i) => i.product._id !== productId));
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
    const quantityOf = (productId) => items.find((i) => i.product._id === productId)?.quantity || 0;
    return { items, summary, hasProblems, count, loading, add, update, remove, refresh, clearLocal, quantityOf, MAX_QTY };
  }, [user, serverCart, guestItems, loading, add, update, remove, refresh, clearLocal, freeShippingMin, shippingFee]);

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
};

// eslint-disable-next-line react-refresh/only-export-components
export const useCart = () => useContext(CartContext);
