import { useState } from 'react';
import { Link } from 'react-router-dom';
import useAsync from '../hooks/useAsync';
import { api } from '../services/api';
import { Empty, ErrorNote, Loading, PageHeader, StatusBadge } from '../components/ui';
import { MONTHS, fmtDate, prevMonthYM } from '../utils/format';

export default function PendingFilings() {
  const [p, setP] = useState(prevMonthYM());
  const { data, loading, error } = useAsync(() => api('periodPending', p), [p.year, p.month]);
  const y = new Date().getFullYear();
  return (
    <div className="page">
      <PageHeader title="Pending filings" sub={`Registered customers whose period ending in ${MONTHS[p.month - 1]} ${p.year} is not yet completed`}>
        <select className="form-select form-select-sm" value={p.month} onChange={(e) => setP({ ...p, month: +e.target.value })}>{MONTHS.map((m, i) => <option key={m} value={i + 1}>{m}</option>)}</select>
        <select className="form-select form-select-sm" value={p.year} onChange={(e) => setP({ ...p, year: +e.target.value })}>{[y - 2, y - 1, y, y + 1].map((v) => <option key={v}>{v}</option>)}</select>
      </PageHeader>
      <ErrorNote error={error} />
      <div className="panel">{loading && !data ? <Loading /> : !data?.items.length ? <Empty>Nothing pending for this period.</Empty> : (
        <div className="tscroll"><table className="dt"><thead><tr><th>Customer</th><th>TIN</th><th>Period</th><th>Due</th><th>Days</th><th>Status</th><th>Staff</th><th></th></tr></thead><tbody>
          {data.items.map((i) => (<tr key={i.customerId + i.periodKey}><td><Link to={`/customers/${i.customerId}`}>{i.name}</Link></td><td className="num">{i.tin}</td><td>{i.periodLabel}</td><td>{fmtDate(i.dueDate)}</td>
            <td className="num" style={{ color: i.daysRemaining < 0 ? 'var(--red)' : i.daysRemaining <= 7 ? 'var(--gold)' : undefined }}>{i.daysRemaining < 0 ? `${-i.daysRemaining} late` : `${i.daysRemaining} left`}</td><td><StatusBadge status={i.status} /></td><td>{i.staff || '—'}</td>
            <td className="r">{i.filingId ? <Link className="btn btn-ghost btn-sm" to={`/filings/${i.filingId}`}>Open</Link> : <Link className="btn btn-teal btn-sm" to={`/filings/new?customerId=${i.customerId}&periodType=${i.periodType}&year=${i.year}&period=${i.period}`}>Start filing</Link>}</td></tr>))}
        </tbody></table></div>)}</div>
    </div>
  );
}
