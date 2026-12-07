import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api, { errorMessage } from '../lib/api';
import { useStore } from '../context/StoreContext';
import { imageUrl } from '../lib/format';
import ProductCard from '../components/ProductCard';
import { ErrorBox, ProductCardSkeleton, usePageTitle } from '../components/ui';
// A banner links to a store page (/products?...) or to another website (https://...).
const BannerLink = ({ banner, className, style, ...rest }) =>
  banner.link.startsWith('/') ? (
    <Link to={banner.link} className={className} style={style} {...rest} />
  ) : (
    <a href={banner.link} target="_blank" rel="noopener noreferrer" className={className} style={style} {...rest} />
  );

const Carousel = ({ slides }) => {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const count = slides.length;
  const current = index < count ? index : 0;

  useEffect(() => {
    if (count < 2 || paused || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined;
    const t = setInterval(() => setIndex((i) => (i + 1) % count), 5000);
    return () => clearInterval(t);
  }, [paused, count]);

  const go = (d) => setIndex((i) => (i + d + count) % count);

  return (
    <section
      className="relative overflow-hidden rounded-lg bg-white"
      aria-roledescription="carousel"
      aria-label="Offers"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
    >
      <div className="flex transition-transform duration-500" style={{ transform: `translateX(-${current * 100}%)` }}>
        {slides.map((s, i) => (
          <BannerLink
            key={s._id}
            banner={s}
            className="flex min-h-[12rem] w-full shrink-0 items-center justify-between gap-6 px-6 py-8 text-white sm:min-h-[16rem] sm:px-14 sm:py-12"
            style={{ backgroundColor: s.bgColor }}
            aria-hidden={i !== current}
            tabIndex={i === current ? 0 : -1}
          >
            <div className="max-w-lg">
              {s.tag && <span className="inline-block rounded bg-accent-500 px-2 py-0.5 text-xs font-bold uppercase tracking-wide text-ink">{s.tag}</span>}
              <p className="mt-3 text-2xl font-bold leading-tight sm:text-4xl">{s.title}</p>
              {s.text && <p className="mt-2 text-sm text-white/80 sm:text-base">{s.text}</p>}
              {s.buttonLabel && <span className="mt-5 inline-block rounded-md bg-white px-4 py-2 text-sm font-semibold text-ink">{s.buttonLabel} →</span>}
            </div>
            {s.image && (
              <img src={imageUrl(s.image)} alt="" className="hidden h-40 w-40 shrink-0 rounded-full bg-white object-contain p-6 sm:block lg:h-52 lg:w-52" />
            )}
          </BannerLink>
        ))}
      </div>
      {count > 1 && (
        <>
          <button type="button" onClick={() => go(-1)} className="absolute left-2 top-1/2 hidden h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 text-lg shadow hover:bg-white sm:flex" aria-label="Previous slide">
            ‹
          </button>
          <button type="button" onClick={() => go(1)} className="absolute right-2 top-1/2 hidden h-10 w-10 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 text-lg shadow hover:bg-white sm:flex" aria-label="Next slide">
            ›
          </button>
          <div className="absolute bottom-3 left-1/2 flex -translate-x-1/2 gap-1.5">
            {slides.map((s, i) => (
              <button
                key={s._id}
                type="button"
                onClick={() => setIndex(i)}
                className={`h-2 rounded-full transition-all ${i === current ? 'w-6 bg-white' : 'w-2 bg-white/60'}`}
                aria-label={`Show slide ${i + 1}`}
                aria-current={i === current}
              />
            ))}
          </div>
        </>
      )}
    </section>
  );
};

const ProductRow = ({ title, link, query }) => {
  const [state, setState] = useState({ loading: true, items: [], error: null });

  const load = useCallback(() => {
    setState((s) => ({ ...s, loading: true, error: null }));
    api
      .get('/products', { params: query })
      .then(({ data }) => setState({ loading: false, items: data.items, error: null }))
      .catch((err) => setState({ loading: false, items: [], error: errorMessage(err) }));
  }, [query]);

  useEffect(load, [load]);

  if (!state.loading && !state.error && state.items.length === 0) return null;

  return (
    <section className="mt-10">
      <div className="mb-4 flex items-end justify-between gap-4">
        <h2 className="text-xl font-semibold">{title}</h2>
        <Link to={link} className="text-sm font-semibold text-brand-700 hover:underline">
          View all →
        </Link>
      </div>
      {state.error ? (
        <ErrorBox message={state.error} onRetry={load} />
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
          {state.loading
            ? Array.from({ length: 5 }, (_, i) => <ProductCardSkeleton key={i} />)
            : state.items.map((p) => <ProductCard key={p._id} product={p} />)}
        </div>
      )}
    </section>
  );
};

const FEATURED = { featured: 'true', limit: 5 };
const NEWEST = { sort: 'newest', limit: 5 };

const Home = () => {
  usePageTitle('');
  const { loaded, storeName, banners, categories, freeShippingMin, shippingFee, codEnabled, razorpayKeyId } = useStore();

  const perks = [
    ['Free delivery', freeShippingMin > 0 && shippingFee > 0 ? `On orders above ₹${freeShippingMin}` : 'On every order'],
    codEnabled && ['Cash on Delivery', 'Pay when it arrives'],
    razorpayKeyId && ['Secure payments', 'UPI, cards & netbanking'],
    ['Easy cancellation', 'Any time before shipping'],
  ].filter(Boolean);

  return (
    <>
      {!loaded ? (
        <div className="h-48 animate-pulse rounded-lg bg-gray-200 sm:h-64" aria-hidden="true" />
      ) : (
        banners.length > 0 && <Carousel slides={banners} />
      )}

      <section className={`grid grid-cols-2 gap-3 text-sm ${['', '', 'sm:grid-cols-2', 'sm:grid-cols-3', 'sm:grid-cols-4'][perks.length]} ${banners.length || !loaded ? 'mt-6' : ''}`}>
        {perks.map(([t, d]) => (
          <div key={t} className="card px-4 py-3">
            <p className="font-semibold">{t}</p>
            <p className="text-gray-500">{d}</p>
          </div>
        ))}
      </section>

      {categories.length > 0 && (
        <section className="mt-10">
          <h2 className="mb-4 text-xl font-semibold">Shop by category</h2>
          <div className="grid grid-cols-3 gap-3 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-8">
            {categories.map((c) => (
              <Link
                key={c.name}
                to={`/products?category=${encodeURIComponent(c.name)}`}
                className="card flex flex-col items-center gap-2 p-3 text-center text-sm font-medium hover:border-brand-500 hover:text-brand-700"
              >
                <img src={imageUrl(c.image) || '/favicon.svg'} alt="" className="h-14 w-14 object-contain" loading="lazy" />
                <span className="line-clamp-2">{c.name}</span>
              </Link>
            ))}
          </div>
        </section>
      )}

      {loaded && banners.length === 0 && categories.length === 0 && (
        <div className="card mt-6 px-6 py-12 text-center">
          <p className="text-lg font-semibold">{storeName ? `${storeName} is opening soon` : 'Opening soon'}</p>
          <p className="mt-1 text-sm text-gray-500">Products will appear here as soon as they are added.</p>
          <Link to="/products" className="btn-outline mt-4 inline-flex">Browse products</Link>
        </div>
      )}

      <ProductRow title="Featured products" link="/products?featured=true" query={FEATURED} />
      <ProductRow title="New arrivals" link="/products?sort=newest" query={NEWEST} />
    </>
  );
};

export default Home;
