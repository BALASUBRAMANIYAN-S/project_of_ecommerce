import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import api from '../lib/api';

// Everything the admin can change from the dashboard: store name, contact details,
// delivery rules, categories and home page banners. Loaded once from /api/config.
const DEFAULTS = {
  storeName: '',
  tagline: '',
  freeShippingMin: 499,
  shippingFee: 49,
  codEnabled: true,
  contactPhone: '',
  contactEmail: '',
  address: '',
  announcement: '',
  categories: [],
  banners: [],
  razorpayKeyId: null,
};

const StoreContext = createContext({ ...DEFAULTS, loaded: false, categoryNames: [], reload: () => {} });

// The last config is remembered, so a returning visitor sees the right name and
// banners at once instead of the defaults while /api/config loads.
const CACHE_KEY = 'shopnest-config';
const cached = () => {
  try {
    const data = JSON.parse(localStorage.getItem(CACHE_KEY));
    return data && typeof data === 'object' && Array.isArray(data.categories) ? { ...DEFAULTS, ...data } : null;
  } catch {
    return null;
  }
};

export const StoreProvider = ({ children }) => {
  const [initial] = useState(cached);
  const [config, setConfig] = useState(initial || DEFAULTS);
  const [loaded, setLoaded] = useState(Boolean(initial));

  const reload = useCallback(
    () =>
      api
        .get('/config')
        .then(({ data }) => {
          setConfig({ ...DEFAULTS, ...data });
          try {
            localStorage.setItem(CACHE_KEY, JSON.stringify(data));
          } catch {
            // storage full or blocked: the store still works without the cache
          }
        })
        .catch(() => {})
        .finally(() => setLoaded(true)),
    []
  );

  useEffect(() => {
    reload();
  }, [reload]);

  const value = useMemo(
    () => ({ ...config, loaded, reload, categoryNames: config.categories.map((c) => c.name) }),
    [config, loaded, reload]
  );

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
};

// eslint-disable-next-line react-refresh/only-export-components
export const useStore = () => useContext(StoreContext);
