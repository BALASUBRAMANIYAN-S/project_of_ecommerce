import { useEffect, useRef, useState } from 'react';
import { Link, Outlet, useLocation, useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { useWishlist } from '../context/WishlistContext';
import { useStore } from '../context/StoreContext';
import { useToast } from '../context/ToastContext';

// "ShopNest" -> Shop + Nest, "Green Mart" -> Green + Mart: the second part is drawn in the accent colour
const splitName = (name) => {
  const camel = name.match(/^(.*[a-z])([A-Z][a-z0-9]*)$/);
  if (camel) return [camel[1], camel[2]];
  const i = name.lastIndexOf(' ');
  return i > 0 ? [name.slice(0, i + 1), name.slice(i + 1)] : [name, ''];
};

export const BrandName = ({ className = '' }) => {
  const { storeName } = useStore();
  const [first, second] = splitName(storeName);
  return (
    <span className={className}>
      {first}
      <span className="text-accent-500">{second}</span>
    </span>
  );
};

const Logo = () => {
  const { storeName } = useStore();
  return (
    <Link to="/" className="flex shrink-0 items-center gap-2 text-white" aria-label={`${storeName || 'Store'} home`}>
      <img src="/favicon.svg" alt="" className="h-8 w-8 rounded-md ring-1 ring-white/30" />
      <BrandName className="text-xl font-bold tracking-tight" />
    </Link>
  );
};

const SearchBar = ({ className = '' }) => {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const location = useLocation();
  const [q, setQ] = useState('');

  // show the current search when on the products page
  useEffect(() => {
    setQ(location.pathname === '/products' ? params.get('q') || '' : '');
  }, [location.pathname, params]);

  const submit = (e) => {
    e.preventDefault();
    const text = q.trim();
    navigate(text ? `/products?q=${encodeURIComponent(text)}` : '/products');
  };

  return (
    <form onSubmit={submit} className={`flex ${className}`} role="search">
      <input
        type="search"
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder="Search for products, brands and more"
        aria-label="Search products"
        className="w-full rounded-l-md border-0 px-4 py-2.5 text-sm text-ink placeholder:text-gray-400 focus:ring-2 focus:ring-accent-500"
      />
      <button type="submit" className="rounded-r-md bg-accent-500 px-4 text-ink hover:bg-accent-600" aria-label="Search">
        <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
          <circle cx="11" cy="11" r="7" />
          <path d="m20 20-3.5-3.5" />
        </svg>
      </button>
    </form>
  );
};

const AccountMenu = () => {
  const { user, isAdmin, logout } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const [open, setOpen] = useState(false);
  const ref = useRef(null);

  useEffect(() => {
    const close = (e) => ref.current && !ref.current.contains(e.target) && setOpen(false);
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, []);

  if (!user) {
    return (
      <Link to="/login" className="whitespace-nowrap rounded-md px-3 py-2 text-sm font-semibold text-white hover:bg-white/10">
        Sign in
      </Link>
    );
  }

  const onLogout = async () => {
    setOpen(false);
    await logout();
    toast.success('You have signed out');
    navigate('/');
  };

  return (
    <div className="relative" ref={ref}>
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-haspopup="menu"
        className="flex items-center gap-2 rounded-md px-3 py-2 text-sm font-semibold text-white hover:bg-white/10"
      >
        <span className="flex h-7 w-7 items-center justify-center rounded-full bg-white/15 text-xs">{user.name.charAt(0).toUpperCase()}</span>
        <span className="hidden max-w-[8rem] truncate sm:inline">{user.name.split(' ')[0]}</span>
        <span aria-hidden="true">▾</span>
      </button>
      {open && (
        <div role="menu" className="absolute right-0 z-50 mt-2 w-52 overflow-hidden rounded-md border border-gray-200 bg-white py-1 text-sm text-ink shadow-lg">
          <p className="truncate border-b border-gray-100 px-4 py-2 text-xs text-gray-500">{user.email}</p>
          {isAdmin && (
            <Link role="menuitem" to="/admin" onClick={() => setOpen(false)} className="block px-4 py-2 font-semibold text-brand-700 hover:bg-gray-50">
              Admin dashboard
            </Link>
          )}
          <Link role="menuitem" to="/orders" onClick={() => setOpen(false)} className="block px-4 py-2 hover:bg-gray-50">
            My orders
          </Link>
          <Link role="menuitem" to="/account" onClick={() => setOpen(false)} className="block px-4 py-2 hover:bg-gray-50">
            My account
          </Link>
          <button role="menuitem" type="button" onClick={onLogout} className="block w-full px-4 py-2 text-left text-red-600 hover:bg-gray-50">
            Sign out
          </button>
        </div>
      )}
    </div>
  );
};

const CartLink = () => {
  const { count } = useCart();
  return (
    <Link to="/cart" className="relative flex items-center gap-2 rounded-md px-3 py-2 text-sm font-semibold text-white hover:bg-white/10" aria-label={`Cart, ${count} items`}>
      <svg className="h-6 w-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
        <path d="M3 4h2l2.4 11.2a2 2 0 0 0 2 1.6h7.7a2 2 0 0 0 1.9-1.4L21 8H6" />
        <circle cx="10" cy="20.5" r="1.3" />
        <circle cx="17" cy="20.5" r="1.3" />
      </svg>
      <span className="hidden sm:inline">Cart</span>
      {count > 0 && (
        <span className="absolute -top-0.5 left-6 flex h-5 min-w-5 items-center justify-center rounded-full bg-accent-500 px-1 text-[11px] font-bold text-ink">
          {count > 99 ? '99+' : count}
        </span>
      )}
    </Link>
  );
};

const WishlistLink = () => {
  const { count } = useWishlist();
  return (
    <Link to="/wishlist" className="relative flex items-center rounded-md px-3 py-2 text-white hover:bg-white/10" aria-label={`Wishlist, ${count} items`} title="Wishlist">
      <svg className="h-6 w-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
        <path d="M12 20.5s-7.5-4.6-9.3-9.2C1.4 8 3.4 4.5 7 4.5c2 0 3.4 1.1 5 3 1.6-1.9 3-3 5-3 3.6 0 5.6 3.5 4.3 6.8-1.8 4.6-9.3 9.2-9.3 9.2z" />
      </svg>
      {count > 0 && (
        <span className="absolute -top-0.5 left-6 flex h-5 min-w-5 items-center justify-center rounded-full bg-accent-500 px-1 text-[11px] font-bold text-ink">
          {count > 99 ? '99+' : count}
        </span>
      )}
    </Link>
  );
};

const Header = () => {
  const { categoryNames: categories, announcement } = useStore();
  const { pathname } = useLocation();
  const [params] = useSearchParams();
  const onProducts = pathname === '/products';
  const activeCategory = onProducts ? params.get('category') || '' : null;
  const navClass = (active) => `whitespace-nowrap px-3 py-2 font-medium ${active ? 'text-accent-500' : 'text-white/85 hover:text-white'}`;
  return (
    <header className="sticky top-0 z-40 bg-brand-700 shadow-sm">
      {announcement && <p className="bg-accent-500 px-4 py-1.5 text-center text-xs font-semibold text-ink sm:text-sm">{announcement}</p>}
      <div className="mx-auto flex max-w-7xl flex-wrap items-center gap-3 px-4 py-3 md:flex-nowrap md:gap-6">
        <Logo />
        <SearchBar className="order-last w-full md:order-none md:max-w-2xl md:grow" />
        <div className="ml-auto flex items-center gap-1">
          <AccountMenu />
          <WishlistLink />
          <CartLink />
        </div>
      </div>
      <nav className="border-t border-white/10 bg-brand-800" aria-label="Categories">
        <div className="mx-auto flex max-w-7xl gap-1 overflow-x-auto px-4 text-sm [scrollbar-width:none]">
          <Link to="/products" className={navClass(activeCategory === '')}>
            All products
          </Link>
          {categories.map((c) => (
            <Link key={c} to={`/products?category=${encodeURIComponent(c)}`} className={navClass(activeCategory === c)} aria-current={activeCategory === c ? 'page' : undefined}>
              {c}
            </Link>
          ))}
        </div>
      </nav>
    </header>
  );
};

const Footer = () => {
  const { storeName, tagline, categoryNames, freeShippingMin, shippingFee, codEnabled, razorpayKeyId, contactPhone, contactEmail, address } = useStore();
  const hasContact = contactPhone || contactEmail || address;
  return (
    <footer className="mt-16 bg-ink text-gray-300">
      <div className="mx-auto grid max-w-7xl gap-8 px-4 py-10 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <BrandName className="text-lg font-bold text-white" />
          {tagline && <p className="mt-2 text-sm text-gray-400">{tagline}</p>}
          {hasContact && (
            <ul className="mt-4 space-y-1.5 text-sm text-gray-400">
              {contactPhone && (
                <li>
                  Call <a href={`tel:${contactPhone.replace(/[^d+]/g, '')}`} className="text-gray-200 hover:text-white">{contactPhone}</a>
                </li>
              )}
              {contactEmail && (
                <li>
                  Email <a href={`mailto:${contactEmail}`} className="break-all text-gray-200 hover:text-white">{contactEmail}</a>
                </li>
              )}
              {address && <li className="whitespace-pre-line">{address}</li>}
            </ul>
          )}
        </div>
        {categoryNames.length > 0 && (
          <div>
            <p className="mb-3 text-sm font-semibold text-white">Shop</p>
            <ul className="grid grid-cols-2 gap-1.5 text-sm">
              {categoryNames.map((c) => (
                <li key={c}>
                  <Link to={`/products?category=${encodeURIComponent(c)}`} className="hover:text-white">
                    {c}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        )}
        <div>
          <p className="mb-3 text-sm font-semibold text-white">Your account</p>
          <ul className="space-y-1.5 text-sm">
            <li><Link to="/orders" className="hover:text-white">My orders</Link></li>
            <li><Link to="/account" className="hover:text-white">Account & addresses</Link></li>
            <li><Link to="/wishlist" className="hover:text-white">Wishlist</Link></li>
            <li><Link to="/cart" className="hover:text-white">Cart</Link></li>
          </ul>
        </div>
        <div>
          <p className="mb-3 text-sm font-semibold text-white">{storeName ? `Why ${storeName}` : 'Why shop with us'}</p>
          <ul className="space-y-1.5 text-sm text-gray-400">
            <li>{freeShippingMin > 0 && shippingFee > 0 ? `Free delivery on orders above ₹${freeShippingMin}` : 'Free delivery on every order'}</li>
            {codEnabled && <li>Cash on Delivery available</li>}
            {razorpayKeyId && <li>Secure online payments by Razorpay</li>}
            <li>Cancel any time before shipping</li>
          </ul>
        </div>
      </div>
      <div className="border-t border-white/10 py-4 text-center text-xs text-gray-500">
        © {new Date().getFullYear()} {storeName || 'Online Store'}. All rights reserved.
      </div>
    </footer>
  );
};

const ScrollToTop = () => {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);
  return null;
};

const Layout = () => (
  <div className="flex min-h-screen flex-col">
    <ScrollToTop />
    <Header />
    <main className="mx-auto w-full max-w-7xl grow px-4 py-6">
      <Outlet />
    </main>
    <Footer />
  </div>
);

export default Layout;
