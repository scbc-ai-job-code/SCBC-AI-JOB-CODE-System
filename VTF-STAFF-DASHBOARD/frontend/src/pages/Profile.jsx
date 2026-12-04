import { Link } from 'react-router-dom';
import useAsync from '../hooks/useAsync';
import { api } from '../services/api';
import { useApp } from '../context/AppContext';
import { Empty, Loading, PageHeader, StatusBadge } from '../components/ui';
import { fmtDate } from '../utils/format';

export default function Profile() {
  const { actor } = useApp();
  const { data, loading } = useAsync(() => (actor ? api('staffActivity', { id: actor.id }) : Promise.resolve(null)), [actor?.id]);
  if (!actor) return <div className="page"><PageHeader title="My profile" /><Empty>No staff member selected. <Link to="/staff">Add staff</Link>.</Empty></div>;
  return (
    <div className="page">
      <PageHeader title={actor.name} sub="Current working identity (used to stamp edits and audit logs)" />
      <div className="dgrid2"><div className="panel"><div className="ph">Details</div><div className="pb"><dl className="kv m-0"><dt>Email</dt><dd>{actor.email || '—'}</dd><dt>Phone</dt><dd>{actor.phone || '—'}</dd><dt>Joined</dt><dd>{fmtDate(actor.dateJoined)}</dd></dl></div></div>
        <div className="panel"><div className="ph">My filings {data && <span>{data.completed} completed · {data.pending} pending</span>}</div>
          {loading ? <Loading /> : !data?.filings.length ? <Empty>No filings assigned.</Empty> : <table className="dt"><tbody>{data.filings.slice(0, 12).map((f) => (<tr key={f.id}><td><Link to={`/filings/${f.id}`}>{f.customerName}</Link><div className="text-secondary" style={{ fontSize: 11 }}>{f.periodLabel}</div></td><td><StatusBadge status={f.status} /></td></tr>))}</tbody></table>}</div></div>
    </div>
  );
}
