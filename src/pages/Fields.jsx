import crp from '../data/crp.json';

const TYPES = { email: 'email', tel: 'tel', date: 'date', number: 'number', int: 'number', percent: 'number' };

export default function Fields({ fields, values, errors, onChange }) {
  return fields.map((f) => {
    const choices = f.name === 'ds_office' ? crp.dsOffices[values.district] || [] : f.choices;
    function change(e) {
      const next = { ...values, [f.name]: e.target.value };
      if (f.name === 'district') { next.province = crp.districtProvince[e.target.value] || ''; next.ds_office = ''; }
      onChange(next);
    }
    const props = { name: f.name, value: values[f.name] || '', onChange: change };
    return (
      <label key={f.name}>{f.label}{f.required && ' *'}
        {f.kind === 'select' ? <select {...props}><option value="">Choose</option>{choices.map((c) => <option key={c}>{c}</option>)}</select>
          : f.kind === 'textarea' ? <textarea rows="3" {...props} />
            : <input type={TYPES[f.kind] || 'text'} step="any" {...props} />}
        {errors[f.name] && <span className="err">{errors[f.name]}</span>}
      </label>
    );
  });
}
