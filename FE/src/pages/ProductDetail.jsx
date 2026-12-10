import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import api, { errorMessage } from '../lib/api';
import { useCart } from '../context/CartContext';
import { useStore } from '../context/StoreContext';
import { useToast } from '../context/ToastContext';
import ProductCard from '../components/ProductCard';
import WishlistButton from '../components/WishlistButton';
import { Breadcrumbs, EmptyState, ErrorBox, PageLoader, Price, QtyStepper, Spinner, usePageTitle } from '../components/ui';
import { cardPrice, formatINR, hasOptions, variantPrice } from '../lib/format';

const unique = (values) => [...new Set(values.filter(Boolean))];

// Size and colour buttons. An option that does not exist with the other choice is
// hidden from selection; one that exists but is sold out is crossed out.
const OptionPicker = ({ label, values, selected, onSelect, stockFor }) => (
  <div>
    <p className="mb-2 text-sm text-gray-600">
      {label}
      {selected && <span className="ml-1 font-semibold text-ink">: {selected}</span>}
    </p>
    <div className="flex flex-wrap gap-2" role="radiogroup" aria-label={label}>
      {values.map((value) => {
        const stock = stockFor(value);
        const missing = stock === null;
        const soldOut = stock === 0;
        const active = selected === value;
        return (
          <button
            key={value}
            type="button"
            role="radio"
            aria-checked={active}
            disabled={missing}
            onClick={() => onSelect(active ? '' : value)}
            title={missing ? 'Not available in this combination' : soldOut ? 'Sold out' : undefined}
            className={`min-w-[3rem] rounded-md border px-3 py-2 text-sm font-medium transition-colors ${
              active
                ? 'border-brand-600 bg-brand-50 text-brand-700 ring-1 ring-brand-600'
                : 'border-gray-300 bg-white text-ink hover:border-gray-500'
            } ${soldOut ? 'text-gray-400 line-through' : ''} disabled:cursor-not-allowed disabled:opacity-40`}
          >
            {value}
          </button>
        );
      })}
    </div>
  </div>
);

const ProductDetail = () => {
  const { slug } = useParams();
  const navigate = useNavigate();
  const { add, quantityOf, MAX_QTY } = useCart();
  const { freeShippingMin, shippingFee } = useStore();
  const toast = useToast();
  const [state, setState] = useState({ loading: true, product: null, related: [], error: null, notFound: false });
  const [qty, setQty] = useState(1);
  const [imageIndex, setImageIndex] = useState(0);
  const [busy, setBusy] = useState('');
  const [size, setSize] = useState('');
  const [color, setColor] = useState('');

  const load = useCallback(() => {
    setState((s) => ({ ...s, loading: true, error: null }));
    api
      .get(`/products/${slug}`)
      .then(({ data }) => {
        setState({ loading: false, product: data.product, related: data.related, error: null, notFound: false });
        setQty(1);
        setImageIndex(0);
        // a product with a single option has it chosen already
        const only = data.product.variants?.length === 1 ? data.product.variants[0] : null;
        setSize(only?.size || '');
        setColor(only?.color || '');
      })
      .catch((err) =>
        setState({ loading: false, product: null, related: [], error: errorMessage(err), notFound: err?.response?.status === 404 })
      );
  }, [slug]);

  useEffect(load, [load]);
  usePageTitle(state.product?.name || (state.notFound ? 'Product not found' : 'Product'));

  if (state.loading && !state.product) return <PageLoader />;
  if (state.notFound) {
    return <EmptyState title="Product not found" text="It may have been removed or the link is wrong." action={<Link to="/products" className="btn-primary">Browse products</Link>} />;
  }
  if (state.error) return <ErrorBox message={state.error} onRetry={load} />;

  const p = state.product;
  const options = hasOptions(p);
  const sizes = unique((p.variants || []).map((v) => v.size));
  const colors = unique((p.variants || []).map((v) => v.color));
  const variant = options
    ? p.variants.find((v) => (sizes.length ? v.size === size : true) && (colors.length ? v.color === color : true)) || null
    : null;
  const needsChoice = options && !variant;
  // stock of the option with this value and the other current choice; null if that option doesn't exist
  const stockFor = (field, value) => {
    const otherField = field === 'size' ? 'color' : 'size';
    const other = field === 'size' ? color : size;
    const matches = p.variants.filter((v) => v[field] === value && (!other || v[otherField] === other));
    return matches.length ? matches.reduce((n, v) => n + v.stock, 0) : null;
  };

  const stock = variant ? variant.stock : p.stock;
  const shown = variant ? { price: variantPrice(p, variant), from: false } : cardPrice(p);
  const inCart = options ? (variant ? quantityOf(p._id, variant._id) : 0) : quantityOf(p._id);
  const canAdd = Math.max(0, Math.min(stock, MAX_QTY) - inCart);
  const images = p.images.length ? p.images : ['/favicon.svg'];
  const missingLabel = [sizes.length && !size && 'size', colors.length && !color && 'colour'].filter(Boolean).join(' and ');

  const addToCart = async (goToCart) => {
    if (needsChoice) {
      toast.info(`Please choose a ${missingLabel || 'size or colour'}`);
      return;
    }
    setBusy(goToCart ? 'buy' : 'add');
    try {
      const notice = await add(p, Math.min(qty, canAdd), variant);
      if (goToCart) {
        navigate('/cart');
        return;
      }
      if (notice) toast.info(notice);
      else toast.success('Added to cart');
      setQty(1);
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy('');
    }
  };

  return (
    <>
      <Breadcrumbs items={[{ label: 'Home', to: '/' }, { label: p.category, to: `/products?category=${p.category}` }, { label: p.name }]} />

      <div className="card grid gap-8 p-4 sm:p-6 md:grid-cols-2">
        <div>
          <div className="flex aspect-square items-center justify-center rounded-md border border-gray-100 bg-white">
            <img src={images[imageIndex]} alt={p.name} className="max-h-full w-full object-contain p-6" />
          </div>
          {images.length > 1 && (
            <div className="mt-3 flex gap-2">
              {images.map((src, i) => (
                <button
                  key={src}
                  type="button"
                  onClick={() => setImageIndex(i)}
                  className={`h-16 w-16 rounded border p-1 ${i === imageIndex ? 'border-brand-600' : 'border-gray-200'}`}
                  aria-label={`Show image ${i + 1}`}
                >
                  <img src={src} alt="" className="h-full w-full object-contain" />
                </button>
              ))}
            </div>
          )}
        </div>

        <div>
          <div className="flex items-start justify-between gap-3">
            <div>
              {p.brand && <p className="text-sm font-semibold uppercase tracking-wide text-gray-500">{p.brand}</p>}
              <h1 className="mt-1 text-2xl font-semibold leading-snug">{p.name}</h1>
            </div>
            <WishlistButton product={p} withLabel className="shrink-0 rounded-md border border-gray-300 px-3 py-2 text-sm font-semibold hover:border-gray-500" />
          </div>
          <div className="mt-4">
            <Price price={shown.price} mrp={p.mrp} size="lg" prefix={shown.from ? 'From' : null} />
            <p className="mt-1 text-xs text-gray-500">Inclusive of all taxes</p>
          </div>

          {options && (
            <div className="mt-5 space-y-4">
              {sizes.length > 0 && (
                <OptionPicker label="Size" values={sizes} selected={size} onSelect={setSize} stockFor={(v) => stockFor('size', v)} />
              )}
              {colors.length > 0 && (
                <OptionPicker label="Colour" values={colors} selected={color} onSelect={setColor} stockFor={(v) => stockFor('color', v)} />
              )}
            </div>
          )}

          <div className="mt-4 text-sm">
            {needsChoice ? (
              p.stock === 0 ? (
                <p className="font-semibold text-red-600">Out of stock</p>
              ) : (
                <p className="text-gray-600">Choose a {missingLabel || 'size or colour'} to see availability</p>
              )
            ) : stock === 0 ? (
              <p className="font-semibold text-red-600">{options ? 'This option is sold out' : 'Out of stock'}</p>
            ) : stock <= 5 ? (
              <p className="font-semibold text-amber-700">Hurry, only {stock} left in stock</p>
            ) : (
              <p className="font-semibold text-brand-700">In stock</p>
            )}
          </div>

          {p.stock > 0 && (needsChoice || stock > 0) && (
            <div className="mt-6 space-y-4">
              {needsChoice ? null : canAdd > 0 ? (
                <div className="flex items-center gap-3">
                  <span className="text-sm text-gray-600">Quantity</span>
                  <QtyStepper value={Math.min(qty, canAdd)} max={canAdd} onChange={setQty} />
                  {inCart > 0 && <span className="text-xs text-gray-500">{inCart} already in cart</span>}
                </div>
              ) : (
                <p className="text-sm text-gray-600">You already have the maximum quantity of this product in your cart.</p>
              )}
              <div className="flex flex-wrap gap-3">
                <button type="button" className="btn-outline min-w-[10rem] py-3" onClick={() => addToCart(false)} disabled={Boolean(busy) || canAdd === 0}>
                  {busy === 'add' ? <Spinner className="h-4 w-4" /> : 'Add to cart'}
                </button>
                <button
                  type="button"
                  className="btn-accent min-w-[10rem] py-3"
                  onClick={() => (canAdd === 0 ? navigate('/cart') : addToCart(true))}
                  disabled={Boolean(busy)}
                >
                  {busy === 'buy' ? <Spinner className="h-4 w-4" /> : 'Buy now'}
                </button>
              </div>
            </div>
          )}

          <ul className="mt-6 space-y-1.5 border-t border-gray-100 pt-4 text-sm text-gray-600">
            <li>✓ {shown.price >= freeShippingMin || shippingFee === 0 ? 'Free delivery' : `Free delivery on orders above ${formatINR(freeShippingMin)}`}</li>
            <li>✓ Cash on Delivery available</li>
            <li>✓ Cancel any time before the order is shipped</li>
          </ul>

          <div className="mt-6 border-t border-gray-100 pt-4">
            <h2 className="mb-2 font-semibold">About this product</h2>
            <p className="whitespace-pre-line text-sm leading-relaxed text-gray-700">{p.description}</p>
          </div>
        </div>
      </div>

      {state.related.length > 0 && (
        <section className="mt-10">
          <h2 className="mb-4 text-xl font-semibold">More in {p.category}</h2>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {state.related.map((r) => (
              <ProductCard key={r._id} product={r} />
            ))}
          </div>
        </section>
      )}
    </>
  );
};

export default ProductDetail;
