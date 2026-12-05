// Add / remove repeating rows (members, directors, beneficial owners). `children(item, index, setField)` renders one row.
export default function DynamicList({ title, items, onChange, createItem, min = 1, error, disabled, addLabel = 'Add another', children }) {
  const setField = (index) => (name, value) => onChange(items.map((it, i) => (i === index ? { ...it, [name]: value } : it)));
  return (
    <div>
      {error && <div className="alert alert-danger py-2">{error}</div>}
      {items.map((item, i) => (
        // eslint-disable-next-line react/no-array-index-key
        <div className="card mb-3" key={i}>
          <div className="card-header d-flex justify-content-between align-items-center">
            <strong>{title} {i + 1}</strong>
            <button type="button" className="btn btn-sm btn-outline-danger" disabled={disabled || items.length <= min} onClick={() => onChange(items.filter((_, idx) => idx !== i))}>Remove</button>
          </div>
          <div className="card-body"><div className="row g-3">{children(item, i, setField(i))}</div></div>
        </div>
      ))}
      <button type="button" className="btn btn-outline-primary" disabled={disabled} onClick={() => onChange([...items, createItem()])}>+ {addLabel}</button>
    </div>
  );
}
