export default function CascadingDropdown({
  label,
  value = '',
  onChange,
  options = [],
  disabled = false,
  required = false,
}) {
  const hasOptions = Array.isArray(options) && options.length > 0;
  const isDisabled = Boolean(disabled) || !hasOptions;

  return (
    <div className="field">
      {label && (
        <label>
          {label}
          {required ? ' *' : ''}
        </label>
      )}
      <select
        value={value}
        onChange={(e) => onChange?.(e.target.value)}
        disabled={isDisabled}
        required={required}
        style={isDisabled ? { opacity: 0.55, cursor: 'not-allowed' } : undefined}
      >
        <option value="">Select...</option>
        {hasOptions &&
          options.map((opt) => (
            <option key={opt} value={opt}>
              {opt}
            </option>
          ))}
      </select>
    </div>
  );
}
