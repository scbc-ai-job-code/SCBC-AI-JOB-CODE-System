import { useEffect, useMemo, useRef, useState } from 'react';

const MAX_RESULTS = 50;

export default function SearchableDropdown({
  label,
  value = '',
  onChange,
  options = [],
  placeholder = 'Type to search or enter manually...',
  required = false,
  disabled = false,
}) {
  const [open, setOpen] = useState(false);
  const containerRef = useRef(null);

  useEffect(() => {
    const handleOutsideClick = (event) => {
      if (containerRef.current && !containerRef.current.contains(event.target)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, []);

  const filteredOptions = useMemo(() => {
    const list = Array.isArray(options) ? options : [];
    const query = String(value || '').trim().toLowerCase();
    const matches = query
      ? list.filter((opt) => String(opt).toLowerCase().includes(query))
      : list;
    return matches.slice(0, MAX_RESULTS);
  }, [options, value]);

  const handleSelect = (option) => {
    onChange?.(option);
    setOpen(false);
  };

  return (
    <div className="field relative" ref={containerRef}>
      {label && (
        <label>
          {label}
          {required ? ' *' : ''}
        </label>
      )}
      <input
        type="text"
        value={value}
        placeholder={placeholder}
        required={required}
        disabled={disabled}
        autoComplete="off"
        onFocus={() => setOpen(true)}
        onChange={(e) => {
          onChange?.(e.target.value);
          setOpen(true);
        }}
        style={disabled ? { opacity: 0.55, cursor: 'not-allowed' } : undefined}
      />

      {open && !disabled && filteredOptions.length > 0 && (
        <ul
          className="absolute left-0 right-0 z-30 mt-1 max-h-60 overflow-y-auto list-none p-1.5 m-0"
          style={{
            top: '100%',
            background: 'var(--panel2)',
            border: '1px solid var(--line)',
            borderRadius: '12px',
            boxShadow: '0 14px 32px rgba(0, 0, 0, 0.55)',
          }}
        >
          {filteredOptions.map((option) => {
            const isSelected = option === value;
            return (
              <li
                key={option}
                onMouseDown={(e) => {
                  e.preventDefault();
                  handleSelect(option);
                }}
                className="px-3 py-2 rounded-lg text-sm cursor-pointer transition-colors"
                style={{
                  color: isSelected ? 'var(--gold)' : 'var(--text)',
                  background: isSelected ? 'rgba(234, 179, 8, 0.12)' : 'transparent',
                }}
              >
                {option}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
