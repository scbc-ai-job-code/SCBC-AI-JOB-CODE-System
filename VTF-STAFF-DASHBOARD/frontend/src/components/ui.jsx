import { STATUS } from '../utils/format';

export const StatusBadge = ({ status }) => { const s = STATUS[status] || STATUS.not_started; return <span className={`sbadge s-${s.tone}`}>{s.label}</span>; };
export const PageHeader = ({ title, sub, children }) => (
  <div className="phead"><div><h1>{title}</h1>{sub && <p>{sub}</p>}</div><div className="d-flex gap-2 flex-wrap noprint">{children}</div></div>
);
export const Loading = () => <div className="p-4 text-center text-secondary">Loading…</div>;
export const ErrorNote = ({ error }) => (error ? <div className="alert alert-danger py-2 my-2" style={{ whiteSpace: 'pre-wrap' }}>{error}</div> : null);
export const Empty = ({ children }) => <div className="p-4 text-center text-secondary">{children}</div>;
export const Field = ({ label, children, col = 'col-md-4', hint }) => (
  <div className={col}><label className="form-label">{label}</label>{children}{hint && <div className="form-text text-secondary" style={{ fontSize: 11 }}>{hint}</div>}</div>
);
export function Pagination({ page, total, size, onPage }) {
  const pages = Math.max(1, Math.ceil(total / size));
  return (
    <div className="d-flex justify-content-between align-items-center p-2 px-3 noprint" style={{ borderTop: '1px solid var(--line)' }}>
      <small className="text-secondary">{total} record{total === 1 ? '' : 's'} · page {page} of {pages}</small>
      <div className="btn-group btn-group-sm">
        <button className="btn btn-ghost" disabled={page <= 1} onClick={() => onPage(page - 1)}>Prev</button>
        <button className="btn btn-ghost" disabled={page >= pages} onClick={() => onPage(page + 1)}>Next</button>
      </div>
    </div>
  );
}
