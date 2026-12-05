// One labelled Bootstrap 5 form control with validation feedback (same markup as the CRP forms).
export default function Field({ label, value, onChange, error, type = 'text', options = [], required, placeholder, disabled, help, rows = 3, id, col = 'col-md-6' }) {
  const cls = `form-control${error ? ' is-invalid' : ''}`;
  const fieldId = id || `f_${label.replace(/\W+/g, '_')}_${Math.abs(String(placeholder || '').length)}`;
  let control;
  if (type === 'textarea') control = <textarea id={fieldId} className={cls} rows={rows} value={value ?? ''} onChange={(e) => onChange(e.target.value)} disabled={disabled} placeholder={placeholder} />;
  else if (type === 'select') {
    control = (
      <select id={fieldId} className={`form-select${error ? ' is-invalid' : ''}`} value={value ?? ''} onChange={(e) => onChange(e.target.value)} disabled={disabled}>
        {placeholder && <option value="">{placeholder}</option>}
        {options.map((o) => {
          const val = typeof o === 'object' && o !== null ? o.value : o;
          const text = typeof o === 'object' && o !== null ? o.label : o;
          return <option key={val} value={val}>{text}</option>;
        })}
      </select>
    );
  } else if (type === 'checkbox') {
    return (
      <div className={col}>
        <div className="form-check">
          <input id={fieldId} type="checkbox" className={`form-check-input${error ? ' is-invalid' : ''}`} checked={!!value} onChange={(e) => onChange(e.target.checked)} disabled={disabled} />
          <label htmlFor={fieldId} className="form-check-label">{label}{required && <span className="text-danger"> *</span>}</label>
          {error && <div className="invalid-feedback d-block">{error}</div>}
        </div>
      </div>
    );
  } else control = <input id={fieldId} type={type} className={cls} value={value ?? ''} onChange={(e) => onChange(e.target.value)} disabled={disabled} placeholder={placeholder} {...(type === 'number' ? { min: 0, step: '0.01' } : {})} />;
  return (
    <div className={col}>
      <label htmlFor={fieldId} className="form-label">{label}{required && <span className="text-danger"> *</span>}</label>
      {control}
      {help && !error && <div className="form-text">{help}</div>}
      {error && <div className="invalid-feedback">{error}</div>}
    </div>
  );
}
