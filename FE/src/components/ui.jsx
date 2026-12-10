/* eslint-disable react-refresh/only-export-components */
import { useEffect } from 'react';
import { Link } from 'react-router-dom';
import { discountPercent, formatINR, ORDER_STATUS, PAYMENT_STATUS } from '../lib/format';
import { useStore } from '../context/StoreContext';

export const usePageTitle = (title) => {
  const { storeName, tagline } = useStore();
  useEffect(() => {
    const name = storeName || 'Online Store';
    document.title = title ? `${title} | ${name}` : tagline ? `${name} | ${tagline}` : name;
  }, [title, storeName, tagline]);
};

export const Spinner = ({ className = 'h-5 w-5' }) => (
  <svg className={`animate-spin ${className}`} viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <circle cx="12" cy="12" r="10" stroke="currentColor" strokeOpacity="0.25" strokeWidth="4" />
    <path d="M22 12a10 10 0 0 0-10-10" stroke="currentColor" strokeWidth="4" strokeLinecap="round" />
  </svg>
);

export const PageLoader = () => (
  <div className="flex min-h-[40vh] items-center justify-center text-brand-600" role="status" aria-label="Loading">
    <Spinner className="h-8 w-8" />
  </div>
);

export const Price = ({ price, mrp, size = 'md', prefix }) => {
  const off = discountPercent(price, mrp);
  const big = size === 'lg';
  return (
    <div className="flex flex-wrap items-baseline gap-x-2">
      {prefix && <span className="text-xs text-gray-500">{prefix}</span>}
      <span className={`font-semibold text-ink ${big ? 'text-3xl' : 'text-lg'}`}>{formatINR(price)}</span>
      {off > 0 && (
        <>
          <span className={`text-gray-400 line-through ${big ? 'text-base' : 'text-sm'}`}>{formatINR(mrp)}</span>
          <span className={`font-semibold text-brand-600 ${big ? 'text-base' : 'text-sm'}`}>{off}% off</span>
        </>
      )}
    </div>
  );
};

const TONE_CLASSES = {
  amber: 'bg-amber-50 text-amber-800 ring-amber-200',
  blue: 'bg-sky-50 text-sky-800 ring-sky-200',
  indigo: 'bg-indigo-50 text-indigo-800 ring-indigo-200',
  violet: 'bg-violet-50 text-violet-800 ring-violet-200',
  green: 'bg-brand-50 text-brand-700 ring-brand-200',
  red: 'bg-red-50 text-red-700 ring-red-200',
  gray: 'bg-gray-100 text-gray-700 ring-gray-200',
};

export const Badge = ({ tone = 'gray', children }) => (
  <span className={`inline-flex items-center rounded px-2 py-0.5 text-xs font-semibold ring-1 ring-inset ${TONE_CLASSES[tone]}`}>
    {children}
  </span>
);

export const OrderStatusBadge = ({ status }) => {
  const s = ORDER_STATUS[status] || { label: status, tone: 'gray' };
  return <Badge tone={s.tone}>{s.label}</Badge>;
};

export const PaymentBadge = ({ status, orderStatus }) => {
  if (orderStatus === 'cancelled' && (status === 'pending' || status === 'failed')) return <Badge tone='gray'>Not charged</Badge>;
  const s = PAYMENT_STATUS[status] || { label: status, tone: 'gray' };
  return <Badge tone={s.tone}>{s.label}</Badge>;
};

export const QtyStepper = ({ value, min = 1, max = 10, onChange, disabled }) => (
  <div className="inline-flex items-center rounded-md border border-gray-300 bg-white">
    <button
      type="button"
      className="h-9 w-9 text-lg text-gray-600 hover:text-ink disabled:opacity-40"
      onClick={() => onChange(value - 1)}
      disabled={disabled || value <= min}
      aria-label="Decrease quantity"
    >
      −
    </button>
    <span className="w-8 text-center text-sm font-semibold" aria-live="polite">{value}</span>
    <button
      type="button"
      className="h-9 w-9 text-lg text-gray-600 hover:text-ink disabled:opacity-40"
      onClick={() => onChange(value + 1)}
      disabled={disabled || value >= max}
      aria-label="Increase quantity"
    >
      +
    </button>
  </div>
);

export const EmptyState = ({ title, text, action }) => (
  <div className="card flex flex-col items-center px-6 py-14 text-center">
    <svg className="mb-4 h-14 w-14 text-gray-300" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
      <path d="M3 7h18l-1.6 11.2a2 2 0 0 1-2 1.8H6.6a2 2 0 0 1-2-1.8L3 7z" />
      <path d="M8 7V5a4 4 0 0 1 8 0v2" />
    </svg>
    <h2 className="text-lg font-semibold">{title}</h2>
    {text && <p className="mt-1 max-w-sm text-sm text-gray-500">{text}</p>}
    {action && <div className="mt-5">{action}</div>}
  </div>
);

export const ErrorBox = ({ message, onRetry }) => (
  <div className="card flex flex-col items-center px-6 py-10 text-center">
    <p className="text-sm text-red-600">{message}</p>
    {onRetry && (
      <button type="button" className="btn-outline mt-4" onClick={onRetry}>
        Try again
      </button>
    )}
  </div>
);

export const Pagination = ({ page, pages, onChange }) => {
  if (pages <= 1) return null;
  const nums = [];
  for (let n = Math.max(1, page - 2); n <= Math.min(pages, page + 2); n++) nums.push(n);
  return (
    <nav className="mt-8 flex items-center justify-center gap-1" aria-label="Pagination">
      <button type="button" className="btn-ghost px-3" disabled={page <= 1} onClick={() => onChange(page - 1)}>
        ← Prev
      </button>
      {nums.map((n) => (
        <button
          key={n}
          type="button"
          onClick={() => onChange(n)}
          aria-current={n === page ? 'page' : undefined}
          className={`h-9 min-w-9 rounded-md px-3 text-sm font-semibold ${n === page ? 'bg-brand-600 text-white' : 'text-gray-600 hover:bg-gray-100'}`}
        >
          {n}
        </button>
      ))}
      <button type="button" className="btn-ghost px-3" disabled={page >= pages} onClick={() => onChange(page + 1)}>
        Next →
      </button>
    </nav>
  );
};

export const Breadcrumbs = ({ items }) => (
  <nav className="mb-4 text-sm text-gray-500" aria-label="Breadcrumb">
    {items.map((item, i) => (
      <span key={item.label}>
        {i > 0 && <span className="mx-1.5">/</span>}
        {item.to ? (
          <Link to={item.to} className="hover:text-brand-700">
            {item.label}
          </Link>
        ) : (
          <span className="text-ink">{item.label}</span>
        )}
      </span>
    ))}
  </nav>
);

export const ProductCardSkeleton = () => (
  <div className="card overflow-hidden">
    <div className="skeleton aspect-square" />
    <div className="space-y-2 p-3">
      <div className="skeleton h-4 w-3/4 rounded" />
      <div className="skeleton h-4 w-1/2 rounded" />
      <div className="skeleton h-9 w-full rounded" />
    </div>
  </div>
);
