import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import api, { errorMessage, fieldErrors } from '../../lib/api';
import useAdminCategories from './useAdminCategories';
import ImageUpload from '../../components/ImageUpload';
import { useToast } from '../../context/ToastContext';
import { ErrorBox, PageLoader, Spinner, usePageTitle } from '../../components/ui';
import { discountPercent } from '../../lib/format';

const EMPTY = { name: '', brand: '', category: '', description: '', price: '', mrp: '', stock: '', images: [''], isActive: true, featured: false, variants: [] };

const splitList = (text) => [...new Set(text.split(',').map((s) => s.trim()).filter(Boolean))];
const comboKey = (v) => `${v.size.trim().toLowerCase()}|${v.color.trim().toLowerCase()}`;

// Sizes and colours: each option has its own stock and, if needed, its own price.
const VariantsEditor = ({ variants, onChange, errors, basePrice }) => {
  const [sizes, setSizes] = useState('');
  const [colors, setColors] = useState('');

  const setRow = (i, k, v) => onChange(variants.map((row, n) => (n === i ? { ...row, [k]: v } : row)));
  const generate = () => {
    const s = splitList(sizes);
    const c = splitList(colors);
    if (!s.length && !c.length) return;
    const combos = (s.length ? s : ['']).flatMap((size) => (c.length ? c : ['']).map((color) => ({ size, color, price: '', stock: '' })));
    const have = new Set(variants.map(comboKey));
    onChange([...variants, ...combos.filter((v) => !have.has(comboKey(v)))]);
    setSizes('');
    setColors('');
  };
  const total = variants.reduce((n, v) => n + (Number(v.stock) || 0), 0);
  const rowError = (i) => Object.entries(errors).filter(([k]) => k === `variants.${i}` || k.startsWith(`variants.${i}.`)).map(([, v]) => v)[0];

  return (
    <section className="card space-y-4 p-5">
      <div>
        <p className="label">Sizes and colours (optional)</p>
        <p className="text-xs text-gray-500">
          Add options if customers must pick a size or colour. Each option has its own stock. Leave its price empty to use the selling price
          {basePrice ? ` (₹${basePrice})` : ''}.
        </p>
      </div>

      <div className="grid gap-3 rounded-md bg-gray-50 p-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
        <div>
          <label htmlFor="quick-sizes" className="label">Sizes</label>
          <input id="quick-sizes" className="input" placeholder="S, M, L, XL" value={sizes} onChange={(e) => setSizes(e.target.value)} />
        </div>
        <div>
          <label htmlFor="quick-colors" className="label">Colours</label>
          <input id="quick-colors" className="input" placeholder="Black, White" value={colors} onChange={(e) => setColors(e.target.value)} />
        </div>
        <button type="button" className="btn-outline" onClick={generate} disabled={!sizes.trim() && !colors.trim()}>
          Create options
        </button>
      </div>

      {variants.length > 0 && (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[520px] text-sm">
            <thead>
              <tr className="text-left text-xs uppercase tracking-wide text-gray-500">
                <th className="pb-2 pr-2 font-semibold">Size</th>
                <th className="pb-2 pr-2 font-semibold">Colour</th>
                <th className="pb-2 pr-2 font-semibold">Price (₹, optional)</th>
                <th className="pb-2 pr-2 font-semibold">Stock</th>
                <th className="pb-2" />
              </tr>
            </thead>
            <tbody>
              {variants.map((v, i) => (
                <tr key={v._id || `new-${i}`} className="align-top">
                  <td className="py-1 pr-2">
                    <input className="input" aria-label={`Option ${i + 1} size`} value={v.size} onChange={(e) => setRow(i, 'size', e.target.value)} />
                  </td>
                  <td className="py-1 pr-2">
                    <input className="input" aria-label={`Option ${i + 1} colour`} value={v.color} onChange={(e) => setRow(i, 'color', e.target.value)} />
                  </td>
                  <td className="py-1 pr-2">
                    <input className="input" type="number" min="0" step="0.01" aria-label={`Option ${i + 1} price`} placeholder={basePrice || ''} value={v.price} onChange={(e) => setRow(i, 'price', e.target.value)} />
                  </td>
                  <td className="py-1 pr-2">
                    <input className="input" type="number" min="0" step="1" aria-label={`Option ${i + 1} stock`} value={v.stock} onChange={(e) => setRow(i, 'stock', e.target.value)} />
                    {rowError(i) && <p className="field-error">{rowError(i)}</p>}
                  </td>
                  <td className="py-1">
                    <button type="button" className="btn-ghost px-2" onClick={() => onChange(variants.filter((_, n) => n !== i))} aria-label={`Remove option ${i + 1}`}>
                      ✕
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="mt-2 text-xs text-gray-500">
            {variants.length} {variants.length === 1 ? 'option' : 'options'} · total stock {total}
          </p>
        </div>
      )}
      {errors.variants && <p className="field-error">{errors.variants}</p>}

      <button type="button" className="text-sm font-semibold text-brand-700 hover:underline" onClick={() => onChange([...variants, { size: '', color: '', price: '', stock: '' }])}>
        + Add one option
      </button>
    </section>
  );
};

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
          variants: (data.variants || []).map((v) => ({
            _id: v._id,
            size: v.size || '',
            color: v.color || '',
            price: v.price ? String(v.price) : '',
            stock: String(v.stock),
          })),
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
    if (form.variants.length === 0 && (form.stock === '' || !Number.isInteger(Number(form.stock)) || Number(form.stock) < 0)) {
      e.stock = 'Stock must be a whole number, 0 or more';
    }
    const seen = new Set();
    form.variants.forEach((v, i) => {
      if (!v.size.trim() && !v.color.trim()) e[`variants.${i}`] = 'Enter a size or a colour';
      else if (seen.has(comboKey(v))) e[`variants.${i}`] = 'The same size and colour is listed twice';
      else if (v.stock === '' || !Number.isInteger(Number(v.stock)) || Number(v.stock) < 0) e[`variants.${i}.stock`] = 'Stock must be a whole number, 0 or more';
      else if (v.price !== '' && !(Number(v.price) > 0)) e[`variants.${i}.price`] = 'Price must be more than 0, or empty';
      seen.add(comboKey(v));
    });
    return e;
  };

  const submit = async (e) => {
    e.preventDefault();
    const problems = check();
    setErrors(problems);
    if (Object.keys(problems).length) return;
    setSaving(true);
    const variants = form.variants.map((v) => ({
      ...(v._id ? { _id: v._id } : {}),
      size: v.size.trim(),
      color: v.color.trim(),
      price: v.price === '' ? 0 : Number(v.price),
      stock: Number(v.stock),
    }));
    const body = {
      ...form,
      price: Number(form.price),
      mrp: form.mrp ? Number(form.mrp) : 0,
      // with options, the stock is the total of all options
      stock: variants.length ? variants.reduce((n, v) => n + v.stock, 0) : Number(form.stock),
      images: form.images.map((s) => s.trim()).filter(Boolean),
      variants,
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
          {form.variants.length > 0 ? (
            <>
              <input id="stock" className="input bg-gray-50" value={form.variants.reduce((n, v) => n + (Number(v.stock) || 0), 0)} disabled />
              <p className="mt-1 text-xs text-gray-500">Total of the options below</p>
            </>
          ) : (
            <input id="stock" type="number" min="0" step="1" className="input" value={form.stock} onChange={set('stock')} />
          )}
          {err('stock')}
        </div>
      </section>

      <VariantsEditor
        variants={form.variants}
        onChange={(variants) => setForm({ ...form, variants })}
        errors={errors}
        basePrice={form.price}
      />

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
