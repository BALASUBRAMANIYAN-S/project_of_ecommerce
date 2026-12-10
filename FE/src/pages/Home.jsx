import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api, { errorMessage } from '../lib/api';
import { useStore } from '../context/StoreContext';
import { bannerShade, imageUrl } from '../lib/format';
import ProductCard from '../components/ProductCard';
import { ErrorBox, ProductCardSkeleton, usePageTitle } from '../components/ui';
// A banner links to a store page (/products?...) or to another website (https://...).
const BannerLink = ({ banner, className, style, ...rest }) =>
  banner.link.startsWith('/') ? (
    <Link to={banner.link} className={className} style={style} {...rest} />
  ) : (
    <a href={banner.link} target="_blank" rel="noopener noreferrer" className={className} style={style} {...rest} />
  );

// Full-width hero: the banner photo fills the slide, the banner colour washes over the
// left side for the text. Slides move on when the progress bar under the dots fills up
// (paused while the pointer is over it, and not at all for people who prefer less motion).
const Carousel = ({ slides }) => {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const count = slides.length;
  const current = index < count ? index : 0;

  const go = (d) => setIndex((i) => (i + d + count) % count);
  const next = () => {
    if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) go(1);
  };

  return (
    <section
      className={`relative overflow-hidden rounded-2xl bg-ink shadow-sm ${paused ? 'hero-paused' : ''}`}
      aria-roledescription="carousel"
      aria-label="Offers"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
    >
      <div className="flex transition-transform duration-700 ease-[cubic-bezier(0.65,0,0.35,1)]" style={{ transform: `translateX(-${current * 100}%)` }}>
        {slides.map((s, i) => {
          const active = i === current;
          return (
            <BannerLink
              key={s._id}
              banner={s}
              className="group relative block h-[22rem] w-full shrink-0 overflow-hidden text-white sm:h-[24rem] lg:h-[28rem]"
              style={{ backgroundColor: s.bgColor }}
              aria-hidden={!active}
              tabIndex={active ? 0 : -1}
            >
              {s.image ? (
                <img
                  src={imageUrl(s.image)}
                  alt=""
                  className={`absolute inset-0 h-full w-full object-cover ${active ? 'hero-zoom' : ''}`}
                  loading={i === 0 ? 'eager' : 'lazy'}
                />
              ) : (
                <>
                  <span className="absolute -right-20 -top-24 h-80 w-80 rounded-full bg-white/10" aria-hidden="true" />
                  <span className="absolute -bottom-32 right-40 h-96 w-96 rounded-full bg-white/5" aria-hidden="true" />
                </>
              )}
              <div className="absolute inset-0 sm:hidden" style={{ background: bannerShade(s.bgColor, 'bottom') }} />
              <div className="absolute inset-0 hidden sm:block" style={{ background: bannerShade(s.bgColor, 'side') }} />

              <div className={`relative flex h-full max-w-xl flex-col justify-end px-6 pb-14 sm:justify-center sm:px-14 sm:pb-0 ${active ? 'hero-rise' : 'opacity-0'}`}>
                {s.tag ? (
                  <span className="w-fit rounded-full bg-accent-500 px-3 py-1 text-xs font-bold uppercase tracking-wider text-ink shadow">{s.tag}</span>
                ) : (
                  <span />
                )}
                <p className="mt-4 text-3xl font-extrabold leading-[1.1] tracking-tight drop-shadow-sm sm:text-5xl">{s.title}</p>
                {s.text ? <p className="mt-3 max-w-md text-sm text-white/85 sm:text-lg">{s.text}</p> : <span />}
                {s.buttonLabel ? (
                  <span className="mt-6 inline-flex w-fit items-center gap-2 rounded-full bg-white px-6 py-3 text-sm font-semibold text-ink shadow-lg transition-colors group-hover:bg-accent-500">
                    {s.buttonLabel}
                    <span className="transition-transform duration-300 group-hover:translate-x-1" aria-hidden="true">→</span>
                  </span>
                ) : (
                  <span />
                )}
              </div>
            </BannerLink>
          );
        })}
      </div>
      {count > 1 && (
        <>
          <button type="button" onClick={() => go(-1)} className="absolute left-4 top-1/2 hidden h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-white/15 text-xl text-white ring-1 ring-white/30 backdrop-blur transition hover:bg-white/30 sm:flex" aria-label="Previous slide">
            ‹
          </button>
          <button type="button" onClick={() => go(1)} className="absolute right-4 top-1/2 hidden h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-white/15 text-xl text-white ring-1 ring-white/30 backdrop-blur transition hover:bg-white/30 sm:flex" aria-label="Next slide">
            ›
          </button>
          <div className="absolute bottom-5 left-6 flex items-center gap-2 sm:left-14">
            {slides.map((s, i) => (
              <button
                key={s._id}
                type="button"
                onClick={() => setIndex(i)}
                className={`relative h-1.5 overflow-hidden rounded-full transition-all duration-300 ${i === current ? 'w-10 bg-white/30' : 'w-4 bg-white/50 hover:bg-white/80'}`}
                aria-label={`Show slide ${i + 1}`}
                aria-current={i === current}
              >
                {i === current && <span key={current} className="hero-progress absolute inset-0 rounded-full bg-white" onAnimationEnd={next} />}
              </button>
            ))}
          </div>
          <p className="absolute bottom-4 right-6 hidden text-xs font-semibold tracking-widest text-white/70 sm:block" aria-hidden="true">
            {String(current + 1).padStart(2, '0')} / {String(count).padStart(2, '0')}
          </p>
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
        <div className="h-[22rem] animate-pulse rounded-2xl bg-gray-200 sm:h-[24rem] lg:h-[28rem]" aria-hidden="true" />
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
                className="group flex flex-col items-center gap-2 text-center text-sm font-medium hover:text-brand-700"
              >
                <span className="block aspect-square w-full max-w-[6.5rem] overflow-hidden rounded-full bg-white ring-1 ring-gray-200 transition group-hover:ring-2 group-hover:ring-brand-500">
                  <img src={imageUrl(c.image) || '/favicon.svg'} alt="" className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-110" loading="lazy" />
                </span>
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
