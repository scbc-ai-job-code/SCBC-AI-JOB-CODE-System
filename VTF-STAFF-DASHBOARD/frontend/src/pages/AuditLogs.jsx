import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import useAsync from '../hooks/useAsync';
import { api } from '../services/api';
import { Empty, ErrorNote, Loading, PageHeader } from '../components/ui';
import { fmtDateTime } from '../utils/format';

export default function AuditLogs() {
  const [s, setS] = useState(''); const [q, setQ] = useState('');
  useEffect(() => { const t = setTimeout(() => setQ(s), 350); return () => clearTimeout(t); }, [s]);
  const { data, loading, error } = useAsync(() => api('listAudit', { search: q }), [q]);
  return (
    <div className="page">
      <PageHeader title="Audit logs" sub="Latest 500 recorded actions" />
      <div className="panel mb-3"><div className="pb"><input className="form-control" style={{ maxWidth: 360 }} placeholder="Filter by action, staff, text…" value={s} onChange={(e) => setS(e.target.value)} /></div></div>
      <ErrorNote error={error} />
      <div className="panel">{loading && !data ? <Loading /> : !data?.logs.length ? <Empty>No log entries.</Empty> : (
        <div className="tscroll"><table className="dt"><thead><tr><th>When</th><th>Staff</th><th>Action</th><th>Customer / filing</th><th>Details</th></tr></thead><tbody>
          {data.logs.map((l) => (<tr key={l.id}><td className="text-nowrap">{fmtDateTime(l.createdAt)}</td><td>{l.staffName}</td><td>{l.action}</td>
            <td>{l.customerId && <Link className="me-2" to={`/customers/${l.customerId}`}>customer</Link>}{l.filingId && <Link to={`/filings/${l.filingId}`}>filing</Link>}</td><td style={{ fontSize: 11.5 }} className="text-secondary">{l.details ? JSON.stringify(l.details) : ''}</td></tr>))}
        </tbody></table></div>)}</div>
    </div>
  );
}
