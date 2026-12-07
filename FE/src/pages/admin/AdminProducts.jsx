import { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import api, { errorMessage } from '../../lib/api';
import useAdminCategories from './useAdminCategories';
import { useToast } from '../../context/ToastContext';
import { Badge, ErrorBox, PageLoader, Pagination, usePageTitle } from '../../components/ui';
import { formatINR, productImage } from '../../lib/format';

const AdminProducts = () => {
  usePageTitle('Products · Admin');
  const categories = useAdminCategories();
  const toast = useToast();
  const [params, setParams] = useSearchParams();
  const [state, setState] = useState({ loading: true, data: null, error: null });
  const [search, setSearch] = useState(params.get('q') || '');

  const q = params.get('q') || '';
  const category = params.get('category') || '';
  const status = params.get('status') || '';
  const page = Number(params.get('page')) || 1;

  const load = useCallback(() => {
    const query = { page, limit: 20, sort: 'newest' };
    if (q) query.q = q;
    if (category) query.category = category;
    if (status) query.status = status;
    api
      .get('/admin/products', { params: query })
      .then(({ data }) => setState({ loading: false, data, error: null }))
      .catch((err) => setState({ loading: false, data: null, error: errorMessage(err) }));
  }, [q, category, status, page]);

  useEffect(load, [load]);

  const update = (changes) => {
    const next = new URLSearchParams(params);
    Object.entries(changes).forEach(([k, v]) => (v ? next.set(k, v) : next.delete(k)));
    if (!('page' in changes)) next.delete('page');
    setParams(next);
  };

  const remove = async (p) => {
    if (!window.confirm(`Delete "${p.name}"? Products that have orders are hidden instead.`)) return;
    try {
      const { data } = await api.delete(`/admin/products/${p._id}`);
      toast.success(data.message || 'Product deleted');
      load();
    } catch (err) {
      toast.error(errorMessage(err));
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-xl font-semibold">Products</h1>
        <Link to="/admin/products/new" className="btn-primary">+ Add product</Link>
      </div>

      <div className="card flex flex-wrap items-center gap-3 p-3">
        <form
          className="flex grow gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            update({ q: search.trim() });
          }}
        >
          <input type="search" className="input" placeholder="Search name, brand…" value={search} onChange={(e) => setSearch(e.target.value)} aria-label="Search products" />
          <button type="submit" className="btn-outline">Search</button>
        </form>
        <select className="input w-auto" value={category} onChange={(e) => update({ category: e.target.value })} aria-label="Category">
          <option value="">All categories</option>
          {categories.map((c) => <option key={c.name} value={c.name}>{c.name}</option>)}
        </select>
        <select className="input w-auto" value={status} onChange={(e) => update({ status: e.target.value })} aria-label="Visibility">
          <option value="">Active and hidden</option>
          <option value="active">Active only</option>
          <option value="hidden">Hidden only</option>
        </select>
      </div>

      {state.loading && !state.data ? (
        <PageLoader />
      ) : state.error ? (
        <ErrorBox message={state.error} onRetry={load} />
      ) : (
        <>
          <div className="card overflow-x-auto">
            <table className="w-full min-w-[720px] text-left text-sm">
              <thead className="border-b border-gray-200 bg-gray-50 text-xs uppercase tracking-wide text-gray-500">
                <tr>
                  <th className="px-4 py-3">Product</th>
                  <th className="px-4 py-3">Category</th>
                  <th className="px-4 py-3 text-right">Price</th>
                  <th className="px-4 py-3 text-right">Stock</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {state.data.items.length === 0 && (
                  <tr><td colSpan={6} className="px-4 py-8 text-center text-gray-500">No products match.</td></tr>
                )}
                {state.data.items.map((p) => (
                  <tr key={p._id} className="hover:bg-gray-50">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        <img src={productImage(p)} alt="" className="h-10 w-10 rounded border border-gray-100 object-contain" />
                        <div>
                          <p className="font-medium">{p.name}</p>
                          <p className="text-xs text-gray-500">{p.brand}{p.featured ? ' · Featured' : ''}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3">{p.category}</td>
                    <td className="px-4 py-3 text-right">{formatINR(p.price)}</td>
                    <td className={`px-4 py-3 text-right font-semibold ${p.stock === 0 ? 'text-red-600' : p.stock <= 5 ? 'text-amber-700' : ''}`}>{p.stock}</td>
                    <td className="px-4 py-3">{p.isActive ? <Badge tone="green">Active</Badge> : <Badge tone="gray">Hidden</Badge>}</td>
                    <td className="whitespace-nowrap px-4 py-3 text-right">
                      <Link to={`/admin/products/${p._id}`} className="font-semibold text-brand-700 hover:underline">Edit</Link>
                      <button type="button" onClick={() => remove(p)} className="ml-4 font-semibold text-red-600 hover:underline">Delete</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="text-sm text-gray-500">{state.data.total} products</p>
          <Pagination page={state.data.page} pages={state.data.pages} onChange={(n) => update({ page: String(n) })} />
        </>
      )}
    </div>
  );
};

export default AdminProducts;
