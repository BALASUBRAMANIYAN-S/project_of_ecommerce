import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useCart } from '../context/CartContext';
import { useToast } from '../context/ToastContext';
import { errorMessage } from '../lib/api';
import { cardPrice, discountPercent, hasOptions, productImage } from '../lib/format';
import { Price, Spinner } from './ui';
import WishlistButton from './WishlistButton';

const ProductCard = ({ product }) => {
  const { add, quantityOf } = useCart();
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const inCart = quantityOf(product._id);
  const options = hasOptions(product);
  const shown = cardPrice(product);
  const off = discountPercent(shown.price, product.mrp);
  const out = product.stock === 0;

  const onAdd = async () => {
    setBusy(true);
    try {
      const notice = await add(product, 1);
      if (notice) toast.info(notice);
      else toast.success(`${product.name} added to cart`);
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <article className="card group relative flex flex-col overflow-hidden transition-shadow hover:shadow-md">
      <Link to={`/product/${product.slug}`} className="relative block overflow-hidden bg-gray-100">
        <img
          src={productImage(product)}
          alt={product.name}
          loading="lazy"
          className={`aspect-square w-full object-cover transition-transform duration-500 ease-out group-hover:scale-105 ${out ? 'opacity-50' : ''}`}
        />
        {off > 0 && !out && (
          <span className="absolute left-2 top-2 rounded bg-accent-500 px-1.5 py-0.5 text-xs font-bold text-ink">{off}% OFF</span>
        )}
        {out && <span className="absolute left-2 top-2 rounded bg-gray-800 px-1.5 py-0.5 text-xs font-bold text-white">Out of stock</span>}
      </Link>
      <WishlistButton product={product} className="absolute right-2 top-2 h-9 w-9 rounded-full bg-white/90 shadow-sm ring-1 ring-gray-200 hover:bg-white" />
      <div className="flex grow flex-col border-t border-gray-100 p-3">
        {product.brand && <p className="text-xs uppercase tracking-wide text-gray-500">{product.brand}</p>}
        <Link to={`/product/${product.slug}`} className="mt-0.5 line-clamp-2 min-h-[2.5rem] text-sm font-medium text-ink hover:text-brand-700">
          {product.name}
        </Link>
        <div className="mt-2">
          <Price price={shown.price} mrp={product.mrp} prefix={shown.from ? 'From' : null} />
        </div>
        {options && (
          <p className="mt-1 text-xs text-gray-500">
            {product.variants.length} {product.variants.length === 1 ? 'option' : 'options'}
          </p>
        )}
        {product.stock > 0 && product.stock <= 5 && <p className="mt-1 text-xs font-medium text-amber-700">Only {product.stock} left</p>}
        <div className="mt-auto pt-3">
          {out ? (
            <button type="button" className="btn-outline w-full" disabled>
              Out of stock
            </button>
          ) : options ? (
            <Link to={`/product/${product.slug}`} className="btn-primary w-full">
              {inCart > 0 ? `In cart (${inCart}) · Choose more` : 'Choose options'}
            </Link>
          ) : inCart > 0 ? (
            <Link to="/cart" className="btn-outline w-full">
              In cart ({inCart}) · View
            </Link>
          ) : (
            <button type="button" className="btn-primary w-full" onClick={onAdd} disabled={busy}>
              {busy ? <Spinner className="h-4 w-4" /> : 'Add to cart'}
            </button>
          )}
        </div>
      </div>
    </article>
  );
};

export default ProductCard;
