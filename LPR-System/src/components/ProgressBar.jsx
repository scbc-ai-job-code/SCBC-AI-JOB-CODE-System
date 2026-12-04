export default function ProgressBar({ current = 1, total = 1 }) {
  const safeTotal = Math.max(1, Number(total) || 1);
  const safeCurrent = Math.min(safeTotal, Math.max(1, Number(current) || 1));
  const percent = Math.round((safeCurrent / safeTotal) * 100);

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between text-xs">
        <span className="font-semibold" style={{ color: 'var(--text)' }}>
          Step {safeCurrent} of {safeTotal}
        </span>
        <span style={{ color: 'var(--muted)' }}>{percent}%</span>
      </div>
      <div
        className="w-full h-2.5 rounded-full overflow-hidden"
        style={{
          background: 'rgba(148, 163, 184, 0.16)',
          border: '1px solid var(--line)',
        }}
      >
        <div
          className="h-full rounded-full transition-all duration-300"
          style={{
            width: `${percent}%`,
            background: 'linear-gradient(90deg, var(--gold), var(--emerald))',
          }}
        />
      </div>
    </div>
  );
}
