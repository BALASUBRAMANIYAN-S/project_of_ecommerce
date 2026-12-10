import { useCallback, useEffect, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import api, { errorMessage } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { AddressText } from '../components/AddressForm';
import { EmptyState, ErrorBox, OrderStatusBadge, PageLoader, PaymentBadge, Spinner, usePageTitle } from '../components/ui';
import { formatDate, formatINR, ORDER_STATUS, ORDER_STEPS, PAYMENT_METHOD, productImage } from '../lib/format';

export const MyOrders = () => {
  usePageTitle('My orders');
  const [state, setState] = useState({ loading: true, orders: [], error: null });

  const load = useCallback(() => {
    setState((s) => ({ ...s, loading: true, error: null }));
    api
      .get('/orders/mine')
      .then(({ data }) => setState({ loading: false, orders: data, error: null }))
      .catch((err) => setState({ loading: false, orders: [], error: errorMessage(err) }));
  }, []);

  useEffect(load, [load]);

  if (state.loading) return <PageLoader />;
  if (state.error) return <ErrorBox message={state.error} onRetry={load} />;

  // unpaid online attempts are not real orders for the customer
  const orders = state.orders.filter((o) => o.status !== 'pending_payment' && !(o.paymentMethod === 'razorpay' && o.status === 'cancelled' && o.paymentStatus === 'failed'));

  if (orders.length === 0) {
    return <EmptyState title="No orders yet" text="When you place an order, it will show up here." action={<Link to="/products" className="btn-primary">Start shopping</Link>} />;
  }

  return (
    <div className="mx-auto max-w-4xl">
      <h1 className="mb-4 text-xl font-semibold">My orders</h1>
      <ul className="space-y-3">
        {orders.map((o) => (
          <li key={o._id}>
            <Link to={`/orders/${o._id}`} className="card block p-4 transition-shadow hover:shadow-md">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-gray-100 pb-3 text-sm">
                <div>
                  <span className="font-semibold">#{o.orderNumber}</span>
                  <span className="ml-3 text-gray-500">{formatDate(o.createdAt)}</span>
                </div>
                <div className="flex items-center gap-2">
                  <OrderStatusBadge status={o.status} />
                  <span className="font-semibold">{formatINR(o.total)}</span>
                </div>
              </div>
              <div className="mt-3 flex items-center gap-3">
                <div className="flex -space-x-3">
                  {o.items.slice(0, 4).map((i, n) => (
                    <img key={n} src={productImage(i)} alt="" className="h-12 w-12 rounded border-2 border-white bg-gray-100 object-cover shadow-sm" />
                  ))}
                </div>
                <p className="line-clamp-1 text-sm text-gray-600">
                  {o.items.map((i) => (i.variantLabel ? `${i.name} (${i.variantLabel})` : i.name)).join(', ')}
                </p>
              </div>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
};

const Tracker = ({ order }) => {
  if (order.status === 'cancelled') {
    const note = [...order.statusHistory].reverse().find((h) => h.status === 'cancelled')?.note;
    return (
      <div className="rounded-md bg-red-50 px-4 py-3 text-sm text-red-700">
        This order was cancelled{note ? `: ${note}` : ''}.
        {order.paymentStatus === 'refund_due' && ' Your refund is being processed and will reach your account in 5–7 working days.'}
        {order.paymentStatus === 'refunded' && ' The amount has been refunded.'}
      </div>
    );
  }
  const current = ORDER_STEPS.indexOf(order.status);
  const when = (s) => order.statusHistory.find((h) => h.status === s)?.at;
  return (
    <ol className="grid grid-cols-4">
      {ORDER_STEPS.map((s, i) => {
        const done = i <= current;
        return (
          <li key={s} className="relative flex flex-col items-center text-center">
            {i > 0 && <span className={`absolute right-1/2 top-3 h-0.5 w-full ${i <= current ? 'bg-brand-600' : 'bg-gray-200'}`} aria-hidden="true" />}
            <span className={`relative z-10 flex h-6 w-6 items-center justify-center rounded-full text-xs font-bold ${done ? 'bg-brand-600 text-white' : 'bg-gray-200 text-gray-500'}`}>
              {done ? '✓' : i + 1}
            </span>
            <span className={`mt-2 text-xs font-semibold sm:text-sm ${done ? 'text-ink' : 'text-gray-400'}`}>{ORDER_STATUS[s].label}</span>
            {when(s) && <span className="text-[11px] text-gray-500">{formatDate(when(s))}</span>}
          </li>
        );
      })}
    </ol>
  );
};

export const OrderDetail = () => {
  const { id } = useParams();
  const [params] = useSearchParams();
  const { isAdmin } = useAuth();
  const toast = useToast();
  const [state, setState] = useState({ loading: true, order: null, error: null });
  const [cancelling, setCancelling] = useState(false);

  const load = useCallback(() => {
    api
      .get(`/orders/${id}`)
      .then(({ data }) => setState({ loading: false, order: data, error: null }))
      .catch((err) => setState({ loading: false, order: null, error: errorMessage(err) }));
  }, [id]);

  useEffect(load, [load]);
  usePageTitle(state.order ? `Order #${state.order.orderNumber}` : 'Order');

  if (state.loading) return <PageLoader />;
  if (state.error) return <ErrorBox message={state.error} onRetry={load} />;

  const o = state.order;
  const canCancel = ['placed', 'confirmed'].includes(o.status);

  const cancel = async () => {
    if (!window.confirm('Cancel this order?')) return;
    setCancelling(true);
    try {
      const { data } = await api.post(`/orders/${o._id}/cancel`, { reason: 'Cancelled by customer' });
      setState({ loading: false, order: data.order, error: null });
      toast.success('Your order has been cancelled');
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setCancelling(false);
    }
  };

  return (
    <div className="mx-auto max-w-4xl space-y-4">
      {params.get('placed') && o.status !== 'cancelled' && (
        <div className="card border-brand-200 bg-brand-50 p-5" role="status">
          <p className="text-lg font-semibold text-brand-700">Thank you! Your order has been placed.</p>
          <p className="mt-1 text-sm text-gray-700">
            Order <strong>#{o.orderNumber}</strong> · {o.paymentMethod === 'cod' ? `Please keep ${formatINR(o.total)} ready at delivery.` : 'Payment received.'}
          </p>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link to={isAdmin && !params.get('placed') ? '/admin/orders' : '/orders'} className="text-sm font-semibold text-brand-700 hover:underline">
            ← {isAdmin && !params.get('placed') ? 'All orders' : 'My orders'}
          </Link>
          <h1 className="mt-1 text-xl font-semibold">Order #{o.orderNumber}</h1>
          <p className="text-sm text-gray-500">Placed on {formatDate(o.createdAt, true)}</p>
        </div>
        <div className="flex items-center gap-2">
          <OrderStatusBadge status={o.status} />
          <PaymentBadge status={o.paymentStatus} orderStatus={o.status} />
        </div>
      </div>

      <section className="card p-5">
        <Tracker order={o} />
      </section>

      <section className="card">
        <h2 className="border-b border-gray-100 px-5 py-3 font-semibold">Items</h2>
        <ul className="divide-y divide-gray-100">
          {o.items.map((i, n) => (
            <li key={n} className="flex items-center gap-4 px-5 py-3">
              <img src={productImage(i)} alt="" className="h-16 w-16 rounded border border-gray-100 bg-gray-100 object-cover" />
              <div className="grow text-sm">
                <p className="font-medium">{i.name}</p>
                {i.variantLabel && <p className="text-gray-700">{i.variantLabel}</p>}
                <p className="text-gray-500">
                  {formatINR(i.price)} × {i.quantity}
                </p>
              </div>
              <p className="font-semibold">{formatINR(i.price * i.quantity)}</p>
            </li>
          ))}
        </ul>
      </section>

      <div className="grid gap-4 md:grid-cols-2">
        <section className="card p-5">
          <h2 className="mb-3 font-semibold">Delivery address</h2>
          <AddressText address={o.shippingAddress} />
        </section>
        <section className="card p-5">
          <h2 className="mb-3 font-semibold">Payment</h2>
          <dl className="space-y-2 text-sm">
            <div className="flex justify-between"><dt className="text-gray-500">Method</dt><dd>{PAYMENT_METHOD[o.paymentMethod]}</dd></div>
            <div className="flex justify-between"><dt className="text-gray-500">Items</dt><dd>{formatINR(o.itemsTotal)}</dd></div>
            <div className="flex justify-between"><dt className="text-gray-500">Delivery</dt><dd>{o.shippingFee ? formatINR(o.shippingFee) : 'FREE'}</dd></div>
            <div className="flex justify-between border-t border-gray-100 pt-2 font-semibold"><dt>Total</dt><dd>{formatINR(o.total)}</dd></div>
            {o.razorpay?.paymentId && <div className="flex justify-between text-xs text-gray-500"><dt>Payment ID</dt><dd>{o.razorpay.paymentId}</dd></div>}
          </dl>
        </section>
      </div>

      {canCancel && !isAdmin && (
        <div className="flex justify-end">
          <button type="button" className="btn-danger" onClick={cancel} disabled={cancelling}>
            {cancelling ? <Spinner className="h-4 w-4" /> : 'Cancel order'}
          </button>
        </div>
      )}
    </div>
  );
};
