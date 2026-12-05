import { calcTotal } from './fees.js';

export const emptyMember = () => ({ name: '', idNo: '', address: '', phone: '', guaranteeAmount: '' });
export const emptyDirector = () => ({ name: '', idNo: '', address: '', email: '', phone: '', consent: false });
export const emptyBO = () => ({ name: '', idNo: '', nationality: 'Sri Lankan', address: '', natureOfControl: '' });

// Every form starts EMPTY. Nothing is pre-filled.
export const emptyForm = () => ({
  client: { name: '', idNo: '', phone: '', email: '' },
  company: { names: { primary: '', alt1: '', alt2: '' }, objectives: '', registeredAddress: '', district: '', province: '' },
  members: [emptyMember()],
  directors: [emptyDirector()],
  secretary: { name: '', regNo: '', address: '', contact: '' },
  beneficialOwners: [emptyBO()],
  documents: {},
  fees: { governmentFee: '', serviceFee: '', total: 0 },
  payment: { status: 'Unpaid', date: '', receiptNo: '' },
});

// Merge a stored application over the empty model so older/partial records never crash the form.
export function toFormState(app) {
  const base = emptyForm();
  if (!app) return base;
  const list = (v, blank) => (Array.isArray(v) && v.length ? v : [blank()]);
  return {
    client: { ...base.client, ...app.client },
    company: { ...base.company, ...app.company, names: { ...base.company.names, ...app.company?.names } },
    members: list(app.members, emptyMember),
    directors: list(app.directors, emptyDirector),
    secretary: { ...base.secretary, ...app.secretary },
    beneficialOwners: list(app.beneficialOwners, emptyBO),
    documents: app.documents || {},
    fees: { ...base.fees, ...app.fees },
    payment: { ...base.payment, ...app.payment },
  };
}

// The only fields the form is allowed to write (matches the Firestore rule's affectedKeys list).
export function toPayload(form) {
  const fees = { ...form.fees, total: calcTotal(form.fees.governmentFee, form.fees.serviceFee) };
  return {
    client: form.client, company: form.company, members: form.members, directors: form.directors, secretary: form.secretary,
    beneficialOwners: form.beneficialOwners, documents: form.documents, fees, payment: form.payment,
  };
}
