export function DetailSection({ title, children, right }) {
  return (
    <div className="card mb-3">
      <div className="card-header d-flex justify-content-between align-items-center"><strong>{title}</strong>{right}</div>
      <div className="card-body">{children}</div>
    </div>
  );
}

export function DetailRow({ label, value }) {
  return (
    <div className="row mb-2">
      <div className="col-sm-4 text-muted">{label}</div>
      <div className="col-sm-8">{value === undefined || value === null || value === '' ? '-' : value}</div>
    </div>
  );
}
