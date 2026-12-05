import { EDITABLE_STATUSES, LIMITS, ROLES, STATUS } from '../constants.js';
import { validatePayment } from './validation.js';

// ---- Permissions (UI mirrors the Firestore rules; the rules are the real enforcement) ----
export const isOwner = (app, user) => !!user && !!app && app.createdBy === user.uid;
export const canCreate = (user) => user?.role === ROLES.STAFF;
export const canView = (app, user) => user?.role === ROLES.ADMIN || (user?.role === ROLES.STAFF && isOwner(app, user));
export const canEditForm = (app, user) => user?.role === ROLES.STAFF && isOwner(app, user) && EDITABLE_STATUSES.includes(app.status);
export const canDeleteDraft = (app, user) => user?.role === ROLES.STAFF && isOwner(app, user) && app?.status === STATUS.DRAFT;
export const canAdminReview = (app, user) => user?.role === ROLES.ADMIN && app?.status === STATUS.PENDING;
export const canUpdatePayment = (app, user) => user?.role === ROLES.STAFF && isOwner(app, user) && app.status !== STATUS.COMPLETED;

// ---- External tracking (eROC / BO portals are used manually; we only record the references) ----
const TRACKING = {
  [STATUS.READY]: { key: 'eroc', title: 'Record eROC submission', to: STATUS.SUBMITTED,
    fields: [{ name: 'erocReferenceNo', label: 'eROC Reference No', type: 'text' }, { name: 'erocSubmittedDate', label: 'eROC Submitted Date', type: 'date' }] },
  [STATUS.SUBMITTED]: { key: 'companyReg', title: 'Record ROC approval', to: STATUS.PENDING_BO,
    fields: [{ name: 'companyRegNo', label: 'Company Registration No', type: 'text' }] },
  [STATUS.PENDING_BO]: { key: 'bo', title: 'Record BO submission', to: STATUS.COMPLETED,
    fields: [{ name: 'boReferenceNo', label: 'BO Reference No', type: 'text' }, { name: 'boSubmittedDate', label: 'BO Submitted Date', type: 'date' }] },
};

export function trackingStepFor(app, user) {
  if (!app || user?.role !== ROLES.STAFF || !isOwner(app, user)) return null;
  return TRACKING[app.status] || null;
}

export function validateTracking(step, values, today = new Date().toISOString().slice(0, 10)) {
  const errors = {};
  for (const f of step.fields) {
    const v = String(values[f.name] ?? '').trim();
    if (!v) errors[f.name] = `${f.label} is required.`;
    else if (f.type === 'date') {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(v) || Number.isNaN(new Date(v).getTime())) errors[f.name] = 'Enter a valid date.';
      else if (v > today) errors[f.name] = 'Date cannot be in the future.';
    } else if (v.length > 60) errors[f.name] = `${f.label} is too long.`;
  }
  return errors;
}

// ---- Admin review ----
export function validateReview(decision, remarks) {
  if (!['approve', 'reject'].includes(decision)) return { decision: 'Choose approve or return for correction.' };
  if (decision === 'reject' && String(remarks ?? '').trim().length < LIMITS.MIN_REMARKS_LENGTH) {
    return { correctionRemarks: `Correction remarks are required (min ${LIMITS.MIN_REMARKS_LENGTH} characters).` };
  }
  return {};
}
export const statusAfterReview = (decision) => (decision === 'approve' ? STATUS.READY : STATUS.CORRECTION);

export { validatePayment };

// The complete state machine, used by tests and documentation.
export const ALLOWED_TRANSITIONS = {
  [STATUS.DRAFT]: [STATUS.PENDING],
  [STATUS.PENDING]: [STATUS.CORRECTION, STATUS.READY],
  [STATUS.CORRECTION]: [STATUS.PENDING],
  [STATUS.READY]: [STATUS.SUBMITTED],
  [STATUS.SUBMITTED]: [STATUS.PENDING_BO],
  [STATUS.PENDING_BO]: [STATUS.COMPLETED],
  [STATUS.COMPLETED]: [],
};
