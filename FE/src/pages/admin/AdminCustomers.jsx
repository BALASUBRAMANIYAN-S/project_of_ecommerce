import { useCallback, useEffect, useMemo, useState } from 'react';
import api, { errorMessage } from '../../lib/api';
import { Badge, ErrorBox, PageLoader, usePageTitle } from '../../components/ui';
import { formatDate, formatINR } from '../../lib/format';

const AdminCustomers = () => {
  usePageTitle('Customers · Admin');
  const [state, setState] = useState({ loading: true, users: [], error: null });
  const [search, setSearch] = useState('');

  const load = useCallback(() => {
    api
      .get('/admin/users')
      .then(({ data }) => setState({ loading: false, users: data, error: null }))
      .catch((err) => setState({ loading: false, users: [], error: errorMessage(err) }));
  }, []);

  useEffect(load, [load]);

  const shown = useMemo(() => {
    const q = search.trim().toLowerCase();
    return q ? state.users.filter((u) => u.name.toLowerCase().includes(q) || u.email.includes(q) || (u.phone || '').includes(q)) : state.users;
  }, [state.users, search]);

  if (state.loading) return <PageLoader />;
  if (state.error) return <ErrorBox message={state.error} onRetry={load} />;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-xl font-semibold">Customers</h1>
        <input type="search" className="input max-w-xs" placeholder="Search name, email, phone" value={search} onChange={(e) => setSearch(e.target.value)} aria-label="Search customers" />
      </div>
      <div className="card overflow-x-auto">
        <table className="w-full min-w-[640px] text-left text-sm">
          <thead className="border-b border-gray-200 bg-gray-50 text-xs uppercase tracking-wide text-gray-500">
            <tr>
              <th className="px-4 py-3">Name</th>
              <th className="px-4 py-3">Contact</th>
              <th className="px-4 py-3">Joined</th>
              <th className="px-4 py-3 text-right">Orders</th>
              <th className="px-4 py-3 text-right">Spent</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {shown.length === 0 && <tr><td colSpan={5} className="px-4 py-8 text-center text-gray-500">No customers found.</td></tr>}
            {shown.map((u) => (
              <tr key={u._id} className="hover:bg-gray-50">
                <td className="px-4 py-3 font-medium">
                  {u.name} {u.role === 'admin' && <Badge tone="indigo">Admin</Badge>}
                </td>
                <td className="px-4 py-3">
                  <p>{u.email}</p>
                  {u.phone && <p className="text-xs text-gray-500">{u.phone}</p>}
                </td>
                <td className="px-4 py-3">{formatDate(u.createdAt)}</td>
                <td className="px-4 py-3 text-right">{u.orders}</td>
                <td className="px-4 py-3 text-right font-semibold">{formatINR(u.spent)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="text-sm text-gray-500">{shown.length} of {state.users.length} accounts</p>
    </div>
  );
};

export default AdminCustomers;
