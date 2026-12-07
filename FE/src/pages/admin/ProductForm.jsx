import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import api, { errorMessage, fieldErrors } from '../../lib/api';
import useAdminCategories from './useAdminCategories';
import ImageUpload from '../../components/ImageUpload';
import { useToast } from '../../context/ToastContext';
import { ErrorBox, PageLoader, Spinner, usePageTitle } from '../../components/ui';
import { discountPercent } from '../../lib/format';

const EMPTY = { name: '', brand: '', category: '', description: '', price: '', mrp: '', stock: '', images: [''], isActive: true, featured: false };

const ProductForm = () => {
  const { id } = useParams();
  const isNew = !id;
  usePageTitle(isNew ? 'Add product · Admin' : 'Edit product · Admin');
  const categories = useAdminCategories();
  const toast = useToast();
  const navigate = useNavigate();
  const [form, setForm] = useState(EMPTY);
  const [loading, setLoading] = useState(!isNew);
  const [loadError, setLoadError] = useState(null);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (isNew) return;
    api
      .get(`/admin/products/${id}`)
      .then(({ data }) =>
        setForm({
          name: data.name,
          brand: data.brand || '',
          category: data.category,
          description: data.description,
          price: String(data.price),
          mrp: data.mrp ? String(data.mrp) : '',
          stock: String(data.stock),
          images: data.images.length ? data.images : [''],
          isActive: data.isActive,
          featured: data.featured,
        })
      )
      .catch((err) => setLoadError(errorMessage(err)))
      .finally(() => setLoading(false));
  }, [id, isNew]);

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value });
  const setImage = (i, v) => setForm({ ...form, images: form.images.map((x, n) => (n === i ? v : x)) });

  const check = () => {
    const e = {};
    if (form.name.trim().length < 2) e.name = 'Enter the product name';
    if (!form.category) e.category = 'Choose a category';
    if (form.description.trim().length < 10) e.description = 'Description should be at least 10 characters';
    if (!(Number(form.price) > 0)) e.price = 'Price must be more than 0';
    if (form.mrp && Number(form.mrp) < Number(form.price)) e.mrp = 'MRP should not be lower than the price';
    if (form.stock === '' || !Number.isInteger(Number(form.stock)) || Number(form.stock) < 0) e.stock = 'Stock must be a whole number, 0 or more';
    return e;
  };

  const submit = async (e) => {
    e.preventDefault();
    const problems = check();
    setErrors(problems);
    if (Object.keys(problems).length) return;
    setSaving(true);
    const body = {
      ...form,
      price: Number(form.price),
      mrp: form.mrp ? Number(form.mrp) : 0,
      stock: Number(form.stock),
      images: form.images.map((s) => s.trim()).filter(Boolean),
    };
    const categoryImage = categories.find((c) => c.name === form.category)?.image;
    if (body.images.length === 0 && categoryImage) body.images = [categoryImage];
    try {
      if (isNew) await api.post('/admin/products', body);
      else await api.put(`/admin/products/${id}`, body);
      toast.success(isNew ? 'Product added' : 'Product saved');
      navigate('/admin/products');
    } catch (err) {
      setErrors(fieldErrors(err));
      toast.error(errorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <PageLoader />;
  if (loadError) return <ErrorBox message={loadError} />;

  const off = discountPercent(Number(form.price), Number(form.mrp));
  const err = (k) => errors[k] && <p className="field-error">{errors[k]}</p>;

  return (
    <form onSubmit={submit} className="mx-auto max-w-3xl space-y-4" noValidate>
      <div className="flex items-center justify-between gap-3">
        <div>
          <Link to="/admin/products" className="text-sm font-semibold text-brand-700 hover:underline">← Products</Link>
          <h1 className="mt-1 text-xl font-semibold">{isNew ? 'Add product' : 'Edit product'}</h1>
        </div>
      </div>

      <section className="card grid gap-4 p-5 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <label htmlFor="name" className="label">Product name</label>
          <input id="name" className="input" value={form.name} onChange={set('name')} />
          {err('name')}
        </div>
        <div>
          <label htmlFor="brand" className="label">Brand (optional)</label>
          <input id="brand" className="input" value={form.brand} onChange={set('brand')} />
        </div>
        <div>
          <label htmlFor="category" className="label">Category</label>
          <select id="category" className="input" value={form.category} onChange={set('category')}>
            <option value="">Choose category</option>
            {categories.map((c) => (
              <option key={c.name} value={c.name}>
                {c.name}
                {c.isActive ? '' : ' (hidden)'}
              </option>
            ))}
          </select>
          {err('category')}
        </div>
        <div className="sm:col-span-2">
          <label htmlFor="description" className="label">Description</label>
          <textarea id="description" rows={5} className="input" value={form.description} onChange={set('description')} />
          {err('description')}
        </div>
      </section>

      <section className="card grid gap-4 p-5 sm:grid-cols-3">
        <div>
          <label htmlFor="price" className="label">Selling price (₹)</label>
          <input id="price" type="number" min="0" step="0.01" className="input" value={form.price} onChange={set('price')} />
          {err('price')}
        </div>
        <div>
          <label htmlFor="mrp" className="label">MRP (₹, optional)</label>
          <input id="mrp" type="number" min="0" step="0.01" className="input" value={form.mrp} onChange={set('mrp')} />
          {err('mrp')}
          {off > 0 && <p className="mt-1 text-xs text-brand-700">Shows as {off}% off</p>}
        </div>
        <div>
          <label htmlFor="stock" className="label">Stock</label>
          <input id="stock" type="number" min="0" step="1" className="input" value={form.stock} onChange={set('stock')} />
          {err('stock')}
        </div>
      </section>

      <section className="card space-y-3 p-5">
        <div>
          <p className="label">Images</p>
          <p className="text-xs text-gray-500">
            Upload pictures from your computer or paste a link. The first picture is the main one. If you add none, the category picture is used.
          </p>
        </div>
        {form.images.map((src, i) => (
          <div key={i} className="flex items-start gap-2 border-t border-gray-100 pt-3 first-of-type:border-0">
            <div className="grow">
              <ImageUpload
                label={i === 0 ? 'Main picture' : `Picture ${i + 1}`}
                value={src}
                onChange={(v) => setImage(i, v)}
                size="h-16 w-16"
              />
            </div>
            {form.images.length > 1 && (
              <button type="button" className="btn-ghost px-2" onClick={() => setForm({ ...form, images: form.images.filter((_, n) => n !== i) })} aria-label={`Remove picture ${i + 1}`}>
                ✕
              </button>
            )}
          </div>
        ))}
        {errors.images && <p className="field-error">{errors.images}</p>}
        {Object.entries(errors).filter(([k]) => k.startsWith('images.')).map(([k, v]) => <p key={k} className="field-error">{v}</p>)}
        {form.images.length < 8 && (
          <button type="button" className="text-sm font-semibold text-brand-700 hover:underline" onClick={() => setForm({ ...form, images: [...form.images, ''] })}>
            + Add another picture
          </button>
        )}
      </section>

      <section className="card flex flex-wrap gap-6 p-5 text-sm">
        <label className="flex items-center gap-2">
          <input type="checkbox" checked={form.isActive} onChange={set('isActive')} className="accent-brand-600" />
          Visible in the store
        </label>
        <label className="flex items-center gap-2">
          <input type="checkbox" checked={form.featured} onChange={set('featured')} className="accent-brand-600" />
          Featured on the home page
        </label>
      </section>

      <div className="flex gap-3">
        <button type="submit" className="btn-primary" disabled={saving}>
          {saving ? <Spinner className="h-4 w-4" /> : isNew ? 'Add product' : 'Save changes'}
        </button>
        <Link to="/admin/products" className="btn-ghost">Cancel</Link>
      </div>
    </form>
  );
};

export default ProductForm;
