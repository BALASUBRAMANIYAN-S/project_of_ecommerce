import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import api from '../lib/api';
import { useAuth } from './AuthContext';

const WishlistContext = createContext(null);
const GUEST_KEY = 'shopnest-guest-wishlist';
const MAX_ITEMS = 100;

// what a product card needs, kept for visitors in the browser
const cardSummary = (p) => ({
  _id: p._id,
  name: p.name,
  slug: p.slug,
  brand: p.brand,
  category: p.category,
  price: p.price,
  mrp: p.mrp,
  images: p.images?.slice(0, 1) || [],
  stock: p.stock,
  variants: p.variants || [],
});

const readGuest = () => {
  try {
    const items = JSON.parse(localStorage.getItem(GUEST_KEY));
    return Array.isArray(items) ? items.filter((p) => p && p._id) : [];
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

// Visitors keep saved products in the browser; signed-in users keep them on their
// account. When a visitor signs in, the saved products move into the account.
export const WishlistProvider = ({ children }) => {
  const { user, ready } = useAuth();
  const [serverItems, setServerItems] = useState(null);
  const [guestItems, setGuestItems] = useState(readGuest);
  const [loading, setLoading] = useState(true);
  const lastUser = useRef(undefined);

  useEffect(() => {
    if (!ready) return;
    const userId = user?._id || null;
    if (lastUser.current === userId) return;
    lastUser.current = userId;

    if (!userId) {
      setServerItems(null);
      setLoading(false);
      return;
    }
    setLoading(true);
    const guest = readGuest();
    const request = guest.length
      ? api.post('/wishlist/merge', { productIds: guest.map((p) => p._id) })
      : api.get('/wishlist');
    request
      .then(({ data }) => {
        setServerItems(data.items);
        if (guest.length) {
          writeGuest([]);
          setGuestItems([]);
        }
      })
      .catch(() => setServerItems([]))
      .finally(() => setLoading(false));
  }, [ready, user]);

  const items = useMemo(() => (user ? serverItems || [] : guestItems), [user, serverItems, guestItems]);
  const ids = useMemo(() => new Set(items.map((p) => String(p._id))), [items]);

  // returns true when the product is now saved, false when it was removed
  const toggle = useCallback(
    async (product) => {
      const id = String(product._id);
      const saved = ids.has(id);
      if (user) {
        const { data } = saved ? await api.delete(`/wishlist/${id}`) : await api.post(`/wishlist/${id}`);
        setServerItems(data.items);
        return !saved;
      }
      setGuestItems((prev) => {
        const next = saved ? prev.filter((p) => String(p._id) !== id) : [cardSummary(product), ...prev].slice(0, MAX_ITEMS);
        writeGuest(next);
        return next;
      });
      return !saved;
    },
    [user, ids]
  );

  const value = useMemo(
    () => ({ items, count: items.length, loading, has: (id) => ids.has(String(id)), toggle }),
    [items, loading, ids, toggle]
  );

  return <WishlistContext.Provider value={value}>{children}</WishlistContext.Provider>;
};

// eslint-disable-next-line react-refresh/only-export-components
export const useWishlist = () => useContext(WishlistContext);
