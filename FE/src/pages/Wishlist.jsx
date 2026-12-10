import { Link } from 'react-router-dom';
import ProductCard from '../components/ProductCard';
import { EmptyState, PageLoader, usePageTitle } from '../components/ui';
import { useAuth } from '../context/AuthContext';
import { useWishlist } from '../context/WishlistContext';

const Wishlist = () => {
  usePageTitle('Wishlist');
  const { items, count, loading } = useWishlist();
  const { user } = useAuth();

  if (loading) return <PageLoader />;

  if (count === 0) {
    return (
      <EmptyState
        title="Your wishlist is empty"
        text="Tap the heart on any product to save it here for later."
        action={<Link to="/products" className="btn-primary">Browse products</Link>}
      />
    );
  }

  return (
    <>
      <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
        <h1 className="text-xl font-semibold">My wishlist ({count})</h1>
        {!user && (
          <p className="text-sm text-gray-600">
            <Link to="/login?next=/wishlist" className="font-semibold text-brand-700 hover:underline">Sign in</Link> to keep your wishlist on every device.
          </p>
        )}
      </div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
        {items.map((p) => (
          <ProductCard key={p._id} product={p} />
        ))}
      </div>
    </>
  );
};

export default Wishlist;
