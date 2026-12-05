import { DOC_TYPES, LIMITS, PAYMENT_STATUS } from '../constants.js';
import { isMoney, toNumber } from './fees.js';

const NIC_RE = /^(\d{9}[VvXx]|\d{12})$/;      // old (9 digits + V/X) or new (12 digits) Sri Lankan NIC
const PASSPORT_RE = /^[A-Za-z0-9]{6,12}$/;
const PHONE_RE = /^\+?[0-9][0-9 ()-]{6,17}$/;
const EMAIL_RE = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;

const s = (v) => String(v ?? '').trim();
// Digits followed by V/X look like an NIC attempt, so they must be a valid NIC (catches typos like 8 digits + V).
export const isValidId = (v) => (/^\d+[VvXx]$/.test(s(v)) ? NIC_RE.test(s(v)) : NIC_RE.test(s(v)) || PASSPORT_RE.test(s(v)));
export const isValidPhone = (v) => PHONE_RE.test(s(v));
export const isValidEmail = (v) => EMAIL_RE.test(s(v));

const req = (errors, path, value, label) => { if (!s(value)) errors[path] = `${label} is required.`; };
const id = (errors, path, value) => { if (!s(value)) errors[path] = 'NIC / Passport is required.'; else if (!isValidId(value)) errors[path] = 'Enter a valid NIC (123456789V / 12 digits) or passport number.'; };
const phone = (errors, path, value) => { if (!s(value)) errors[path] = 'Phone is required.'; else if (!isValidPhone(value)) errors[path] = 'Enter a valid phone number.'; };
const email = (errors, path, value) => { if (!s(value)) errors[path] = 'Email is required.'; else if (!isValidEmail(value)) errors[path] = 'Enter a valid email address.'; };

const STEP_VALIDATORS = {
  1: (f, e) => {
    req(e, 'client.name', f.client.name, 'Client name'); id(e, 'client.idNo', f.client.idNo);
    phone(e, 'client.phone', f.client.phone); email(e, 'client.email', f.client.email);
    if (s(f.company.names.primary).length < 3) e['company.names.primary'] = 'Primary company name is required (min 3 characters).';
    if (s(f.company.objectives).length < 10) e['company.objectives'] = 'Describe the guarantee objectives (min 10 characters).';
    req(e, 'company.registeredAddress', f.company.registeredAddress, 'Registered address');
    req(e, 'company.province', f.company.province, 'Province');
    req(e, 'company.district', f.company.district, 'District');
  },
  2: (f, e) => {
    if (f.members.length < LIMITS.MIN_MEMBERS) e.members = `Add at least ${LIMITS.MIN_MEMBERS} member.`;
    f.members.forEach((m, i) => {
      req(e, `members.${i}.name`, m.name, 'Member name'); id(e, `members.${i}.idNo`, m.idNo);
      req(e, `members.${i}.address`, m.address, 'Address'); phone(e, `members.${i}.phone`, m.phone);
      if (!(toNumber(m.guaranteeAmount) > 0) || !isMoney(m.guaranteeAmount)) e[`members.${i}.guaranteeAmount`] = 'Guarantee amount must be more than 0.';
    });
  },
  3: (f, e) => {
    if (f.directors.length < LIMITS.MIN_DIRECTORS) e.directors = `Add at least ${LIMITS.MIN_DIRECTORS} director.`;
    f.directors.forEach((d, i) => {
      req(e, `directors.${i}.name`, d.name, 'Director name'); id(e, `directors.${i}.idNo`, d.idNo);
      req(e, `directors.${i}.address`, d.address, 'Address'); email(e, `directors.${i}.email`, d.email); phone(e, `directors.${i}.phone`, d.phone);
      if (d.consent !== true) e[`directors.${i}.consent`] = 'Director consent is required.';
    });
    req(e, 'secretary.name', f.secretary.name, 'Secretary name'); req(e, 'secretary.regNo', f.secretary.regNo, 'Secretary registration no. / NIC');
    req(e, 'secretary.address', f.secretary.address, 'Secretary address'); phone(e, 'secretary.contact', f.secretary.contact);
  },
  4: (f, e) => {
    if (f.beneficialOwners.length < LIMITS.MIN_BO) e.beneficialOwners = `Add at least ${LIMITS.MIN_BO} beneficial owner.`;
    f.beneficialOwners.forEach((b, i) => {
      req(e, `beneficialOwners.${i}.name`, b.name, 'BO name'); id(e, `beneficialOwners.${i}.idNo`, b.idNo);
      req(e, `beneficialOwners.${i}.nationality`, b.nationality, 'Nationality'); req(e, `beneficialOwners.${i}.address`, b.address, 'Address');
      req(e, `beneficialOwners.${i}.natureOfControl`, b.natureOfControl, 'Nature of control');
    });
  },
  5: (f, e) => {
    DOC_TYPES.forEach(({ key, label }) => { if (!(f.documents?.[key] || []).length) e[`documents.${key}`] = `${label} must be uploaded.`; });
  },
  6: (f, e) => {
    if (!isMoney(f.fees.governmentFee)) e['fees.governmentFee'] = 'Enter the government fee (0 or more).';
    if (!isMoney(f.fees.serviceFee)) e['fees.serviceFee'] = 'Enter the service fee (0 or more).';
    Object.assign(e, validatePayment(f.payment));
  },
};

export function validatePayment(p) {
  const e = {};
  if (!PAYMENT_STATUS.includes(p.status)) e['payment.status'] = 'Choose a payment status.';
  if (p.status !== 'Unpaid' && !s(p.date)) e['payment.date'] = 'Payment date is required when Partial or Paid.';
  if (p.status === 'Paid' && !s(p.receiptNo)) e['payment.receiptNo'] = 'Receipt no. is required when Paid.';
  return e;
}

export const validateStep = (n, form) => { const e = {}; STEP_VALIDATORS[n](form, e); return e; };

// Full check before "Submit for Verification". Returns errors plus the list of steps that have problems.
export function validateForSubmit(form) {
  const errors = {}; const stepsWithErrors = [];
  for (const n of Object.keys(STEP_VALIDATORS).map(Number)) {
    const e = validateStep(n, form);
    if (Object.keys(e).length) { stepsWithErrors.push(n); Object.assign(errors, e); }
  }
  return { ok: stepsWithErrors.length === 0, errors, stepsWithErrors };
}

export function validateFile(file) {
  if (!file) return 'Choose a file.';
  if (!LIMITS.ALLOWED_MIME.includes(file.type)) return 'Only PDF, JPG or PNG files are allowed.';
  if (file.size > LIMITS.MAX_FILE_MB * 1024 * 1024) return `File must be ${LIMITS.MAX_FILE_MB} MB or smaller.`;
  if (file.size === 0) return 'The file is empty.';
  return null;
}
