import crp from './data/crp.json';

const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
const PHONE = /^\+?[0-9 ()-]{7,20}$/;
const IDNO = /^[A-Za-z0-9/-]{5,20}$/;

export function age(dob, today = new Date()) {
  const d = new Date(dob + 'T00:00:00');
  let a = today.getFullYear() - d.getFullYear();
  if (today.getMonth() < d.getMonth() || (today.getMonth() === d.getMonth() && today.getDate() < d.getDate())) a -= 1;
  return a;
}

export function validate(fields, values) {
  const errors = {};
  for (const f of fields) {
    const v = String(values[f.name] ?? '').trim();
    if (!v) { if (f.required) errors[f.name] = `${f.label} is required.`; continue; }
    if (v.length > (f.kind === 'textarea' ? 2000 : 255)) errors[f.name] = `${f.label} is too long.`;
    else if (f.kind === 'email' && !EMAIL.test(v)) errors[f.name] = 'Enter a valid email address.';
    else if (f.kind === 'tel' && !PHONE.test(v)) errors[f.name] = 'Enter a valid phone number.';
    else if (f.kind === 'idno' && !IDNO.test(v)) errors[f.name] = 'Enter a valid NIC / passport number.';
    else if (f.kind === 'number' && !(Number(v) >= 0 && Number(v) < 1e12)) errors[f.name] = 'Enter a valid positive number.';
    else if (f.kind === 'percent' && !(Number(v) > 0 && Number(v) <= 100)) errors[f.name] = 'Enter a percentage above 0, up to 100.';
    else if (f.kind === 'int' && !(Number.isInteger(Number(v)) && Number(v) > 0 && Number(v) < 1e10)) errors[f.name] = 'Enter a whole number above 0.';
  }
  const district = values.district;
  if (district && fields.some((f) => f.name === 'district')) {
    const province = crp.districtProvince[district];
    if (values.province !== province) errors.province = `${district} belongs to ${province} Province.`;
    if (!(crp.dsOffices[district] || []).includes(values.ds_office)) errors.ds_office = 'Choose a DS Office in this district.';
  }
  if (values.date_of_birth && fields.some((f) => f.name === 'date_of_birth') && !(age(values.date_of_birth) >= 18)) {
    errors.date_of_birth = 'A director must be at least 18 years old.';
  }
  return errors;
}

// Everything that blocks submission, same rules as the old Python system.
export function problemsFor(app) {
  const out = [];
  for (const f of crp.companyFields) if (f.required && !app.company?.[f.name]) out.push(`${f.label} is missing.`);
  for (const p of crp.people) if (!app[p.key]?.length) out.push(`At least one ${p.label.toLowerCase()} is required.`);
  const total = (app.beneficial_owners || []).reduce((s, o) => s + Number(o.ownership_percent || 0), 0);
  if (total > 100.0001) out.push('Beneficial ownership adds up to more than 100%.');
  for (const t of crp.requiredDocuments) if (!(app.documents || []).some((d) => d.type === t)) out.push(`Missing document: ${t}.`);
  return out;
}
