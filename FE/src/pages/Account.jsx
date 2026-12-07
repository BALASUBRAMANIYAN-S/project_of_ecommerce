import { useState } from 'react';
import { Link } from 'react-router-dom';
import api, { errorMessage, fieldErrors } from '../lib/api';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import AddressForm, { AddressText, checkAddress, EMPTY_ADDRESS } from '../components/AddressForm';
import { Badge, Spinner, usePageTitle } from '../components/ui';
import { formatDate } from '../lib/format';

const Profile = () => {
  const { user, setUser } = useAuth();
  const toast = useToast();
  const [form, setForm] = useState({ name: user.name, phone: user.phone || '' });
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setErrors({});
    try {
      const { data } = await api.patch('/auth/me', { name: form.name, phone: form.phone.trim() });
      setUser(data.user);
      toast.success('Profile updated');
    } catch (err) {
      setErrors(fieldErrors(err));
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="card p-5">
      <h2 className="mb-4 text-lg font-semibold">Profile</h2>
      <form onSubmit={submit} className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="p-name" className="label">Full name</label>
          <input id="p-name" className="input" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} autoComplete="name" />
          {errors.name && <p className="field-error">{errors.name}</p>}
        </div>
        <div>
          <label htmlFor="p-phone" className="label">Mobile number</label>
          <input id="p-phone" className="input" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} inputMode="numeric" maxLength={10} autoComplete="tel-national" />
          {errors.phone && <p className="field-error">{errors.phone}</p>}
        </div>
        <div className="sm:col-span-2">
          <p className="label">Email</p>
          <p className="text-sm text-gray-600">{user.email}</p>
        </div>
        <div className="sm:col-span-2">
          <button type="submit" className="btn-primary" disabled={busy}>
            {busy ? <Spinner className="h-4 w-4" /> : 'Save changes'}
          </button>
        </div>
      </form>
    </section>
  );
};

const ChangePassword = () => {
  const toast = useToast();
  const [form, setForm] = useState({ currentPassword: '', newPassword: '', confirm: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    if (form.newPassword.length < 8) return setError('New password must be at least 8 characters');
    if (form.newPassword !== form.confirm) return setError('New passwords do not match');
    setBusy(true);
    try {
      await api.patch('/auth/me/password', { currentPassword: form.currentPassword, newPassword: form.newPassword });
      setForm({ currentPassword: '', newPassword: '', confirm: '' });
      toast.success('Password changed');
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
    return undefined;
  };

  const input = (k, label, autoComplete) => (
    <div>
      <label htmlFor={`pw-${k}`} className="label">{label}</label>
      <input id={`pw-${k}`} type="password" className="input" value={form[k]} onChange={(e) => setForm({ ...form, [k]: e.target.value })} autoComplete={autoComplete} />
    </div>
  );

  return (
    <section className="card p-5">
      <h2 className="mb-4 text-lg font-semibold">Change password</h2>
      <form onSubmit={submit} className="grid gap-4 sm:grid-cols-3">
        {input('currentPassword', 'Current password', 'current-password')}
        {input('newPassword', 'New password', 'new-password')}
        {input('confirm', 'Confirm new password', 'new-password')}
        {error && <p className="text-sm text-red-600 sm:col-span-3" role="alert">{error}</p>}
        <div className="sm:col-span-3">
          <button type="submit" className="btn-outline" disabled={busy || !form.currentPassword}>
            {busy ? <Spinner className="h-4 w-4" /> : 'Update password'}
          </button>
        </div>
      </form>
    </section>
  );
};

const Addresses = () => {
  const { user, setUser } = useAuth();
  const toast = useToast();
  const [adding, setAdding] = useState(false);
  const [form, setForm] = useState({ ...EMPTY_ADDRESS, fullName: user.name, phone: user.phone || '' });
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState('');

  const call = async (key, fn, message) => {
    setBusy(key);
    try {
      const { data } = await fn();
      setUser(data.user);
      toast.success(message);
      return true;
    } catch (err) {
      setErrors(fieldErrors(err));
      toast.error(errorMessage(err));
      return false;
    } finally {
      setBusy('');
    }
  };

  const save = async (e) => {
    e.preventDefault();
    const problems = checkAddress(form);
    setErrors(problems);
    if (Object.keys(problems).length) return;
    if (await call('new', () => api.post('/auth/me/addresses', form), 'Address saved')) {
      setAdding(false);
      setForm({ ...EMPTY_ADDRESS, fullName: user.name, phone: user.phone || '' });
    }
  };

  return (
    <section className="card p-5">
      <div className="mb-4 flex items-center justify-between">
        <h2 className="text-lg font-semibold">Saved addresses</h2>
        {!adding && user.addresses.length < 5 && (
          <button type="button" className="btn-outline" onClick={() => setAdding(true)}>
            + Add address
          </button>
        )}
      </div>

      {user.addresses.length === 0 && !adding && <p className="text-sm text-gray-500">You have no saved addresses yet.</p>}

      <div className="grid gap-3 md:grid-cols-2">
        {user.addresses.map((a) => (
          <div key={a._id} className={`rounded-md border p-4 ${a.isDefault ? 'border-brand-500' : 'border-gray-200'}`}>
            <div className="mb-2 flex items-start justify-between gap-2">
              <AddressText address={a} />
              {a.isDefault && <Badge tone="green">Default</Badge>}
            </div>
            <div className="flex gap-4 text-sm font-semibold">
              {!a.isDefault && (
                <button type="button" className="text-brand-700 hover:underline" disabled={Boolean(busy)} onClick={() => call(a._id, () => api.patch(`/auth/me/addresses/${a._id}/default`), 'Default address updated')}>
                  Make default
                </button>
              )}
              <button
                type="button"
                className="text-red-600 hover:underline"
                disabled={Boolean(busy)}
                onClick={() => window.confirm('Delete this address?') && call(a._id, () => api.delete(`/auth/me/addresses/${a._id}`), 'Address deleted')}
              >
                Delete
              </button>
            </div>
          </div>
        ))}
      </div>

      {adding && (
        <form onSubmit={save} className="mt-4 rounded-md border border-gray-200 p-4">
          <AddressForm value={form} onChange={setForm} errors={errors} />
          <div className="mt-4 flex gap-3">
            <button type="submit" className="btn-primary" disabled={busy === 'new'}>
              {busy === 'new' ? <Spinner className="h-4 w-4" /> : 'Save address'}
            </button>
            <button type="button" className="btn-ghost" onClick={() => { setAdding(false); setErrors({}); }}>
              Cancel
            </button>
          </div>
        </form>
      )}
    </section>
  );
};

const Account = () => {
  usePageTitle('My account');
  const { user } = useAuth();
  return (
    <div className="mx-auto max-w-4xl space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h1 className="text-xl font-semibold">My account</h1>
          <p className="text-sm text-gray-500">Member since {formatDate(user.createdAt)}</p>
        </div>
        <Link to="/orders" className="btn-outline">My orders</Link>
      </div>
      <Profile />
      <Addresses />
      <ChangePassword />
    </div>
  );
};

export default Account;
