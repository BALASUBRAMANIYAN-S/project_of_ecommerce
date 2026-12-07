import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import api, { errorMessage } from '../lib/api';
import { useCart } from '../context/CartContext';
import { useStore } from '../context/StoreContext';
import { useToast } from '../context/ToastContext';
import ProductCard from '../components/ProductCard';
import { Breadcrumbs, EmptyState, ErrorBox, PageLoader, Price, QtyStepper, Spinner, usePageTitle } from '../components/ui';
import { formatINR } from '../lib/format';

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

  const load = useCallback(() => {
    setState((s) => ({ ...s, loading: true, error: null }));
    api
      .get(`/products/${slug}`)
      .then(({ data }) => {
        setState({ loading: false, product: data.product, related: data.related, error: null, notFound: false });
        setQty(1);
        setImageIndex(0);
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
  const inCart = quantityOf(p._id);
  const canAdd = Math.max(0, Math.min(p.stock, MAX_QTY) - inCart);
  const images = p.images.length ? p.images : ['/favicon.svg'];

  const addToCart = async (goToCart) => {
    setBusy(goToCart ? 'buy' : 'add');
    try {
      const notice = await add(p, Math.min(qty, canAdd));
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
          {p.brand && <p className="text-sm font-semibold uppercase tracking-wide text-gray-500">{p.brand}</p>}
          <h1 className="mt-1 text-2xl font-semibold leading-snug">{p.name}</h1>
          <div className="mt-4">
            <Price price={p.price} mrp={p.mrp} size="lg" />
            <p className="mt-1 text-xs text-gray-500">Inclusive of all taxes</p>
          </div>

          <div className="mt-4 text-sm">
            {p.stock === 0 ? (
              <p className="font-semibold text-red-600">Out of stock</p>
            ) : p.stock <= 5 ? (
              <p className="font-semibold text-amber-700">Hurry, only {p.stock} left in stock</p>
            ) : (
              <p className="font-semibold text-brand-700">In stock</p>
            )}
          </div>

          {p.stock > 0 && (
            <div className="mt-6 space-y-4">
              {canAdd > 0 ? (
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
            <li>✓ {p.price >= freeShippingMin || shippingFee === 0 ? 'Free delivery' : `Free delivery on orders above ${formatINR(freeShippingMin)}`}</li>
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
