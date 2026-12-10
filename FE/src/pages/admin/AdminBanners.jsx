import { useCallback, useEffect, useRef, useState } from 'react';
import api, { errorMessage, fieldErrors } from '../../lib/api';
import { useStore } from '../../context/StoreContext';
import { useToast } from '../../context/ToastContext';
import ImageUpload from '../../components/ImageUpload';
import { Badge, ErrorBox, PageLoader, Spinner, usePageTitle } from '../../components/ui';
import { bannerShade, imageUrl } from '../../lib/format';
import { ArrowButtons, move } from './reorder';

const EMPTY = { tag: '', title: '', text: '', buttonLabel: 'Shop now', link: '/products', image: '', bgColor: '#0b5a40', isActive: true };
const COLOURS = ['#0b5a40', '#1e3a8a', '#7c2d12', '#581c87', '#9f1239', '#111827', '#0e7490'];

// same look as the home page carousel, so the admin sees the result while typing
const BannerPreview = ({ b, small = false }) => (
  <div
    className={`relative overflow-hidden text-white ${small ? 'rounded-md px-4 py-3' : 'flex min-h-[13rem] items-center rounded-xl px-6 py-6 sm:px-8'}`}
    style={{ backgroundColor: b.bgColor }}
  >
    {b.image && <img src={imageUrl(b.image)} alt="" className="absolute inset-0 h-full w-full object-cover" />}
    <div className="absolute inset-0" style={{ background: bannerShade(b.bgColor, 'side') }} />
    <div className="relative min-w-0 max-w-md">
      {b.tag && <span className="inline-block rounded-full bg-accent-500 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-ink">{b.tag}</span>}
      <p className={`font-extrabold leading-tight ${small ? 'mt-1 truncate text-sm' : 'mt-2 text-3xl tracking-tight'}`}>{b.title || 'Banner title'}</p>
      {!small && b.text && <p className="mt-1 text-sm text-white/85">{b.text}</p>}
      {!small && b.buttonLabel && <span className="mt-4 inline-block rounded-full bg-white px-4 py-2 text-xs font-semibold text-ink">{b.buttonLabel} →</span>}
    </div>
  </div>
);

const AdminBanners = () => {
  usePageTitle('Home banners · Admin');
  const { reload: reloadStore, categoryNames } = useStore();
  const toast = useToast();
  const formRef = useRef(null);
  const [state, setState] = useState({ loading: true, items: [], error: null });
  const [form, setForm] = useState(EMPTY);
  const [editing, setEditing] = useState(null);
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);

  const load = useCallback(
    () =>
      api
        .get('/admin/banners')
        .then(({ data }) => setState({ loading: false, items: data, error: null }))
        .catch((err) => setState({ loading: false, items: [], error: errorMessage(err) })),
    []
  );

  useEffect(() => {
    load();
  }, [load]);

  const refresh = () => Promise.all([load(), reloadStore()]);
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value });

  const reset = () => {
    setForm(EMPTY);
    setEditing(null);
    setErrors({});
  };

  const startEdit = (b) => {
    setForm({ ...EMPTY, ...Object.fromEntries(Object.keys(EMPTY).map((k) => [k, b[k] ?? EMPTY[k]])) });
    setEditing(b._id);
    setErrors({});
    formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const check = () => {
    const e = {};
    if (form.title.trim().length < 2) e.title = 'Enter a title';
    const link = form.link.trim();
    if (!((link.startsWith('/') && !link.startsWith('//')) || link.startsWith('https://'))) e.link = 'Use a store page starting with / or an https:// address';
    return e;
  };

  const submit = async (e) => {
    e.preventDefault();
    const problems = check();
    setErrors(problems);
    if (Object.keys(problems).length) return;
    setBusy(true);
    try {
      if (editing) await api.put(`/admin/banners/${editing}`, form);
      else await api.post('/admin/banners', form);
      toast.success(editing ? 'Banner saved' : 'Banner added');
      reset();
      await refresh();
    } catch (err) {
      setErrors(fieldErrors(err));
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const toggle = async (b) => {
    setBusy(true);
    try {
      const body = Object.fromEntries(Object.keys(EMPTY).map((k) => [k, b[k] ?? EMPTY[k]]));
      await api.put(`/admin/banners/${b._id}`, { ...body, isActive: !b.isActive });
      toast.success(b.isActive ? 'Banner hidden' : 'Banner shown on the home page');
      await refresh();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const remove = async (b) => {
    if (!window.confirm(`Delete the banner "${b.title}"? This cannot be undone.`)) return;
    setBusy(true);
    try {
      await api.delete(`/admin/banners/${b._id}`);
      toast.success('Banner deleted');
      if (editing === b._id) reset();
      await refresh();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const reorder = async (i, d) => {
    const items = move(state.items, i, d);
    setState((s) => ({ ...s, items }));
    try {
      await api.patch('/admin/banners/reorder', { ids: items.map((b) => b._id) });
      reloadStore();
    } catch (err) {
      toast.error(errorMessage(err));
      load();
    }
  };

  if (state.loading) return <PageLoader />;
  if (state.error) return <ErrorBox message={state.error} onRetry={load} />;

  const err = (k) => errors[k] && <p className="field-error">{errors[k]}</p>;

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-semibold">Home banners</h1>
        <p className="text-sm text-gray-500">The slides at the top of the home page. Only visible banners are shown, in this order.</p>
      </div>

      <form ref={formRef} onSubmit={submit} className="card scroll-mt-4 space-y-4 p-5" noValidate>
        <h2 className="font-semibold">{editing ? 'Edit banner' : 'Add a banner'}</h2>
        <BannerPreview b={form} />
        <div className="grid gap-4 md:grid-cols-2">
          <div className="md:col-span-2">
            <label htmlFor="b-title" className="label">Title</label>
            <input id="b-title" className="input" maxLength={80} value={form.title} onChange={set('title')} placeholder="e.g. Diwali sale: up to 60% off" />
            {err('title')}
          </div>
          <div>
            <label htmlFor="b-tag" className="label">Small label (optional)</label>
            <input id="b-tag" className="input" maxLength={30} value={form.tag} onChange={set('tag')} placeholder="e.g. New arrivals" />
          </div>
          <div>
            <label htmlFor="b-button" className="label">Button text</label>
            <input id="b-button" className="input" maxLength={30} value={form.buttonLabel} onChange={set('buttonLabel')} />
          </div>
          <div className="md:col-span-2">
            <label htmlFor="b-text" className="label">Text (optional)</label>
            <input id="b-text" className="input" maxLength={160} value={form.text} onChange={set('text')} />
          </div>
          <div>
            <label htmlFor="b-link" className="label">Opens</label>
            <input id="b-link" className="input" list="b-links" value={form.link} onChange={set('link')} />
            <datalist id="b-links">
              <option value="/products">All products</option>
              <option value="/products?featured=true">Featured products</option>
              {categoryNames.map((c) => (
                <option key={c} value={`/products?category=${encodeURIComponent(c)}`}>{c}</option>
              ))}
            </datalist>
            {err('link')}
            <p className="mt-1 text-xs text-gray-500">Pick a page from the list, type a store page starting with /, or a full https:// address.</p>
          </div>
          <div>
            <p className="label">Background colour</p>
            <div className="flex flex-wrap items-center gap-2">
              {COLOURS.map((c) => (
                <button
                  key={c}
                  type="button"
                  className={`h-8 w-8 rounded-full ring-offset-2 ${form.bgColor.toLowerCase() === c ? 'ring-2 ring-brand-600' : 'ring-1 ring-gray-200'}`}
                  style={{ backgroundColor: c }}
                  onClick={() => setForm({ ...form, bgColor: c })}
                  aria-label={`Colour ${c}`}
                  aria-pressed={form.bgColor.toLowerCase() === c}
                />
              ))}
              <label className="flex items-center gap-1 text-xs text-gray-500">
                <input type="color" value={form.bgColor} onChange={set('bgColor')} className="h-8 w-10 cursor-pointer rounded border border-gray-200" aria-label="Custom colour" />
                Custom
              </label>
            </div>
            {err('bgColor')}
          </div>
          <div className="md:col-span-2">
            <ImageUpload label="Picture (optional)" value={form.image} onChange={(image) => setForm((f) => ({ ...f, image }))} error={errors.image} hint="Fills the whole banner behind the text; the banner colour covers the left side. Use a wide photo (about 1600 × 600) with the subject on the right." />
          </div>
        </div>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" checked={form.isActive} onChange={set('isActive')} className="accent-brand-600" />
          Show on the home page
        </label>
        <div className="flex gap-3">
          <button type="submit" className="btn-primary" disabled={busy}>
            {busy ? <Spinner className="h-4 w-4" /> : editing ? 'Save banner' : 'Add banner'}
          </button>
          {editing && (
            <button type="button" className="btn-ghost" onClick={reset}>
              Cancel
            </button>
          )}
        </div>
      </form>

      <div className="card divide-y divide-gray-100">
        {state.items.length === 0 && <p className="p-6 text-center text-sm text-gray-500">No banners yet. The home page starts with the categories until you add one.</p>}
        {state.items.map((b, i) => (
          <div key={b._id} className={`flex flex-wrap items-center gap-3 px-4 py-3 ${editing === b._id ? 'bg-brand-50' : ''}`}>
            <ArrowButtons index={i} count={state.items.length} onMove={reorder} disabled={busy} name={b.title} />
            <div className={`w-56 shrink-0 ${b.isActive ? '' : 'opacity-50'}`}>
              <BannerPreview b={b} small />
            </div>
            <div className="min-w-0 grow text-sm">
              <p className="font-medium">
                {b.title} {!b.isActive && <Badge tone="gray">Hidden</Badge>}
              </p>
              <p className="truncate text-xs text-gray-500">Opens {b.link}</p>
            </div>
            <div className="flex gap-1 text-sm">
              <button type="button" className="btn-ghost px-3 py-1.5" onClick={() => startEdit(b)} disabled={busy}>Edit</button>
              <button type="button" className="btn-ghost px-3 py-1.5" onClick={() => toggle(b)} disabled={busy}>{b.isActive ? 'Hide' : 'Show'}</button>
              <button type="button" className="btn-ghost px-3 py-1.5 text-red-600" onClick={() => remove(b)} disabled={busy}>Delete</button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

export default AdminBanners;
