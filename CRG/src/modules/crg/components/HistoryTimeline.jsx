import { formatDateTime } from '../utils/format.js';
import { StatusBadge } from './StatusBadge.jsx';

export default function HistoryTimeline({ history }) {
  if (!history.length) return <p className="text-muted mb-0">No history yet.</p>;
  return (
    <ul className="list-group list-group-flush">
      {[...history].reverse().map((h) => (
        <li className="list-group-item px-0" key={h.id}>
          <div className="d-flex justify-content-between flex-wrap">
            <span><StatusBadge status={h.to} /> <small className="text-muted ms-2">{h.byName || h.by} ({h.byRole})</small></span>
            <small className="text-muted">{formatDateTime(h.at)}</small>
          </div>
          {h.note && <div className="mt-1">{h.note}</div>}
        </li>
      ))}
    </ul>
  );
}
