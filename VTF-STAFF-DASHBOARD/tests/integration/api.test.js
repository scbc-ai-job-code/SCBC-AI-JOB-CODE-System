// Integration test against the Firestore EMULATOR (run: npm run test:integration). Not runnable without the emulator.
process.env.GCLOUD_PROJECT = process.env.GCLOUD_PROJECT || 'demo-vtf';
const test = require('node:test');
const assert = require('node:assert/strict');
const { handlers, db } = require('../../functions/src/handlers');

let staffId;
const cust = (o = {}) => ({ name: 'Test Traders (Pvt) Ltd', tin: '555000111', vatNumber: '5550001110000', vatStatus: 'registered', businessType: 'Private Limited Company', taxPeriodType: 'monthly', ...o });

test('setup: first staff member + default tax rate', async () => {
  staffId = (await handlers.saveStaff({ staff: { name: 'Test Admin' } })).id;
  await handlers.ensureDefaults();
  assert.ok(staffId);
});
test('customer: create, duplicate TIN blocked, search by TIN', async () => {
  const a = await handlers.saveCustomer({ actorId: staffId, customer: cust() });
  await assert.rejects(handlers.saveCustomer({ actorId: staffId, customer: cust({ name: 'Other' }) }), /already exists/);
  await assert.rejects(handlers.saveCustomer({ actorId: staffId, customer: cust({ tin: '' }) }), /TIN is mandatory/);
  const r = await handlers.listCustomers({ search: '555000' });
  assert.equal(r.customers[0].id, a.id);
});
test('filing: create, duplicate period blocked, calculate, save, workflow, lock, amend', async () => {
  const c = (await handlers.listCustomers({ search: '555000111' })).customers[0];
  const f = await handlers.createFiling({ actorId: staffId, customerId: c.id, periodType: 'monthly', year: 2026, period: 1 });
  await assert.rejects(handlers.createFiling({ actorId: staffId, customerId: c.id, periodType: 'monthly', year: 2026, period: 1 }), /already exists/);
  const duplicateAttempts = await Promise.allSettled([
    handlers.createFiling({ actorId: staffId, customerId: c.id, periodType: 'monthly', year: 2026, period: 2 }),
    handlers.createFiling({ actorId: staffId, customerId: c.id, periodType: 'monthly', year: 2026, period: 2 }),
  ]);
  assert.equal(duplicateAttempts.filter((result) => result.status === 'fulfilled').length, 1);
  assert.equal(duplicateAttempts.filter((result) => result.status === 'rejected').length, 1);
  const quarter = await handlers.createFiling({ actorId: staffId, customerId: c.id, periodType: 'quarterly', year: 2026, period: 1 });
  const quarterView = await handlers.getFiling({ id: quarter.id });
  assert.equal(quarterView.filing.periodStart, '2026-01-01');
  assert.equal(quarterView.filing.periodEnd, '2026-03-31');
  assert.equal(quarterView.filing.dueDate, '2026-04-30');
  const sale = { entryType: 'invoice', supplyCategory: 'standard', amount: 100000, amountBasis: 'exclusive', date: '2026-01-10', invoiceNo: 'S1' };
  const pur = { entryType: 'invoice', kind: 'local', amount: 50000, amountBasis: 'exclusive', eligibleInputVat: 9000, date: '2026-01-11', invoiceNo: 'P1' };
  const draft = await handlers.saveFiling({ actorId: staffId, filingId: f.id, asDraft: true, filing: {}, sales: [sale], purchases: [pur] });
  assert.equal(draft.status, 'draft');
  const saved = await handlers.saveFiling({ actorId: staffId, filingId: f.id, filing: {}, sales: [sale], purchases: [pur] });
  assert.equal(saved.status, 'in_progress');
  assert.equal(saved.calc.totals.netVat, 9000);
  const dashboard = await handlers.dashboard({ year: 2026, month: 1 });
  assert.ok(dashboard.stats.totalCustomers >= 1);
  assert.ok(dashboard.stats.registeredCustomers >= 1);
  assert.ok(dashboard.monthly[0].total >= 1);
  assert.ok((await handlers.periodPending({ year: 2026, month: 1 })).items.some((item) => item.filingId === f.id));
  const bytes = Buffer.from('%PDF-1.4\nVTF test document\n%%EOF\n');
  const uploaded = await handlers.uploadDocument({ actorId: staffId, filingId: f.id, category: 'sales_invoice', fileName: 'invoice.pdf', dataBase64: bytes.toString('base64') });
  const withDocument = await handlers.getFiling({ id: f.id });
  assert.equal(withDocument.documents.length, 1);
  assert.equal((await handlers.getDocument({ id: uploaded.id })).dataBase64, bytes.toString('base64'));
  await handlers.deleteDocument({ actorId: staffId, id: uploaded.id });
  assert.equal((await handlers.getFiling({ id: f.id })).documents.length, 0);
  await assert.rejects(handlers.setStatus({ actorId: staffId, filingId: f.id, to: 'completed' }), /Cannot move/);
  await handlers.setStatus({ actorId: staffId, filingId: f.id, to: 'ready_for_review' });
  await assert.rejects(handlers.saveFiling({ actorId: staffId, filingId: f.id, filing: {}, sales: [], purchases: [] }), /cannot be edited/);
  await handlers.setStatus({ actorId: staffId, filingId: f.id, to: 'under_review' });
  await handlers.setStatus({ actorId: staffId, filingId: f.id, to: 'correction_required', note: 'Check P1' });
  await handlers.setStatus({ actorId: staffId, filingId: f.id, to: 'resubmitted' });
  await handlers.setStatus({ actorId: staffId, filingId: f.id, to: 'under_review' });
  await handlers.setStatus({ actorId: staffId, filingId: f.id, to: 'completed' });
  await assert.rejects(handlers.saveFiling({ actorId: staffId, filingId: f.id, filing: {}, sales: [], purchases: [] }), /cannot be edited/);
  await assert.rejects(handlers.uploadDocument({ actorId: staffId, filingId: f.id, fileName: 'invoice.pdf', dataBase64: Buffer.from('%PDF-1.4').toString('base64') }), /editable filings/);
  await handlers.recordIrdSubmission({ actorId: staffId, filingId: f.id, date: '2026-02-20', irdReference: 'IRD-TEST' });
  assert.equal((await handlers.getFiling({ id: f.id })).filing.irdSubmitted, true);
  assert.ok((await handlers.listNotifications()).notifications.length > 0);
  await handlers.markRead({ actorId: staffId, all: true });
  assert.equal((await handlers.unreadCount()).count, 0);
  const amendmentAttempts = await Promise.allSettled([
    handlers.createAmendment({ actorId: staffId, filingId: f.id, reason: 'Missed invoice A' }),
    handlers.createAmendment({ actorId: staffId, filingId: f.id, reason: 'Missed invoice B' }),
  ]);
  assert.equal(amendmentAttempts.filter((result) => result.status === 'fulfilled').length, 1);
  assert.equal(amendmentAttempts.filter((result) => result.status === 'rejected').length, 1);
  const am = amendmentAttempts.find((result) => result.status === 'fulfilled').value;
  const g = await handlers.getFiling({ id: am.id });
  assert.equal(g.filing.revision, 1); assert.equal(g.sales.length, 1);
  assert.equal((await handlers.getFiling({ id: f.id })).filing.status, 'completed'); // original untouched until amendment completes
  await handlers.saveFiling({ actorId: staffId, filingId: am.id, filing: g.filing, sales: g.sales, purchases: g.purchases });
  await handlers.setStatus({ actorId: staffId, filingId: am.id, to: 'ready_for_review' });
  await handlers.setStatus({ actorId: staffId, filingId: am.id, to: 'under_review' });
  await handlers.setStatus({ actorId: staffId, filingId: am.id, to: 'completed' });
  const completedOriginal = await handlers.getFiling({ id: f.id });
  assert.equal(completedOriginal.filing.status, 'amended');
  assert.equal(completedOriginal.filing.totals.netVat, 9000);
  const hist = (await handlers.getFiling({ id: f.id })).history;
  assert.ok(hist.length >= 7);
  assert.ok((await handlers.listAudit({ search: 'IRD submission recorded' })).logs.length > 0);
});
test('writes require an acting staff member', async () => {
  await assert.rejects(handlers.saveCustomer({ customer: cust({ tin: '999999999' }) }), /acting staff/);
});
test('settings reject non-numeric limits instead of persisting an invalid value', async () => {
  await assert.rejects(handlers.saveSettings({ actorId: staffId, settings: { maxUploadMB: 'not-a-number' } }), /valid numeric settings/);
});
