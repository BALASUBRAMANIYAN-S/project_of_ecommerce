import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api, { errorMessage } from '../../lib/api';
import { ErrorBox, OrderStatusBadge, PageLoader, usePageTitle } from '../../components/ui';
import { formatDate, formatINR, ORDER_STATUS, productImage } from '../../lib/format';
import { useStore } from '../../context/StoreContext';

// Shown until the store has the basics, so a new admin knows where to start.
const SetupGuide = ({ products }) => {
  const { storeName, categories, banners, contactPhone, contactEmail } = useStore();
  const steps = [
    { done: Boolean(storeName && (contactPhone || contactEmail)), label: 'Set the store name and contact details', to: '/admin/settings' },
    { done: categories.length > 0, label: 'Add your categories', to: '/admin/categories' },
    { done: products > 0, label: 'Add your products', to: '/admin/products/new' },
    { done: banners.length > 0, label: 'Add a banner for the home page', to: '/admin/banners' },
  ];
  const left = steps.filter((x) => !x.done).length;
  if (left === 0) return null;
  return (
    <div className="card border-brand-200 p-5">
      <h2 className="font-semibold">Set up your store</h2>
      <p className="text-sm text-gray-500">{left} of {steps.length} steps left. Customers see these as soon as you save them.</p>
      <ol className="mt-4 space-y-2 text-sm">
        {steps.map((x, i) => (
          <li key={x.to} className="flex items-center gap-3">
            <span className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-bold ${x.done ? 'bg-brand-600 text-white' : 'bg-gray-100 text-gray-500'}`}>
              {x.done ? '✓' : i + 1}
            </span>
            {x.done ? (
              <span className="text-gray-400 line-through">{x.label}</span>
            ) : (
              <Link to={x.to} className="font-medium text-brand-700 hover:underline">{x.label} →</Link>
            )}
          </li>
        ))}
      </ol>
    </div>
  );
};

const Stat = ({ label, value, to }) => {
  const body = (
    <>
      <p className="text-sm text-gray-500">{label}</p>
      <p className="mt-1 text-2xl font-semibold">{value}</p>
    </>
  );
  return to ? (
    <Link to={to} className="card p-4 hover:border-brand-500">{body}</Link>
  ) : (
    <div className="card p-4">{body}</div>
  );
};

const SalesChart = ({ days }) => {
  const max = Math.max(1, ...days.map((d) => d.total));
  return (
    <div className="card p-5">
      <h2 className="mb-4 font-semibold">Sales, last 7 days</h2>
      <div className="flex h-44 items-end gap-2" role="img" aria-label="Daily sales for the last 7 days">
        {days.map((d) => (
          <div key={d.date} className="flex h-full flex-1 flex-col items-center justify-end gap-1" title={`${formatDate(d.date)}: ${formatINR(d.total)} (${d.count} orders)`}>
            <span className="text-[11px] text-gray-500">{d.total ? formatINR(d.total).replace('.00', '') : ''}</span>
            <span className="w-full rounded-t bg-brand-500" style={{ height: `${(d.total / max) * 100}%`, minHeight: d.total ? 4 : 2, opacity: d.total ? 1 : 0.25 }} />
          </div>
        ))}
      </div>
      <div className="mt-2 flex gap-2 border-t border-gray-100 pt-2">
        {days.map((d) => (
          <span key={d.date} className="flex-1 text-center text-[11px] text-gray-500">
            {new Date(d.date).toLocaleDateString('en-IN', { weekday: 'short' })}
          </span>
        ))}
      </div>
    </div>
  );
};

const Dashboard = () => {
  usePageTitle('Admin dashboard');
  const [state, setState] = useState({ loading: true, data: null, error: null });

  const load = useCallback(() => {
    api
      .get('/admin/stats')
      .then(({ data }) => setState({ loading: false, data, error: null }))
      .catch((err) => setState({ loading: false, data: null, error: errorMessage(err) }));
  }, []);

  useEffect(load, [load]);

  if (state.loading) return <PageLoader />;
  if (state.error) return <ErrorBox message={state.error} onRetry={load} />;
  const s = state.data;
  const toDo = (s.byStatus.placed || 0) + (s.byStatus.confirmed || 0);

  return (
    <div className="space-y-6">
      <h1 className="text-xl font-semibold">Dashboard</h1>

      <SetupGuide products={s.products} />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Revenue (all orders)" value={formatINR(s.revenue)} />
        <Stat label="Orders" value={s.orders} to="/admin/orders" />
        <Stat label="Orders to ship" value={toDo} to="/admin/orders?status=placed" />
        <Stat label="Customers" value={s.customers} to="/admin/customers" />
      </div>

      <div className="grid gap-6 xl:grid-cols-[2fr_1fr]">
        <SalesChart days={s.days} />
        <div className="card p-5">
          <h2 className="mb-3 font-semibold">Orders by status</h2>
          <ul className="space-y-2 text-sm">
            {Object.keys(ORDER_STATUS)
              .filter((k) => k !== 'pending_payment')
              .map((k) => (
                <li key={k} className="flex items-center justify-between">
                  <Link to={`/admin/orders?status=${k}`} className="hover:underline"><OrderStatusBadge status={k} /></Link>
                  <span className="font-semibold">{s.byStatus[k] || 0}</span>
                </li>
              ))}
          </ul>
        </div>
      </div>

      <div className="grid gap-6 xl:grid-cols-[2fr_1fr]">
        <div className="card">
          <div className="flex items-center justify-between border-b border-gray-100 px-5 py-3">
            <h2 className="font-semibold">Recent orders</h2>
            <Link to="/admin/orders" className="text-sm font-semibold text-brand-700 hover:underline">View all</Link>
          </div>
          {s.recent.length === 0 ? (
            <p className="px-5 py-6 text-sm text-gray-500">No orders yet.</p>
          ) : (
            <ul className="divide-y divide-gray-100">
              {s.recent.map((o) => (
                <li key={o._id}>
                  <Link to={`/orders/${o._id}`} className="flex flex-wrap items-center justify-between gap-2 px-5 py-3 text-sm hover:bg-gray-50">
                    <span>
                      <span className="font-semibold">#{o.orderNumber}</span>
                      <span className="ml-2 text-gray-500">{o.user?.name} · {formatDate(o.createdAt)}</span>
                    </span>
                    <span className="flex items-center gap-3">
                      <OrderStatusBadge status={o.status} />
                      <span className="font-semibold">{formatINR(o.total)}</span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="card">
          <div className="flex items-center justify-between border-b border-gray-100 px-5 py-3">
            <h2 className="font-semibold">Low stock</h2>
            <span className="text-sm text-gray-500">{s.products} active products</span>
          </div>
          {s.lowStock.length === 0 ? (
            <p className="px-5 py-6 text-sm text-gray-500">All products have more than 5 in stock.</p>
          ) : (
            <ul className="divide-y divide-gray-100">
              {s.lowStock.map((p) => (
                <li key={p._id}>
                  <Link to={`/admin/products/${p._id}`} className="flex items-center gap-3 px-5 py-2.5 text-sm hover:bg-gray-50">
                    <img src={productImage(p)} alt="" className="h-9 w-9 rounded object-cover" />
                    <span className="line-clamp-1 grow">{p.name}</span>
                    <span className={`font-semibold ${p.stock === 0 ? 'text-red-600' : 'text-amber-700'}`}>{p.stock === 0 ? 'Out' : p.stock}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
};

export default Dashboard;
