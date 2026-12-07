import { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import api, { errorMessage } from '../../lib/api';
import { useToast } from '../../context/ToastContext';
import { ErrorBox, OrderStatusBadge, PageLoader, Pagination, PaymentBadge, usePageTitle } from '../../components/ui';
import { formatDate, formatINR, ORDER_STATUS, PAYMENT_METHOD } from '../../lib/format';

const ACTION_LABEL = { confirmed: 'Confirm', shipped: 'Mark shipped', delivered: 'Mark delivered', cancelled: 'Cancel' };

const AdminOrders = () => {
  usePageTitle('Orders · Admin');
  const toast = useToast();
  const [params, setParams] = useSearchParams();
  const [state, setState] = useState({ loading: true, data: null, error: null });
  const [search, setSearch] = useState(params.get('q') || '');
  const [busyId, setBusyId] = useState(null);

  const status = params.get('status') || '';
  const q = params.get('q') || '';
  const page = Number(params.get('page')) || 1;

  const load = useCallback(() => {
    const query = { page };
    if (status) query.status = status;
    if (q) query.q = q;
    api
      .get('/admin/orders', { params: query })
      .then(({ data }) => setState({ loading: false, data, error: null }))
      .catch((err) => setState({ loading: false, data: null, error: errorMessage(err) }));
  }, [status, q, page]);

  useEffect(load, [load]);

  const update = (changes) => {
    const next = new URLSearchParams(params);
    Object.entries(changes).forEach(([k, v]) => (v ? next.set(k, v) : next.delete(k)));
    if (!('page' in changes)) next.delete('page');
    setParams(next);
  };

  const changeStatus = async (order, next) => {
    if (next === 'cancelled' && !window.confirm(`Cancel order #${order.orderNumber}? The stock will be returned.`)) return;
    setBusyId(order._id);
    try {
      await api.patch(`/admin/orders/${order._id}/status`, { status: next });
      toast.success(`Order #${order.orderNumber}: ${ORDER_STATUS[next].label}`);
      load();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusyId(null);
    }
  };

  const markRefunded = async (order) => {
    if (!window.confirm(`Have you refunded ${formatINR(order.total)} for order #${order.orderNumber} in the Razorpay dashboard?`)) return;
    setBusyId(order._id);
    try {
      await api.patch(`/admin/orders/${order._id}/refunded`);
      toast.success('Marked as refunded');
      load();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusyId(null);
    }
  };

  const TABS = ['', 'placed', 'confirmed', 'shipped', 'delivered', 'cancelled'];

  return (
    <div className="space-y-4">
      <h1 className="text-xl font-semibold">Orders</h1>

      <div className="flex flex-wrap gap-1 border-b border-gray-200">
        {TABS.map((t) => (
          <button
            key={t || 'all'}
            type="button"
            onClick={() => update({ status: t })}
            className={`-mb-px border-b-2 px-3 py-2 text-sm font-semibold ${status === t ? 'border-brand-600 text-brand-700' : 'border-transparent text-gray-500 hover:text-ink'}`}
          >
            {t ? ORDER_STATUS[t].label : 'All'}
          </button>
        ))}
      </div>

      <form
        className="flex max-w-lg gap-2"
        onSubmit={(e) => {
          e.preventDefault();
          update({ q: search.trim() });
        }}
      >
        <input type="search" className="input" placeholder="Order number, customer name or email" value={search} onChange={(e) => setSearch(e.target.value)} aria-label="Search orders" />
        <button type="submit" className="btn-outline">Search</button>
      </form>

      {state.loading && !state.data ? (
        <PageLoader />
      ) : state.error ? (
        <ErrorBox message={state.error} onRetry={load} />
      ) : (
        <>
          <div className="card overflow-x-auto">
            <table className="w-full min-w-[860px] text-left text-sm">
              <thead className="border-b border-gray-200 bg-gray-50 text-xs uppercase tracking-wide text-gray-500">
                <tr>
                  <th className="px-4 py-3">Order</th>
                  <th className="px-4 py-3">Customer</th>
                  <th className="px-4 py-3 text-right">Total</th>
                  <th className="px-4 py-3">Payment</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {state.data.items.length === 0 && (
                  <tr><td colSpan={6} className="px-4 py-8 text-center text-gray-500">No orders found.</td></tr>
                )}
                {state.data.items.map((o) => {
                  const next = state.data.nextStatus[o.status] || [];
                  return (
                    <tr key={o._id} className={busyId === o._id ? 'opacity-50' : 'hover:bg-gray-50'}>
                      <td className="px-4 py-3">
                        <Link to={`/orders/${o._id}`} className="font-semibold text-brand-700 hover:underline">#{o.orderNumber}</Link>
                        <p className="text-xs text-gray-500">{formatDate(o.createdAt, true)} · {o.items.reduce((n, i) => n + i.quantity, 0)} items</p>
                      </td>
                      <td className="px-4 py-3">
                        <p>{o.user?.name || o.shippingAddress?.fullName}</p>
                        <p className="text-xs text-gray-500">{o.shippingAddress?.city} · {o.shippingAddress?.phone}</p>
                      </td>
                      <td className="px-4 py-3 text-right font-semibold">{formatINR(o.total)}</td>
                      <td className="px-4 py-3">
                        <p className="mb-1 text-xs text-gray-500">{PAYMENT_METHOD[o.paymentMethod]}</p>
                        <PaymentBadge status={o.paymentStatus} orderStatus={o.status} />
                      </td>
                      <td className="px-4 py-3"><OrderStatusBadge status={o.status} /></td>
                      <td className="whitespace-nowrap px-4 py-3 text-right">
                        <div className="flex justify-end gap-2">
                          {next.filter((s) => s !== 'cancelled').map((s) => (
                            <button key={s} type="button" className="btn-primary px-3 py-1.5 text-xs" disabled={busyId === o._id} onClick={() => changeStatus(o, s)}>
                              {ACTION_LABEL[s]}
                            </button>
                          ))}
                          {next.includes('cancelled') && (
                            <button type="button" className="btn-danger px-3 py-1.5 text-xs" disabled={busyId === o._id} onClick={() => changeStatus(o, 'cancelled')}>
                              Cancel
                            </button>
                          )}
                          {o.paymentStatus === 'refund_due' && (
                            <button type="button" className="btn-outline px-3 py-1.5 text-xs" disabled={busyId === o._id} onClick={() => markRefunded(o)}>
                              Mark refunded
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <p className="text-sm text-gray-500">{state.data.total} orders</p>
          <Pagination page={state.data.page} pages={state.data.pages} onChange={(n) => update({ page: String(n) })} />
        </>
      )}
    </div>
  );
};

export default AdminOrders;
