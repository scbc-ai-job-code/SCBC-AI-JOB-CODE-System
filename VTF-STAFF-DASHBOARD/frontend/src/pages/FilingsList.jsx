import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import useAsync from '../hooks/useAsync';
import { api } from '../services/api';
import { useApp } from '../context/AppContext';
import { Empty, ErrorNote, Loading, PageHeader, Pagination, StatusBadge } from '../components/ui';
import { BUSINESS_TYPES, MONTHS, STATUS, fmtDate, money } from '../utils/format';

const TITLES = { all: 'All VAT filings', completed: 'Completed filings', history: 'Filing history' };
const REVIEW = ['ready_for_review', 'under_review', 'correction_required', 'resubmitted'];

export default function FilingsList({ mode }) {
  const [sp] = useSearchParams();
  const { staff } = useApp();
  const [f, setF] = useState({ search: '', year: '', month: '', status: sp.get('status') || '', staffId: '', businessType: '', periodType: '' });
  const [q, setQ] = useState('');
  const [page, setPage] = useState(1);
  const group = sp.get('group');
  useEffect(() => { const t = setTimeout(() => { setQ(f.search); setPage(1); }, 350); return () => clearTimeout(t); }, [f.search]);
  const { data, loading, error } = useAsync(() => api('listFilings', {
    ...f, search: q, group: mode === 'completed' ? 'completed' : undefined, from: mode === 'history' ? '2000-01-01' : undefined,
    status: f.status === 'draft_any' ? '' : f.status,
  }), [q, f.year, f.month, f.status, f.staffId, f.businessType, f.periodType, mode]);
  let list = data?.filings || [];
  if (group === 'review') list = list.filter((x) => REVIEW.includes(x.status));
  const size = 20, slice = list.slice((page - 1) * size, page * size);
  const set = (k) => (e) => { setF({ ...f, [k]: e.target.value }); setPage(1); };
  const year = new Date().getFullYear();
  return (
    <div className="page">
      <PageHeader title={TITLES[mode]} sub={mode === 'history' ? 'Every filing ever prepared, newest period first' : 'Search by customer, TIN, VAT no., phone or filing reference'}>
        <Link to="/filings/new" className="btn btn-accent btn-sm">New VAT filing</Link></PageHeader>
      <div className="panel mb-3"><div className="pb row g-2">
        <div className="col-md-3"><input className="form-control" placeholder="Search…" value={f.search} onChange={set('search')} /></div>
        <div className="col-md-1"><select className="form-select" value={f.year} onChange={set('year')}><option value="">Year</option>{[year + 1, year, year - 1, year - 2, year - 3].map((y) => <option key={y}>{y}</option>)}</select></div>
        <div className="col-md-2"><select className="form-select" value={f.month} onChange={set('month')}><option value="">Period ends in…</option>{MONTHS.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}</select></div>
        <div className="col-md-2"><select className="form-select" value={f.status} onChange={set('status')}><option value="">All statuses</option>{Object.entries(STATUS).filter(([k]) => k !== 'not_started').map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}</select></div>
        <div className="col-md-2"><select className="form-select" value={f.staffId} onChange={set('staffId')}><option value="">All staff</option>{staff.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select></div>
        <div className="col-md-2"><select className="form-select" value={f.periodType} onChange={set('periodType')}><option value="">Monthly + quarterly</option><option value="monthly">Monthly</option><option value="quarterly">Quarterly</option></select></div>
        <div className="col-md-3"><select className="form-select" value={f.businessType} onChange={set('businessType')}><option value="">All business types</option>{BUSINESS_TYPES.map((b) => <option key={b}>{b}</option>)}</select></div>
      </div></div>
      <ErrorNote error={error} />
      <div className="panel">
        {loading && !data ? <Loading /> : !list.length ? <Empty>No filings match.</Empty> : (
          <><div className="tscroll"><table className="dt"><thead><tr><th>Reference</th><th>Customer</th><th>Period</th><th>Due</th><th className="r">Net VAT</th><th>Status</th><th>Staff</th><th>Updated</th><th></th></tr></thead><tbody>
            {slice.map((x) => (<tr key={x.id}><td className="num">{x.reference}</td><td><Link to={`/customers/${x.customerId}`}>{x.customerName}</Link><div className="text-secondary" style={{ fontSize: 11 }}>{x.tin}</div></td>
              <td>{x.periodLabel}{x.isAmendment && <span className="sbadge s-muted ms-1">Rev {x.revision}</span>}</td><td>{fmtDate(x.dueDate)}</td><td className="r num">{money(x.totals?.netVat)}</td><td><StatusBadge status={x.status} /></td><td>{x.assignedStaffName}</td><td>{fmtDate(x.updatedAt)}</td>
              <td className="r"><Link className="btn btn-ghost btn-sm" to={`/filings/${x.id}`}>Open</Link></td></tr>))}
          </tbody></table></div><Pagination page={page} total={list.length} size={size} onPage={setPage} /></>)}
      </div>
    </div>
  );
}
