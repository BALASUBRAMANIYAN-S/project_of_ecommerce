import { Link, NavLink, Outlet } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { BrandName } from '../../components/Layout';

const LINKS = [
  { to: '/admin', label: 'Dashboard', end: true },
  { to: '/admin/orders', label: 'Orders' },
  { to: '/admin/products', label: 'Products' },
  { to: '/admin/customers', label: 'Customers' },
  { to: '/admin/categories', label: 'Categories' },
  { to: '/admin/banners', label: 'Home banners' },
  { to: '/admin/settings', label: 'Store settings' },
];

const AdminLayout = () => {
  const { user } = useAuth();
  return (
    <div className="min-h-screen bg-[#f5f6f4] lg:grid lg:grid-cols-[220px_1fr]">
      <aside className="bg-ink text-gray-300 lg:min-h-screen">
        <div className="flex items-center justify-between gap-3 px-5 py-4 lg:block">
          <Link to="/admin" className="text-lg font-bold text-white">
            <BrandName /> <span className="text-sm font-normal text-gray-400">Admin</span>
          </Link>
          <Link to="/" className="text-sm text-gray-400 hover:text-white lg:mt-1 lg:block">
            ← View store
          </Link>
        </div>
        <nav className="flex gap-1 overflow-x-auto px-3 pb-3 lg:flex-col lg:pb-0" aria-label="Admin">
          {LINKS.map((l) => (
            <NavLink
              key={l.to}
              to={l.to}
              end={l.end}
              className={({ isActive }) =>
                `whitespace-nowrap rounded-md px-3 py-2 text-sm font-medium ${isActive ? 'bg-white/10 text-white' : 'hover:bg-white/5 hover:text-white'}`
              }
            >
              {l.label}
            </NavLink>
          ))}
        </nav>
        <p className="hidden px-5 py-6 text-xs text-gray-500 lg:block">Signed in as {user.email}</p>
      </aside>
      <main className="min-w-0 p-4 sm:p-6">
        <Outlet />
      </main>
    </div>
  );
};

export default AdminLayout;
