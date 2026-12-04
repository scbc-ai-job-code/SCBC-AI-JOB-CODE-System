import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Eye, Pencil, History } from 'lucide-react';
import useAsync from '../hooks/useAsync';
import { api } from '../services/api';
import { Empty, ErrorNote, Loading, PageHeader, Pagination, StatusBadge } from '../components/ui';
import { BUSINESS_TYPES, VAT_STATUSES } from '../utils/format';

export default function Customers() {
  const [sp] = useSearchParams();
  const [search, setSearch] = useState(sp.get('search') || '');
  const [q, setQ] = useState(search);
  const [businessType, setBT] = useState('');
  const [vatStatus, setVS] = useState(sp.get('vatStatus') || '');
  const [sort, setSort] = useState('name');
  const [page, setPage] = useState(1);
  useEffect(() => { const t = setTimeout(() => { setQ(search); setPage(1); }, 350); return () => clearTimeout(t); }, [search]);
  useEffect(() => { setSearch(sp.get('search') || ''); }, [sp]);
  const { data, loading, error } = useAsync(() => api('listCustomers', { search: q, businessType, vatStatus, sort, page, pageSize: 15 }), [q, businessType, vatStatus, sort, page]);
  return (
    <div className="page">
      <PageHeader title="Customers" sub="Search by name, TIN, VAT number or phone"><Link to="/customers/new" className="btn btn-accent btn-sm">Register customer</Link></PageHeader>
      <div className="panel mb-3"><div className="pb row g-2">
        <div className="col-md-4"><input className="form-control" placeholder="Search name / TIN / VAT no / phone" value={search} onChange={(e) => setSearch(e.target.value)} /></div>
        <div className="col-md-3"><select className="form-select" value={businessType} onChange={(e) => { setBT(e.target.value); setPage(1); }}><option value="">All business types</option>{BUSINESS_TYPES.map((b) => <option key={b}>{b}</option>)}</select></div>
        <div className="col-md-3"><select className="form-select" value={vatStatus} onChange={(e) => { setVS(e.target.value); setPage(1); }}><option value="">All VAT statuses</option>{Object.entries(VAT_STATUSES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></div>
        <div className="col-md-2"><select className="form-select" value={sort} onChange={(e) => setSort(e.target.value)}><option value="name">Name A–Z</option><option value="name_desc">Name Z–A</option></select></div>
      </div></div>
      <ErrorNote error={error} />
      <div className="panel">
        {loading && !data ? <Loading /> : !data?.customers.length ? <Empty>No customers found.</Empty> : (
          <><div className="tscroll"><table className="dt"><thead><tr><th>Customer</th><th>TIN</th><th>VAT no.</th><th>Phone</th><th>Business type</th><th>Current status</th><th>Last period</th><th className="r">Actions</th></tr></thead><tbody>
            {data.customers.map((c) => (<tr key={c.id}><td><Link to={`/customers/${c.id}`}>{c.name}</Link></td><td className="num">{c.tin}</td><td className="num">{c.vatNumber || '—'}</td><td>{c.phone || '—'}</td><td>{c.businessType}</td>
              <td><StatusBadge status={c.lastStatus} /></td><td>{c.lastPeriod || '—'}</td>
              <td className="r text-nowrap"><Link className="btn btn-ghost btn-sm me-1" title="Profile" to={`/customers/${c.id}`}><Eye size={14} /></Link><Link className="btn btn-ghost btn-sm me-1" title="Edit" to={`/customers/${c.id}/edit`}><Pencil size={14} /></Link><Link className="btn btn-ghost btn-sm" title="Filing history" to={`/customers/${c.id}#history`}><History size={14} /></Link></td></tr>))}
          </tbody></table></div><Pagination page={data.page} total={data.total} size={data.pageSize} onPage={setPage} /></>)}
      </div>
    </div>
  );
}
