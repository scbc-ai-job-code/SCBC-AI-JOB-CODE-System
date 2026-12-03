import formFields from '../config/formFields.json';

const NIC_LK_REGEX = /^(?:\d{9}[vVxX]|\d{12})$/;
const PHONE_LK_REGEX = /^07\d{8}$/;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function validateNIC(value) {
  const trimmed = String(value ?? '').trim();
  if (!trimmed) return false;
  return NIC_LK_REGEX.test(trimmed);
}

export function validatePhone(value) {
  const normalized = String(value ?? '').replace(/[\s-]/g, '');
  if (!normalized) return false;
  return PHONE_LK_REGEX.test(normalized);
}

export function validateEmail(value) {
  const trimmed = String(value ?? '').trim();
  if (!trimmed) return false;
  return EMAIL_REGEX.test(trimmed);
}

export function validateRequired(value) {
  if (typeof value === 'boolean') return true;
  if (typeof value === 'number') return !Number.isNaN(value);
  return value !== null && value !== undefined && String(value).trim() !== '';
}

export function getMissingFields(client = {}) {
  const missing = [];

  for (const section of formFields.sections) {
    if (section.conditional) {
      const condVal = client[section.conditional.field];
      if (!section.conditional.equals.includes(condVal)) {
        continue;
      }
    }

    if (section.array) {
      const items = Array.isArray(client.expenses) ? client.expenses : [];
      if (items.length === 0) {
        missing.push('Expenses (at least one item)');
        continue;
      }
      items.forEach((item, idx) => {
        section.fields.forEach((field) => {
          if (field.type === 'auto' || !field.required) return;
          if (!validateRequired(item?.[field.id])) {
            missing.push(`${field.label} (Expense #${idx + 1})`);
          }
        });
      });
      continue;
    }

    for (const field of section.fields) {
      if (field.type === 'auto' || !field.required) continue;
      if (!validateRequired(client[field.id])) {
        missing.push(field.label);
      }
    }
  }

  return missing;
}
