import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import api, { errorMessage, fieldErrors } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { useStore } from '../context/StoreContext';
import { useToast } from '../context/ToastContext';
import AddressForm, { AddressText, checkAddress, EMPTY_ADDRESS } from '../components/AddressForm';
import { OrderSummary } from './Cart';
import { PageLoader, Spinner, usePageTitle } from '../components/ui';
import { formatINR, productImage } from '../lib/format';
import { loadRazorpay, payWithRazorpay } from '../lib/razorpay';

const Checkout = () => {
  usePageTitle('Checkout');
  const { user, setUser } = useAuth();
  const { items, summary, hasProblems, loading, clearLocal, refresh } = useCart();
  const { razorpayKeyId, codEnabled } = useStore();
  const toast = useToast();
  const navigate = useNavigate();

  const saved = user.addresses || [];
  const defaultAddr = saved.find((a) => a.isDefault) || saved[0];
  const [addressId, setAddressId] = useState(defaultAddr?._id || 'new');
  const [newAddress, setNewAddress] = useState({ ...EMPTY_ADDRESS, fullName: user.name, phone: user.phone || '' });
  const [saveAddress, setSaveAddress] = useState(true);
  const [errors, setErrors] = useState({});
  const [chosen, setMethod] = useState(null);
  // the store settings decide which ways to pay are offered
  const method = !codEnabled ? 'razorpay' : !razorpayKeyId ? 'cod' : chosen || 'razorpay';
  const [placing, setPlacing] = useState(false);
  const [placed, setPlaced] = useState(false);

  if (loading) return <PageLoader />;
  if (items.length === 0 && !placing && !placed) return <Navigate to="/cart" replace />;

  const chosenAddress = () => {
    if (addressId !== 'new') {
      const a = saved.find((x) => x._id === addressId);
      return a && { fullName: a.fullName, phone: a.phone, line1: a.line1, line2: a.line2 || '', city: a.city, state: a.state, pincode: a.pincode };
    }
    return newAddress;
  };

  const finish = (order) => {
    setPlaced(true);
    clearLocal();
    navigate(`/orders/${order._id}?placed=1`, { replace: true });
  };

  const placeOrder = async () => {
    const address = chosenAddress();
    if (addressId === 'new') {
      const problems = checkAddress(address);
      setErrors(problems);
      if (Object.keys(problems).length) {
        toast.error('Please check the delivery address');
        return;
      }
    }

    setPlacing(true);
    try {
      if (addressId === 'new' && saveAddress && saved.length < 5) {
        try {
          const { data } = await api.post('/auth/me/addresses', address);
          setUser(data.user);
        } catch {
          /* saving the address is optional; the order can still go ahead */
        }
      }

      if (method === 'razorpay' && !(await loadRazorpay())) {
        throw new Error('Could not load the payment window. Check your connection or choose Cash on Delivery');
      }

      const { data } = await api.post('/orders', { address, paymentMethod: method });

      if (method === 'cod') {
        toast.success('Order placed successfully');
        finish(data.order);
        return;
      }

      try {
        const result = await payWithRazorpay({
          ...data.razorpay,
          description: `Order ${data.order.orderNumber}`,
        });
        const verified = await api.post(`/orders/${data.order._id}/verify`, result);
        toast.success('Payment successful. Order placed');
        finish(verified.data.order);
      } catch (payErr) {
        if (payErr?.response) throw payErr; // verify request failed
        // payment window closed or payment failed: free the stock and stay on this page
        await api.post(`/orders/${data.order._id}/cancel`).catch(() => {});
        await refresh().catch(() => {});
        toast.error(payErr?.failed || 'Payment was not completed. Your order has not been placed');
      }
    } catch (err) {
      // the API names address problems "address.<field>"
      const serverFields = Object.fromEntries(
        Object.entries(fieldErrors(err))
          .filter(([k]) => k.startsWith('address.'))
          .map(([k, v]) => [k.slice(8), v])
      );
      if (Object.keys(serverFields).length) {
        setAddressId('new');
        setErrors(serverFields);
      }
      toast.error(err instanceof Error && !err.response ? err.message : errorMessage(err));
      refresh().catch(() => {});
    } finally {
      setPlacing(false);
    }
  };

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
      <div className="space-y-6">
        <section className="card p-5">
          <h2 className="mb-4 text-lg font-semibold">1. Delivery address</h2>
          {saved.length > 0 && (
            <div className="mb-4 space-y-3">
              {saved.map((a) => (
                <label
                  key={a._id}
                  className={`flex cursor-pointer gap-3 rounded-md border p-4 ${addressId === a._id ? 'border-brand-600 bg-brand-50' : 'border-gray-200'}`}
                >
                  <input type="radio" name="address" checked={addressId === a._id} onChange={() => setAddressId(a._id)} className="mt-1 accent-brand-600" />
                  <AddressText address={a} />
                </label>
              ))}
              <label className={`flex cursor-pointer items-center gap-3 rounded-md border p-4 ${addressId === 'new' ? 'border-brand-600 bg-brand-50' : 'border-gray-200'}`}>
                <input type="radio" name="address" checked={addressId === 'new'} onChange={() => setAddressId('new')} className="accent-brand-600" />
                <span className="text-sm font-semibold">+ Deliver to a new address</span>
              </label>
            </div>
          )}
          {addressId === 'new' && (
            <>
              <AddressForm value={newAddress} onChange={setNewAddress} errors={errors} />
              {saved.length < 5 && (
                <label className="mt-4 flex items-center gap-2 text-sm">
                  <input type="checkbox" checked={saveAddress} onChange={(e) => setSaveAddress(e.target.checked)} className="accent-brand-600" />
                  Save this address for next time
                </label>
              )}
            </>
          )}
        </section>

        <section className="card p-5">
          <h2 className="mb-4 text-lg font-semibold">2. Payment method</h2>
          <div className="space-y-3">
            {razorpayKeyId && (
              <label className={`flex cursor-pointer gap-3 rounded-md border p-4 ${method === 'razorpay' ? 'border-brand-600 bg-brand-50' : 'border-gray-200'}`}>
                <input type="radio" name="payment" checked={method === 'razorpay'} onChange={() => setMethod('razorpay')} className="mt-1 accent-brand-600" />
                <span>
                  <span className="block text-sm font-semibold">Pay online</span>
                  <span className="block text-sm text-gray-500">UPI, debit / credit card, netbanking or wallet, secured by Razorpay</span>
                </span>
              </label>
            )}
            {codEnabled && (
              <label className={`flex cursor-pointer gap-3 rounded-md border p-4 ${method === 'cod' ? 'border-brand-600 bg-brand-50' : 'border-gray-200'}`}>
                <input type="radio" name="payment" checked={method === 'cod'} onChange={() => setMethod('cod')} className="mt-1 accent-brand-600" />
                <span>
                  <span className="block text-sm font-semibold">Cash on Delivery</span>
                  <span className="block text-sm text-gray-500">Pay in cash or UPI when your order arrives</span>
                </span>
              </label>
            )}
          </div>
        </section>

        <section className="card p-5">
          <h2 className="mb-4 text-lg font-semibold">3. Review items</h2>
          <ul className="divide-y divide-gray-100">
            {items.map(({ key, product: p, variant, quantity, lineTotal }) => (
              <li key={key} className="flex items-center gap-3 py-3 text-sm">
                <img src={productImage(p)} alt="" className="h-14 w-14 rounded border border-gray-100 bg-gray-100 object-cover" />
                <span className="grow">
                  {p.name}
                  {variant && <span className="text-gray-700"> · {variant.label}</span>} <span className="text-gray-500">× {quantity}</span>
                </span>
                <span className="font-semibold">{formatINR(lineTotal)}</span>
              </li>
            ))}
          </ul>
          <Link to="/cart" className="mt-2 inline-block text-sm font-semibold text-brand-700 hover:underline">
            Change items
          </Link>
        </section>
      </div>

      <OrderSummary summary={summary}>
        <button type="button" className="btn-accent mt-5 w-full py-3" onClick={placeOrder} disabled={placing || hasProblems}>
          {placing ? <Spinner className="h-4 w-4" /> : method === 'cod' ? `Place order · ${formatINR(summary.total)}` : `Pay ${formatINR(summary.total)}`}
        </button>
        {hasProblems && <p className="mt-2 text-xs text-red-600">Some items are out of stock. Please update your cart.</p>}
        <p className="mt-3 text-xs text-gray-500">By placing the order you agree to our terms of sale.</p>
      </OrderSummary>
    </div>
  );
};

export default Checkout;
