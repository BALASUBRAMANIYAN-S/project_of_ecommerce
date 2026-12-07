import { useCallback, useEffect, useState } from 'react';
import api, { errorMessage, fieldErrors } from '../../lib/api';
import { useStore } from '../../context/StoreContext';
import { useToast } from '../../context/ToastContext';
import { Badge, ErrorBox, PageLoader, Spinner, usePageTitle } from '../../components/ui';
import { formatINR } from '../../lib/format';

const FIELDS = ['storeName', 'tagline', 'announcement', 'freeShippingMin', 'shippingFee', 'codEnabled', 'contactPhone', 'contactEmail', 'address'];

const toForm = (data) => ({
  ...Object.fromEntries(FIELDS.map((k) => [k, data[k] ?? ''])),
  freeShippingMin: String(data.freeShippingMin ?? 0),
  shippingFee: String(data.shippingFee ?? 0),
  codEnabled: Boolean(data.codEnabled),
});

const AdminSettings = () => {
  usePageTitle('Store settings · Admin');
  const { reload: reloadStore } = useStore();
  const toast = useToast();
  const [state, setState] = useState({ loading: true, error: null, razorpayEnabled: false });
  const [form, setForm] = useState(null);
  const [saved, setSaved] = useState(null);
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);

  const load = useCallback(
    () =>
      api
        .get('/admin/settings')
        .then(({ data }) => {
          setForm(toForm(data));
          setSaved(toForm(data));
          setState({ loading: false, error: null, razorpayEnabled: data.razorpayEnabled });
        })
        .catch((err) => setState({ loading: false, error: errorMessage(err), razorpayEnabled: false })),
    []
  );

  useEffect(() => {
    load();
  }, [load]);

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value });

  const check = () => {
    const e = {};
    if (form.storeName.trim().length < 2) e.storeName = 'Enter the store name';
    for (const k of ['freeShippingMin', 'shippingFee']) {
      if (form[k] === '' || !(Number(form[k]) >= 0)) e[k] = 'Enter 0 or more';
    }
    if (form.contactEmail.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.contactEmail.trim())) e.contactEmail = 'Enter a valid email address';
    if (!form.codEnabled && !state.razorpayEnabled) e.codEnabled = 'Turn on Razorpay first, or customers could not pay at all';
    return e;
  };

  const submit = async (e) => {
    e.preventDefault();
    const problems = check();
    setErrors(problems);
    if (Object.keys(problems).length) return;
    setBusy(true);
    try {
      const { data } = await api.put('/admin/settings', {
        ...form,
        freeShippingMin: Number(form.freeShippingMin),
        shippingFee: Number(form.shippingFee),
      });
      setForm(toForm(data));
      setSaved(toForm(data));
      await reloadStore();
      toast.success('Settings saved. The store is updated');
    } catch (err) {
      setErrors(fieldErrors(err));
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  if (state.loading) return <PageLoader />;
  if (state.error) return <ErrorBox message={state.error} onRetry={load} />;

  const changed = JSON.stringify(form) !== JSON.stringify(saved);
  const err = (k) => errors[k] && <p className="field-error">{errors[k]}</p>;
  const fee = Number(form.shippingFee) || 0;
  const min = Number(form.freeShippingMin) || 0;

  return (
    <form onSubmit={submit} className="mx-auto max-w-3xl space-y-4" noValidate>
      <div>
        <h1 className="text-xl font-semibold">Store settings</h1>
        <p className="text-sm text-gray-500">Changes show in the store as soon as you save.</p>
      </div>

      <section className="card grid gap-4 p-5 sm:grid-cols-2">
        <h2 className="font-semibold sm:col-span-2">Store</h2>
        <div>
          <label htmlFor="s-name" className="label">Store name</label>
          <input id="s-name" className="input" maxLength={40} value={form.storeName} onChange={set('storeName')} />
          {err('storeName')}
        </div>
        <div>
          <label htmlFor="s-tagline" className="label">Tagline (footer and browser tab)</label>
          <input id="s-tagline" className="input" maxLength={120} value={form.tagline} onChange={set('tagline')} />
          {err('tagline')}
        </div>
        <div className="sm:col-span-2">
          <label htmlFor="s-announce" className="label">Announcement bar (optional)</label>
          <input id="s-announce" className="input" maxLength={120} value={form.announcement} onChange={set('announcement')} placeholder="e.g. Free delivery this weekend on every order!" />
          <p className="mt-1 text-xs text-gray-500">Shown in a strip above the header on every page. Leave empty to hide it.</p>
          {err('announcement')}
        </div>
      </section>

      <section className="card grid gap-4 p-5 sm:grid-cols-2">
        <h2 className="font-semibold sm:col-span-2">Delivery</h2>
        <div>
          <label htmlFor="s-fee" className="label">Delivery fee (₹)</label>
          <input id="s-fee" type="number" min="0" step="1" className="input" value={form.shippingFee} onChange={set('shippingFee')} />
          {err('shippingFee')}
        </div>
        <div>
          <label htmlFor="s-min" className="label">Free delivery from (₹)</label>
          <input id="s-min" type="number" min="0" step="1" className="input" value={form.freeShippingMin} onChange={set('freeShippingMin')} />
          {err('freeShippingMin')}
        </div>
        <p className="rounded-md bg-gray-50 px-3 py-2 text-sm text-gray-600 sm:col-span-2">
          {fee === 0 || min === 0
            ? 'Delivery is free on every order.'
            : `Orders under ${formatINR(min)} pay ${formatINR(fee)} for delivery. Orders of ${formatINR(min)} or more get free delivery.`}
        </p>
      </section>

      <section className="card space-y-3 p-5">
        <h2 className="font-semibold">Payments</h2>
        <label className="flex items-start gap-3 text-sm">
          <input type="checkbox" checked={form.codEnabled} onChange={set('codEnabled')} className="mt-0.5 accent-brand-600" />
          <span>
            <span className="block font-medium">Cash on Delivery</span>
            <span className="text-gray-500">Customers pay when the order arrives.</span>
          </span>
        </label>
        {err('codEnabled')}
        <div className="flex items-start gap-3 text-sm">
          <span className="mt-0.5">{state.razorpayEnabled ? <Badge tone="green">On</Badge> : <Badge tone="gray">Off</Badge>}</span>
          <span>
            <span className="block font-medium">Online payments (Razorpay)</span>
            <span className="text-gray-500">
              {state.razorpayEnabled
                ? 'UPI, cards and netbanking are offered at checkout.'
                : 'Add RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET to the server settings (.env) to turn this on. Keys are kept on the server for safety.'}
            </span>
          </span>
        </div>
      </section>

      <section className="card grid gap-4 p-5 sm:grid-cols-2">
        <h2 className="font-semibold sm:col-span-2">Contact details (shown in the footer)</h2>
        <div>
          <label htmlFor="s-phone" className="label">Phone</label>
          <input id="s-phone" type="tel" className="input" maxLength={20} value={form.contactPhone} onChange={set('contactPhone')} placeholder="+91 98765 43210" />
          {err('contactPhone')}
        </div>
        <div>
          <label htmlFor="s-email" className="label">Email</label>
          <input id="s-email" type="email" className="input" value={form.contactEmail} onChange={set('contactEmail')} placeholder="support@yourstore.in" />
          {err('contactEmail')}
        </div>
        <div className="sm:col-span-2">
          <label htmlFor="s-address" className="label">Address</label>
          <textarea id="s-address" rows={2} className="input" maxLength={200} value={form.address} onChange={set('address')} />
          {err('address')}
        </div>
      </section>

      <div className="sticky bottom-0 -mx-4 flex items-center gap-3 border-t border-gray-200 bg-[#f5f6f4]/95 px-4 py-3 backdrop-blur sm:-mx-6 sm:px-6">
        <button type="submit" className="btn-primary" disabled={busy || !changed}>
          {busy ? <Spinner className="h-4 w-4" /> : 'Save settings'}
        </button>
        {changed && (
          <button type="button" className="btn-ghost" onClick={() => { setForm(saved); setErrors({}); }}>
            Undo changes
          </button>
        )}
        {!changed && <span className="text-sm text-gray-500">All changes saved</span>}
      </div>
    </form>
  );
};

export default AdminSettings;
