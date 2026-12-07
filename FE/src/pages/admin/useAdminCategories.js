import { useEffect, useState } from 'react';
import api from '../../lib/api';
import { useStore } from '../../context/StoreContext';

// All categories for admin screens, hidden ones included. Until they load
// (or if loading fails), the store's visible categories are used.
const useAdminCategories = () => {
  const { categories } = useStore();
  const [all, setAll] = useState(null);

  useEffect(() => {
    let alive = true;
    api
      .get('/admin/categories')
      .then(({ data }) => alive && setAll(data))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);

  return all || categories.map((c) => ({ ...c, isActive: true }));
};

export default useAdminCategories;
