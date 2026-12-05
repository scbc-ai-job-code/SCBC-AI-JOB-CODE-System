import test from 'node:test';
import assert from 'node:assert/strict';
import { ALLOWED_TRANSITIONS, canAdminReview, canCreate, canDeleteDraft, canEditForm, canUpdatePayment, canView, statusAfterReview, trackingStepFor, validateReview, validateTracking } from '../utils/workflow.js';
import { calcTotal, formatLKR, isMoney } from '../utils/fees.js';
import { validateFile, validateForSubmit, validatePayment, validateStep, isValidId } from '../utils/validation.js';
import { emptyForm, toFormState, toPayload } from '../utils/formModel.js';
import { clean, getIn, setIn } from '../utils/objectPath.js';
import { DOC_TYPES, STATUS, STATUS_LIST } from '../constants.js';

const staff = { uid: 's1', role: 'staff' }, staff2 = { uid: 's2', role: 'staff' }, admin = { uid: 'a1', role: 'admin' };
const app = (status, createdBy = 's1') => ({ status, createdBy });

function filledForm() {
  const f = emptyForm();
  f.client = { name: 'Client One', idNo: '199012345678', phone: '0771234567', email: 'c@example.com' };
  f.company = { names: { primary: 'Sample Foundation', alt1: '', alt2: '' }, objectives: 'Promote education and charity', registeredAddress: '1 Test Road', district: 'Colombo', province: 'Western' };
  f.members = [{ name: 'M One', idNo: '123456789V', address: 'a', phone: '0771111111', guaranteeAmount: '1000' }];
  f.directors = [{ name: 'D One', idNo: '123456789V', address: 'a', email: 'd@example.com', phone: '0772222222', consent: true }];
  f.secretary = { name: 'Sec', regNo: 'SEC/1', address: 'a', contact: '0773333333' };
  f.beneficialOwners = [{ name: 'B One', idNo: 'N1234567', nationality: 'Sri Lankan', address: 'a', natureOfControl: 'Voting rights' }];
  f.documents = Object.fromEntries(DOC_TYPES.map((d) => [d.key, [{ name: 'x.pdf', path: 'p', url: 'u' }]]));
  f.fees = { governmentFee: '5000', serviceFee: '2500.50', total: 0 };
  f.payment = { status: 'Unpaid', date: '', receiptNo: '' };
  return f;
}

test('new form starts completely empty (no sample data)', () => {
  const f = emptyForm();
  assert.equal(f.client.name, ''); assert.equal(f.company.names.primary, ''); assert.equal(f.members[0].name, '');
  assert.equal(f.fees.governmentFee, ''); assert.deepEqual(f.documents, {});
});

test('workflow: only the specified transitions exist', () => {
  assert.deepEqual(STATUS_LIST, ['Draft', 'Pending Verification', 'Correction Required', 'Ready for eROC Submission', 'Submitted to eROC', 'Pending BO Submission', 'Completed']);
  assert.deepEqual(ALLOWED_TRANSITIONS[STATUS.PENDING], ['Correction Required', 'Ready for eROC Submission']);
  assert.deepEqual(ALLOWED_TRANSITIONS[STATUS.COMPLETED], []);
  assert.equal(statusAfterReview('approve'), STATUS.READY); assert.equal(statusAfterReview('reject'), STATUS.CORRECTION);
});

test('staff can create; admin cannot', () => { assert.ok(canCreate(staff)); assert.ok(!canCreate(admin)); assert.ok(!canCreate(null)); });

test('staff edits ONLY own applications in Draft / Correction Required', () => {
  assert.ok(canEditForm(app(STATUS.DRAFT), staff)); assert.ok(canEditForm(app(STATUS.CORRECTION), staff));
  assert.ok(!canEditForm(app(STATUS.DRAFT, 's1'), staff2));
  for (const st of [STATUS.PENDING, STATUS.READY, STATUS.SUBMITTED, STATUS.PENDING_BO, STATUS.COMPLETED]) assert.ok(!canEditForm(app(st), staff), st);
  assert.ok(!canEditForm(app(STATUS.DRAFT), admin));
});

test('staff can delete ONLY own Draft applications', () => {
  assert.ok(canDeleteDraft(app(STATUS.DRAFT), staff));
  assert.ok(!canDeleteDraft(app(STATUS.CORRECTION), staff));
  assert.ok(!canDeleteDraft(app(STATUS.PENDING), staff));
  assert.ok(!canDeleteDraft(app(STATUS.DRAFT, 's1'), staff2));
  assert.ok(!canDeleteDraft(app(STATUS.DRAFT), admin));
});

test('visibility: staff see own only, admin sees all', () => {
  assert.ok(canView(app(STATUS.DRAFT), staff)); assert.ok(!canView(app(STATUS.DRAFT), staff2)); assert.ok(canView(app(STATUS.DRAFT), admin));
});

test('admin reviews only Pending Verification', () => {
  assert.ok(canAdminReview(app(STATUS.PENDING), admin));
  for (const st of STATUS_LIST.filter((s) => s !== STATUS.PENDING)) assert.ok(!canAdminReview(app(st), admin), st);
  assert.ok(!canAdminReview(app(STATUS.PENDING), staff));
});

test('review: rejecting needs remarks; approving does not', () => {
  assert.deepEqual(validateReview('approve', ''), {});
  assert.ok(validateReview('reject', '').correctionRemarks); assert.ok(validateReview('reject', '  hi ').correctionRemarks);
  assert.deepEqual(validateReview('reject', 'NIC copy is unclear'), {});
  assert.ok(validateReview('maybe', 'x').decision);
});

test('tracking: staff owner records eROC -> company reg -> BO, in order', () => {
  const a = trackingStepFor(app(STATUS.READY), staff);
  assert.equal(a.to, STATUS.SUBMITTED); assert.deepEqual(a.fields.map((f) => f.name), ['erocReferenceNo', 'erocSubmittedDate']);
  const b = trackingStepFor(app(STATUS.SUBMITTED), staff);
  assert.equal(b.to, STATUS.PENDING_BO); assert.deepEqual(b.fields.map((f) => f.name), ['companyRegNo']);
  const c = trackingStepFor(app(STATUS.PENDING_BO), staff);
  assert.equal(c.to, STATUS.COMPLETED); assert.deepEqual(c.fields.map((f) => f.name), ['boReferenceNo', 'boSubmittedDate']);
  for (const st of [STATUS.DRAFT, STATUS.PENDING, STATUS.CORRECTION, STATUS.COMPLETED]) assert.equal(trackingStepFor(app(st), staff), null, st);
  assert.equal(trackingStepFor(app(STATUS.READY), staff2), null);
  assert.equal(trackingStepFor(app(STATUS.READY), admin), null);
});

test('tracking validation: required values, valid non-future dates', () => {
  const step = trackingStepFor(app(STATUS.READY), staff);
  assert.equal(Object.keys(validateTracking(step, {}, '2026-11-20')).length, 2);
  assert.ok(validateTracking(step, { erocReferenceNo: 'R1', erocSubmittedDate: '2026-12-01' }, '2026-11-20').erocSubmittedDate);
  assert.ok(validateTracking(step, { erocReferenceNo: 'R1', erocSubmittedDate: 'not-a-date' }, '2026-11-20').erocSubmittedDate);
  assert.deepEqual(validateTracking(step, { erocReferenceNo: 'R1', erocSubmittedDate: '2026-11-20' }, '2026-11-20'), {});
});

test('payment can be updated by the owner until Completed', () => {
  assert.ok(canUpdatePayment(app(STATUS.READY), staff)); assert.ok(!canUpdatePayment(app(STATUS.COMPLETED), staff)); assert.ok(!canUpdatePayment(app(STATUS.READY), staff2)); assert.ok(!canUpdatePayment(app(STATUS.READY), admin));
});

test('fees: total is auto-calculated safely', () => {
  assert.equal(calcTotal('5000', '2500.50'), 7500.5); assert.equal(calcTotal('', ''), 0); assert.equal(calcTotal('abc', '10'), 10); assert.equal(calcTotal('-5', '10'), 10);
  assert.equal(calcTotal('0.1', '0.2'), 0.3); assert.equal(formatLKR(7500.5), 'LKR 7,500.50');
  assert.ok(isMoney('0') && isMoney('12.5') && !isMoney('') && !isMoney('-1') && !isMoney('x'));
});

test('payment rules: date when Partial/Paid, receipt when Paid', () => {
  assert.deepEqual(validatePayment({ status: 'Unpaid', date: '', receiptNo: '' }), {});
  assert.ok(validatePayment({ status: 'Partial', date: '', receiptNo: '' })['payment.date']);
  assert.ok(validatePayment({ status: 'Paid', date: '2026-11-01', receiptNo: '' })['payment.receiptNo']);
  assert.deepEqual(validatePayment({ status: 'Paid', date: '2026-11-01', receiptNo: 'R-1' }), {});
  assert.ok(validatePayment({ status: 'Bogus', date: '', receiptNo: '' })['payment.status']);
});

test('ID validation: NIC (old/new) and passport', () => {
  for (const ok of ['123456789V', '123456789x', '199012345678', 'N1234567']) assert.ok(isValidId(ok), ok);
  for (const bad of ['', '12345', '1234567890123', 'abc<>', '12345678V']) assert.ok(!isValidId(bad), bad);
});

test('step validation: an empty form fails every step', () => {
  const f = emptyForm();
  for (const n of [1, 2, 3, 4, 5, 6]) assert.ok(Object.keys(validateStep(n, f)).length > 0, `step ${n}`);
});

test('step 1 requires province and district', () => {
  const f = filledForm();
  f.company.province = '';
  f.company.district = '';
  const errs = validateStep(1, f);
  assert.ok(errs['company.province'] && errs['company.district']);
});

test('a fully filled form passes submit validation', () => {
  const r = validateForSubmit(filledForm());
  assert.deepEqual(r.errors, {}); assert.ok(r.ok);
});

test('submit validation points at the right steps and fields', () => {
  const f = filledForm();
  f.members[0].guaranteeAmount = '0'; f.directors[0].consent = false; delete f.documents.aoa; f.fees.governmentFee = '';
  const r = validateForSubmit(f);
  assert.ok(!r.ok); assert.deepEqual(r.stepsWithErrors, [2, 3, 5, 6]);
  assert.ok(r.errors['members.0.guaranteeAmount'] && r.errors['directors.0.consent'] && r.errors['documents.aoa'] && r.errors['fees.governmentFee']);
});

test('dynamic lists: every row is validated, a missing row is caught', () => {
  const f = filledForm(); f.members.push({ name: '', idNo: '', address: '', phone: '', guaranteeAmount: '' });
  assert.ok(validateStep(2, f)['members.1.name']);
  f.members = []; assert.ok(validateStep(2, f).members);
});

test('file validation: type, size, empty', () => {
  assert.equal(validateFile({ type: 'application/pdf', size: 1000 }), null); assert.equal(validateFile({ type: 'image/png', size: 1000 }), null);
  assert.ok(validateFile({ type: 'application/zip', size: 1000 })); assert.ok(validateFile({ type: 'image/jpeg', size: 11 * 1024 * 1024 })); assert.ok(validateFile({ type: 'image/jpeg', size: 0 })); assert.ok(validateFile(null));
});

test('payload contains only form-owned fields and recomputes the total', () => {
  const f = filledForm(); f.fees.total = 999999; f.status = 'Completed'; f.createdBy = 'hacker';
  const p = toPayload(f);
  assert.deepEqual(Object.keys(p).sort(), ['beneficialOwners', 'client', 'company', 'directors', 'documents', 'fees', 'members', 'payment', 'secretary']);
  assert.equal(p.fees.total, 7500.5);
});

test('stored application merges over the empty model safely', () => {
  const s = toFormState({ client: { name: 'X' }, members: [] });
  assert.equal(s.client.name, 'X'); assert.equal(s.client.phone, ''); assert.equal(s.members.length, 1); assert.equal(s.company.names.primary, '');
  assert.equal(toFormState(null).client.name, '');
});

test('objectPath helpers are immutable and handle arrays', () => {
  const o = { a: { b: [{ c: 1 }] } }; const n = setIn(o, 'a.b.0.c', 2);
  assert.equal(o.a.b[0].c, 1); assert.equal(n.a.b[0].c, 2); assert.equal(getIn(n, 'a.b.0.c'), 2); assert.equal(getIn(n, 'x.y', 'd'), 'd');
  assert.deepEqual(clean({ a: undefined, b: ' x ', c: [{ d: undefined, e: 1 }] }), { b: 'x', c: [{ e: 1 }] });
});
