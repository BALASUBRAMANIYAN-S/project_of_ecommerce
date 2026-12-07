import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { useStore } from '../context/StoreContext';
import { errorMessage, fieldErrors } from '../lib/api';
import { Spinner, usePageTitle } from '../components/ui';

// only allow going back to a page on this site
const safeNext = (next) => (next && next.startsWith('/') && !next.startsWith('//') ? next : '/');

const AuthShell = ({ title, subtitle, children }) => (
  <div className="mx-auto grid max-w-4xl overflow-hidden rounded-lg border border-gray-200 bg-white md:grid-cols-[2fr_3fr]">
    <div className="hidden flex-col justify-between bg-brand-700 p-8 text-white md:flex">
      <div>
        <h1 className="text-2xl font-semibold">{title}</h1>
        <p className="mt-2 text-white/80">{subtitle}</p>
      </div>
      <ul className="space-y-2 text-sm text-white/80">
        <li>✓ Track your orders</li>
        <li>✓ Save delivery addresses</li>
        <li>✓ Faster checkout</li>
      </ul>
    </div>
    <div className="p-6 sm:p-10">
      <h1 className="mb-6 text-2xl font-semibold md:hidden">{title}</h1>
      {children}
    </div>
  </div>
);

const PasswordInput = ({ id, value, onChange, autoComplete, invalid }) => {
  const [show, setShow] = useState(false);
  return (
    <div className="relative">
      <input
        id={id}
        type={show ? 'text' : 'password'}
        value={value}
        onChange={onChange}
        autoComplete={autoComplete}
        className={`input pr-16 ${invalid ? 'border-red-400' : ''}`}
        aria-invalid={invalid}
        required
      />
      <button type="button" onClick={() => setShow((v) => !v)} className="absolute inset-y-0 right-0 px-3 text-xs font-semibold text-gray-500 hover:text-ink">
        {show ? 'Hide' : 'Show'}
      </button>
    </div>
  );
};

export const Login = () => {
  usePageTitle('Sign in');
  const { login } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [form, setForm] = useState({ email: '', password: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const user = await login(form.email.trim(), form.password);
      toast.success(`Welcome back, ${user.name.split(' ')[0]}`);
      navigate(safeNext(params.get('next')), { replace: true });
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <AuthShell title="Sign in" subtitle="Welcome back! Sign in to see your orders and checkout faster.">
      <form onSubmit={submit} className="space-y-4" noValidate>
        {error && <p className="rounded bg-red-50 px-3 py-2 text-sm text-red-700" role="alert">{error}</p>}
        <div>
          <label htmlFor="email" className="label">Email</label>
          <input id="email" type="email" className="input" autoComplete="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} required />
        </div>
        <div>
          <label htmlFor="password" className="label">Password</label>
          <PasswordInput id="password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} autoComplete="current-password" />
        </div>
        <button type="submit" className="btn-primary w-full py-3" disabled={busy || !form.email || !form.password}>
          {busy ? <Spinner className="h-4 w-4" /> : 'Sign in'}
        </button>
        <p className="text-center text-sm text-gray-600">
          New here?{' '}
          <Link to={`/register${params.get('next') ? `?next=${encodeURIComponent(params.get('next'))}` : ''}`} className="font-semibold text-brand-700 hover:underline">
            Create an account
          </Link>
        </p>
      </form>
    </AuthShell>
  );
};

export const Register = () => {
  const { storeName } = useStore();
  usePageTitle('Create account');
  const { register } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [form, setForm] = useState({ name: '', email: '', password: '', confirm: '' });
  const [errors, setErrors] = useState({});
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    const problems = {};
    if (form.name.trim().length < 2) problems.name = 'Please enter your name';
    if (!/^\S+@\S+\.\S+$/.test(form.email.trim())) problems.email = 'Enter a valid email address';
    if (form.password.length < 8) problems.password = 'Password must be at least 8 characters';
    if (form.confirm !== form.password) problems.confirm = 'Passwords do not match';
    setErrors(problems);
    if (Object.keys(problems).length) return;

    setBusy(true);
    setError('');
    try {
      const user = await register({ name: form.name.trim(), email: form.email.trim(), password: form.password });
      toast.success(`Welcome${storeName ? ` to ${storeName}` : ''}, ${user.name.split(' ')[0]}!`);
      navigate(safeNext(params.get('next')), { replace: true });
    } catch (err) {
      setErrors(fieldErrors(err));
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const field = (k, label, type, autoComplete) => (
    <div>
      <label htmlFor={k} className="label">{label}</label>
      {type === 'password' ? (
        <PasswordInput id={k} value={form[k]} onChange={set(k)} autoComplete={autoComplete} invalid={Boolean(errors[k])} />
      ) : (
        <input id={k} type={type} className={`input ${errors[k] ? 'border-red-400' : ''}`} autoComplete={autoComplete} value={form[k]} onChange={set(k)} aria-invalid={Boolean(errors[k])} required />
      )}
      {errors[k] && <p className="field-error">{errors[k]}</p>}
    </div>
  );

  return (
    <AuthShell title="Create your account" subtitle="It only takes a minute.">
      <form onSubmit={submit} className="space-y-4" noValidate>
        {error && !Object.keys(errors).length && <p className="rounded bg-red-50 px-3 py-2 text-sm text-red-700" role="alert">{error}</p>}
        {field('name', 'Full name', 'text', 'name')}
        {field('email', 'Email', 'email', 'email')}
        {field('password', 'Password (at least 8 characters)', 'password', 'new-password')}
        {field('confirm', 'Confirm password', 'password', 'new-password')}
        <button type="submit" className="btn-primary w-full py-3" disabled={busy}>
          {busy ? <Spinner className="h-4 w-4" /> : 'Create account'}
        </button>
        <p className="text-center text-sm text-gray-600">
          Already have an account?{' '}
          <Link to={`/login${params.get('next') ? `?next=${encodeURIComponent(params.get('next'))}` : ''}`} className="font-semibold text-brand-700 hover:underline">
            Sign in
          </Link>
        </p>
      </form>
    </AuthShell>
  );
};
