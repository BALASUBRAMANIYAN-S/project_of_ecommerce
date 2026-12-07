import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import api, { errorMessage, fieldErrors } from '../../lib/api';
import { useStore } from '../../context/StoreContext';
import { useToast } from '../../context/ToastContext';
import ImageUpload from '../../components/ImageUpload';
import { Badge, ErrorBox, PageLoader, Spinner, usePageTitle } from '../../components/ui';
import { imageUrl } from '../../lib/format';
import { ArrowButtons, move } from './reorder';

const EMPTY = { name: '', image: '', isActive: true };

const AdminCategories = () => {
  usePageTitle('Categories · Admin');
  const { reload: reloadStore } = useStore();
  const toast = useToast();
  const formRef = useRef(null);
  const [state, setState] = useState({ loading: true, items: [], error: null });
  const [form, setForm] = useState(EMPTY);
  const [editing, setEditing] = useState(null); // id of the category being edited
  const [errors, setErrors] = useState({});
  const [busy, setBusy] = useState(false);

  const load = useCallback(
    () =>
      api
        .get('/admin/categories')
        .then(({ data }) => setState({ loading: false, items: data, error: null }))
        .catch((err) => setState({ loading: false, items: [], error: errorMessage(err) })),
    []
  );

  useEffect(() => {
    load();
  }, [load]);

  const refresh = () => Promise.all([load(), reloadStore()]);

  const reset = () => {
    setForm(EMPTY);
    setEditing(null);
    setErrors({});
  };

  const startEdit = (c) => {
    setForm({ name: c.name, image: c.image || '', isActive: c.isActive });
    setEditing(c._id);
    setErrors({});
    formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const submit = async (e) => {
    e.preventDefault();
    const name = form.name.trim();
    if (name.length < 2) {
      setErrors({ name: 'Category name must be at least 2 characters' });
      return;
    }
    setBusy(true);
    try {
      if (editing) await api.put(`/admin/categories/${editing}`, { ...form, name });
      else await api.post('/admin/categories', { ...form, name });
      toast.success(editing ? 'Category saved' : 'Category added');
      reset();
      await refresh();
    } catch (err) {
      setErrors(fieldErrors(err));
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const toggle = async (c) => {
    setBusy(true);
    try {
      await api.put(`/admin/categories/${c._id}`, { name: c.name, image: c.image || '', isActive: !c.isActive });
      toast.success(c.isActive ? `${c.name} is now hidden from the store` : `${c.name} is visible again`);
      await refresh();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  const remove = async (c) => {
    if (!window.confirm(`Delete the category "${c.name}"? This cannot be undone.`)) return;
    setBusy(true);
    try {
      await api.delete(`/admin/categories/${c._id}`);
      toast.success('Category deleted');
      if (editing === c._id) reset();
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
      await api.patch('/admin/categories/reorder', { ids: items.map((c) => c._id) });
      reloadStore();
    } catch (err) {
      toast.error(errorMessage(err));
      load();
    }
  };

  if (state.loading) return <PageLoader />;
  if (state.error) return <ErrorBox message={state.error} onRetry={load} />;

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-xl font-semibold">Categories</h1>
        <p className="text-sm text-gray-500">The order here is the order in the store menu and on the home page.</p>
      </div>

      <form ref={formRef} onSubmit={submit} className="card scroll-mt-4 space-y-4 p-5" noValidate>
        <h2 className="font-semibold">{editing ? `Edit “${state.items.find((c) => c._id === editing)?.name}”` : 'Add a category'}</h2>
        <div className="grid gap-4 md:grid-cols-2">
          <div>
            <label htmlFor="cat-name" className="label">Name</label>
            <input id="cat-name" className="input" value={form.name} maxLength={40} onChange={(e) => setForm({ ...form, name: e.target.value })} placeholder="e.g. Books" />
            {errors.name && <p className="field-error">{errors.name}</p>}
            {editing && <p className="mt-1 text-xs text-gray-500">Renaming also moves its products to the new name.</p>}
            <label className="mt-3 flex items-center gap-2 text-sm">
              <input type="checkbox" checked={form.isActive} onChange={(e) => setForm({ ...form, isActive: e.target.checked })} className="accent-brand-600" />
              Visible in the store
            </label>
          </div>
          <ImageUpload label="Picture" value={form.image} onChange={(image) => setForm((f) => ({ ...f, image }))} error={errors.image} />
        </div>
        <div className="flex gap-3">
          <button type="submit" className="btn-primary" disabled={busy}>
            {busy ? <Spinner className="h-4 w-4" /> : editing ? 'Save category' : 'Add category'}
          </button>
          {editing && (
            <button type="button" className="btn-ghost" onClick={reset}>
              Cancel
            </button>
          )}
        </div>
      </form>

      <div className="card divide-y divide-gray-100">
        {state.items.length === 0 && <p className="p-6 text-center text-sm text-gray-500">No categories yet. Add your first one above.</p>}
        {state.items.map((c, i) => (
          <div key={c._id} className={`flex flex-wrap items-center gap-3 px-4 py-3 ${editing === c._id ? 'bg-brand-50' : ''}`}>
            <ArrowButtons index={i} count={state.items.length} onMove={reorder} disabled={busy} name={c.name} />
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded border border-gray-100 bg-white">
              {c.image ? <img src={imageUrl(c.image)} alt="" className="max-h-full max-w-full object-contain" /> : <span className="text-xs text-gray-300">None</span>}
            </div>
            <div className="min-w-0 grow">
              <p className="font-medium">
                {c.name} {!c.isActive && <Badge tone="gray">Hidden</Badge>}
              </p>
              <Link to={`/admin/products?category=${encodeURIComponent(c.name)}`} className="text-xs text-brand-700 hover:underline">
                {c.productCount} product{c.productCount === 1 ? '' : 's'}
              </Link>
            </div>
            <div className="flex gap-1 text-sm">
              <button type="button" className="btn-ghost px-3 py-1.5" onClick={() => startEdit(c)} disabled={busy}>Edit</button>
              <button type="button" className="btn-ghost px-3 py-1.5" onClick={() => toggle(c)} disabled={busy}>{c.isActive ? 'Hide' : 'Show'}</button>
              <button
                type="button"
                className="btn-ghost px-3 py-1.5 text-red-600 disabled:text-gray-400"
                onClick={() => remove(c)}
                disabled={busy || c.productCount > 0}
                title={c.productCount > 0 ? 'Move or delete its products first, or hide it instead' : undefined}
              >
                Delete
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

export default AdminCategories;
