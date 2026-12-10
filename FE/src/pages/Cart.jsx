import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { useToast } from '../context/ToastContext';
import { errorMessage } from '../lib/api';
import { formatINR, productImage } from '../lib/format';
import { EmptyState, PageLoader, QtyStepper, usePageTitle } from '../components/ui';

export const OrderSummary = ({ summary, children }) => {
  const left = summary.freeShippingMin - summary.itemsTotal;
  return (
    <div className="card h-fit p-5">
      <h2 className="mb-4 text-sm font-semibold uppercase tracking-wide text-gray-500">Price details</h2>
      <dl className="space-y-2 text-sm">
        <div className="flex justify-between">
          <dt>Items ({summary.itemCount})</dt>
          <dd>{formatINR(summary.itemsTotal)}</dd>
        </div>
        <div className="flex justify-between">
          <dt>Delivery</dt>
          <dd className={summary.shippingFee === 0 ? 'font-semibold text-brand-700' : ''}>
            {summary.shippingFee === 0 ? 'FREE' : formatINR(summary.shippingFee)}
          </dd>
        </div>
        <div className="flex justify-between border-t border-dashed border-gray-200 pt-3 text-base font-semibold">
          <dt>Total</dt>
          <dd>{formatINR(summary.total)}</dd>
        </div>
      </dl>
      {summary.shippingFee > 0 && left > 0 && (
        <p className="mt-3 rounded bg-accent-100 px-3 py-2 text-xs text-ink">
          Add {formatINR(left)} more to get <strong>free delivery</strong>.
        </p>
      )}
      {children}
    </div>
  );
};

const Cart = () => {
  usePageTitle('Cart');
  const { items, summary, hasProblems, loading, update, remove } = useCart();
  const { user } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const [busyId, setBusyId] = useState(null);

  const run = async (key, fn) => {
    setBusyId(key);
    try {
      await fn();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusyId(null);
    }
  };

  if (loading) return <PageLoader />;

  if (items.length === 0) {
    return (
      <EmptyState
        title="Your cart is empty"
        text="Looks like you haven't added anything yet."
        action={<Link to="/products" className="btn-primary">Start shopping</Link>}
      />
    );
  }

  const checkout = () => navigate(user ? '/checkout' : '/login?next=/checkout');

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
      <section className="card">
        <h1 className="border-b border-gray-100 px-5 py-4 text-lg font-semibold">My cart ({summary.itemCount})</h1>
        {hasProblems && (
          <p className="mx-5 mt-4 rounded bg-red-50 px-3 py-2 text-sm text-red-700" role="alert">
            Some items need your attention (stock or size / colour). Fix or remove them to continue.
          </p>
        )}
        <ul className="divide-y divide-gray-100">
          {items.map(({ key, product: p, variant, quantity, lineTotal, problem }) => (
            <li key={key} className={`flex gap-4 px-5 py-4 ${busyId === key ? 'opacity-60' : ''}`}>
              <Link to={`/product/${p.slug}`} className="shrink-0">
                <img src={productImage(p)} alt="" className="h-24 w-24 rounded border border-gray-100 bg-gray-100 object-cover" />
              </Link>
              <div className="min-w-0 grow">
                <Link to={`/product/${p.slug}`} className="line-clamp-2 font-medium hover:text-brand-700">
                  {p.name}
                </Link>
                {variant && <p className="mt-0.5 text-sm text-gray-700">{variant.label}</p>}
                <p className="mt-1 text-sm text-gray-500">{formatINR(p.price)} each</p>
                {problem && <p className="mt-1 text-sm font-semibold text-red-600">{problem}</p>}
                <div className="mt-3 flex flex-wrap items-center gap-4">
                  <QtyStepper
                    value={quantity}
                    max={Math.max(1, Math.min(p.stock, 10))}
                    disabled={busyId === key}
                    onChange={(q) => run(key, () => update(key, q))}
                  />
                  <button type="button" className="text-sm font-semibold text-gray-500 hover:text-red-600" onClick={() => run(key, () => remove(key))}>
                    Remove
                  </button>
                </div>
              </div>
              <p className="shrink-0 font-semibold">{formatINR(lineTotal)}</p>
            </li>
          ))}
        </ul>
      </section>

      <OrderSummary summary={summary}>
        <button type="button" className="btn-accent mt-5 w-full py-3" onClick={checkout} disabled={hasProblems}>
          {user ? 'Proceed to checkout' : 'Sign in to checkout'}
        </button>
        <Link to="/products" className="mt-3 block text-center text-sm font-semibold text-brand-700 hover:underline">
          Continue shopping
        </Link>
      </OrderSummary>
    </div>
  );
};

export default Cart;
