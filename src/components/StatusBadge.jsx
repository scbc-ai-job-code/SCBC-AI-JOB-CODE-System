export default function StatusBadge({ status = 'draft' }) {
  const normalized = String(status || 'draft').toLowerCase();

  if (normalized === 'pending') {
    return <span className="badge warn">🟡 Pending</span>;
  }

  if (normalized === 'complete') {
    return <span className="badge ok">🟢 Complete</span>;
  }

  return (
    <span
      className="badge"
      style={{
        color: 'var(--muted)',
        borderColor: 'var(--line)',
        background: 'rgba(148, 163, 184, 0.08)',
      }}
    >
      Draft
    </span>
  );
}
