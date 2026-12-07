import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import api, { errorMessage } from '../lib/api';
import { useStore } from '../context/StoreContext';
import ProductCard from '../components/ProductCard';
import { EmptyState, ErrorBox, Pagination, ProductCardSkeleton, usePageTitle } from '../components/ui';

const SORTS = [
  ['newest', 'Newest first'],
  ['price_asc', 'Price: low to high'],
  ['price_desc', 'Price: high to low'],
  ['name', 'Name: A to Z'],
];

const PRICE_RANGES = [
  ['', '', 'Any price'],
  ['', '999', 'Under ₹999'],
  ['1000', '4999', '₹1,000 – ₹4,999'],
  ['5000', '19999', '₹5,000 – ₹19,999'],
  ['20000', '', '₹20,000 and above'],
];

// All filters live in the URL, so a filtered page can be shared or bookmarked.
const Products = () => {
  const { categoryNames: categories } = useStore();
  const [params, setParams] = useSearchParams();
  const [state, setState] = useState({ loading: true, data: null, error: null });
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [reload, setReload] = useState(0);

  const q = params.get('q') || '';
  const category = params.get('category') || '';
  const sort = params.get('sort') || 'newest';
  const minPrice = params.get('minPrice') || '';
  const maxPrice = params.get('maxPrice') || '';
  const inStock = params.get('inStock') === 'true';
  const featured = params.get('featured') === 'true';
  const page = Number(params.get('page')) || 1;

  usePageTitle(q ? `Search: ${q}` : category || 'All products');

  useEffect(() => {
    let cancelled = false;
    setState((s) => ({ ...s, loading: true, error: null }));
    const query = { sort, page, limit: 12 };
    if (q) query.q = q;
    if (category) query.category = category;
    if (minPrice) query.minPrice = minPrice;
    if (maxPrice) query.maxPrice = maxPrice;
    if (inStock) query.inStock = 'true';
    if (featured) query.featured = 'true';
    api
      .get('/products', { params: query })
      .then(({ data }) => !cancelled && setState({ loading: false, data, error: null }))
      .catch((err) => !cancelled && setState({ loading: false, data: null, error: errorMessage(err) }));
    return () => {
      cancelled = true;
    };
  }, [q, category, sort, minPrice, maxPrice, inStock, featured, page, reload]);

  const update = (changes) => {
    const next = new URLSearchParams(params);
    Object.entries(changes).forEach(([k, v]) => (v ? next.set(k, v) : next.delete(k)));
    if (!('page' in changes)) next.delete('page');
    setParams(next);
    if ('page' in changes) window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const clearAll = () => setParams(q ? { q } : {});
  const hasFilters = category || minPrice || maxPrice || inStock || featured;
  const priceKey = `${minPrice}-${maxPrice}`;

  const filters = (
    <div className="space-y-6 text-sm">
      <div>
        <p className="mb-2 font-semibold">Category</p>
        <ul className="space-y-1">
          {['', ...categories].map((c) => (
            <li key={c || 'all'}>
              <label className="flex cursor-pointer items-center gap-2 py-0.5">
                <input type="radio" name="category" checked={category === c} onChange={() => update({ category: c })} className="accent-brand-600" />
                {c || 'All categories'}
              </label>
            </li>
          ))}
        </ul>
      </div>
      <div>
        <p className="mb-2 font-semibold">Price</p>
        <ul className="space-y-1">
          {PRICE_RANGES.map(([min, max, label]) => (
            <li key={label}>
              <label className="flex cursor-pointer items-center gap-2 py-0.5">
                <input type="radio" name="price" checked={priceKey === `${min}-${max}`} onChange={() => update({ minPrice: min, maxPrice: max })} className="accent-brand-600" />
                {label}
              </label>
            </li>
          ))}
        </ul>
      </div>
      <div className="space-y-1">
        <label className="flex cursor-pointer items-center gap-2 py-0.5">
          <input type="checkbox" checked={inStock} onChange={(e) => update({ inStock: e.target.checked ? 'true' : '' })} className="accent-brand-600" />
          In stock only
        </label>
        <label className="flex cursor-pointer items-center gap-2 py-0.5">
          <input type="checkbox" checked={featured} onChange={(e) => update({ featured: e.target.checked ? 'true' : '' })} className="accent-brand-600" />
          Featured only
        </label>
      </div>
      {hasFilters && (
        <button type="button" onClick={clearAll} className="font-semibold text-brand-700 hover:underline">
          Clear all filters
        </button>
      )}
    </div>
  );

  const heading = q ? `Results for “${q}”` : category || (featured ? 'Featured products' : 'All products');

  return (
    <div className="lg:grid lg:grid-cols-[220px_1fr] lg:gap-6">
      <aside className="card hidden h-fit p-4 lg:block" aria-label="Filters">
        {filters}
      </aside>

      <section>
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-xl font-semibold">{heading}</h1>
            {state.data && <p className="text-sm text-gray-500">{state.data.total} products</p>}
          </div>
          <div className="flex items-center gap-2">
            <button type="button" className="btn-outline lg:hidden" onClick={() => setFiltersOpen((v) => !v)} aria-expanded={filtersOpen}>
              Filters{hasFilters ? ' •' : ''}
            </button>
            <label className="sr-only" htmlFor="sort">Sort by</label>
            <select id="sort" value={sort} onChange={(e) => update({ sort: e.target.value })} className="input w-auto py-2">
              {SORTS.map(([v, l]) => (
                <option key={v} value={v}>{l}</option>
              ))}
            </select>
          </div>
        </div>

        {filtersOpen && <div className="card mb-4 p-4 lg:hidden">{filters}</div>}

        {state.error ? (
          <ErrorBox message={state.error} onRetry={() => setReload((n) => n + 1)} />
        ) : state.loading && !state.data ? (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
            {Array.from({ length: 8 }, (_, i) => <ProductCardSkeleton key={i} />)}
          </div>
        ) : state.data.items.length === 0 ? (
          <EmptyState
            title="No products found"
            text={q ? `We couldn't find anything for “${q}”. Try another word or remove some filters.` : 'Try removing some filters.'}
            action={hasFilters || q ? <button type="button" className="btn-primary" onClick={() => setParams({})}>Show all products</button> : null}
          />
        ) : (
          <>
            <div className={`grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4 ${state.loading ? 'opacity-60' : ''}`}>
              {state.data.items.map((p) => (
                <ProductCard key={p._id} product={p} />
              ))}
            </div>
            <Pagination page={state.data.page} pages={state.data.pages} onChange={(n) => update({ page: String(n) })} />
          </>
        )}
      </section>
    </div>
  );
};

export default Products;
