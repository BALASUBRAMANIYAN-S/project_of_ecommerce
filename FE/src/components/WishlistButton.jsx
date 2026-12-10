import { useState } from 'react';
import { useToast } from '../context/ToastContext';
import { useWishlist } from '../context/WishlistContext';
import { errorMessage } from '../lib/api';

// Heart that saves a product to the wishlist or removes it.
const WishlistButton = ({ product, className = '', withLabel = false }) => {
  const { has, toggle } = useWishlist();
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const saved = has(product._id);

  const onClick = async (e) => {
    e.preventDefault();
    e.stopPropagation();
    setBusy(true);
    try {
      const nowSaved = await toggle(product);
      toast.success(nowSaved ? 'Saved to your wishlist' : 'Removed from your wishlist');
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <button
      type="button"
      onClick={onClick}
      disabled={busy}
      aria-pressed={saved}
      aria-label={saved ? `Remove ${product.name} from wishlist` : `Save ${product.name} to wishlist`}
      title={saved ? 'Remove from wishlist' : 'Save to wishlist'}
      className={`inline-flex items-center justify-center gap-2 transition-colors disabled:opacity-60 ${className}`}
    >
      <svg
        className={`h-5 w-5 transition-transform ${saved ? 'scale-110 text-red-500' : 'text-gray-500'}`}
        viewBox="0 0 24 24"
        fill={saved ? 'currentColor' : 'none'}
        stroke="currentColor"
        strokeWidth="1.8"
        aria-hidden="true"
      >
        <path d="M12 20.5s-7.5-4.6-9.3-9.2C1.4 8 3.4 4.5 7 4.5c2 0 3.4 1.1 5 3 1.6-1.9 3-3 5-3 3.6 0 5.6 3.5 4.3 6.8-1.8 4.6-9.3 9.2-9.3 9.2z" />
      </svg>
      {withLabel && <span>{saved ? 'Saved' : 'Wishlist'}</span>}
    </button>
  );
};

export default WishlistButton;
