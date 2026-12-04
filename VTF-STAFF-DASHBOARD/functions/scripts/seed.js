'use strict';
/**
 * Optional seed data (clearly FICTIONAL). Never runs automatically.
 *   Local emulator:  npm run emulators   (in another terminal)  then  npm run seed:local
 *   Production:      npm run seed:production   (needs GOOGLE_APPLICATION_CREDENTIALS + --confirm; adds fake rows to your real DB!)
 */
const args = process.argv.slice(2);
const production = args.includes('--production');
if (production && !args.includes('--confirm')) { console.error('Refusing: --production needs --confirm.'); process.exit(1); }
if (!production) { process.env.FIRESTORE_EMULATOR_HOST = process.env.FIRESTORE_EMULATOR_HOST || '127.0.0.1:8080'; process.env.GCLOUD_PROJECT = process.env.GCLOUD_PROJECT || 'demo-vtf'; }
const admin = require('firebase-admin');
admin.initializeApp();
const db = admin.firestore();
const TS = admin.firestore.FieldValue.serverTimestamp();
const { calculate } = require('../src/vatCalc');
const P = require('../src/periods');

(async () => {
  const staff = {};
  for (const [k, name] of [['a', 'DEMO Nimali Perera'], ['b', 'DEMO Kasun Fernando']]) {
    const r = await db.collection('users').add({ name, email: `${k}@example.test`, phone: '', active: true, dateJoined: '2026-01-01', createdAt: TS });
    staff[k] = { id: r.id, name };
  }
  await db.collection('taxRates').add({ category: 'standard', rate: 18, effectiveFrom: '2024-01-01', effectiveUntil: null, note: 'Seed – verify at ird.gov.lk', createdAt: TS });
  const rates = [{ category: 'standard', rate: 18, effectiveFrom: '2024-01-01', effectiveUntil: null }];
  const C = [
    ['DEMO Lanka Spices (Pvt) Ltd', '900000001', 'monthly', 1, 'Private Limited Company', 'Food export'],
    ['DEMO Jaffna Hardware', '900000002', 'monthly', 1, 'Sole Proprietorship', 'Retail hardware'],
    ['DEMO Northern Logistics', '900000003', 'quarterly', 1, 'Partnership', 'Transport'],
    ['DEMO Palmyra Foods PLC', '900000004', 'quarterly', 2, 'Public Limited Company', 'Manufacturing'],
    ['DEMO Island Tech Solutions', '900000005', 'monthly', 1, 'Private Limited Company', 'Software'],
    ['DEMO Kandy Textiles', '900000006', 'monthly', 1, 'Private Limited Company', 'Garments'],
  ];
  const cust = [];
  for (const [name, tin, type, cycle, bt, ind] of C) {
    const body = { name, nameLower: name.toLowerCase(), tin, vatNumber: `${tin}-7000`, vatStatus: 'registered', businessType: bt, industry: ind, taxPeriodType: type, quarterCycle: cycle,
      phone: '0770000000', phoneKey: '0770000000', email: 'demo@example.test', address: 'Fictional address', vatRegDate: '2024-01-01', notes: 'Seed data – fictional', brn: '', assignedStaffId: staff.a.id, createdAt: TS, updatedAt: TS };
    const r = await db.collection('customers').add(body);
    cust.push({ id: r.id, ...body });
  }
  let seq = 0;
  async function filing(c, year, period, status, sales, purchases, adjustments = []) {
    const b = P.periodBounds(c.taxPeriodType, year, period, c.quarterCycle);
    const id = `${c.id}_${b.key}`;
    const res = calculate({ periodStart: b.start, periodEnd: b.end, rates, sales, purchases, adjustments, nilReturn: !sales.length && !purchases.length });
    await db.doc(`vatFilings/${id}`).set({
      reference: `VTF-${year}-${String(++seq).padStart(5, '0')}`, customerId: c.id, customerName: c.name, tin: c.tin, vatNumber: c.vatNumber, customerPhone: c.phone,
      periodType: c.taxPeriodType, year, period, periodKey: b.key, periodLabel: b.label, quarterCycle: c.quarterCycle, periodStart: b.start, periodEnd: b.end, vatRate: 18,
      dueDate: P.dueDate(b.end), preparationDate: b.end, assignedStaffId: staff.a.id, assignedStaffName: staff.a.name, status, revision: 0, isAmendment: false, amendmentOf: null,
      nilReturn: false, apportionmentPercent: 100, adjustments, notes: 'Seed data', totals: res.totals, issues: res.issues, needsAdminReview: res.needsAdminReview,
      irdSubmitted: false, createdAt: TS, createdBy: staff.a.id, createdByName: staff.a.name, updatedAt: TS, updatedBy: staff.a.id, updatedByName: staff.a.name });
    await db.collection('filingStatusHistory').add({ filingId: id, customerId: c.id, from: null, to: status, note: 'Seed', by: staff.a.id, byName: staff.a.name, at: TS });
    sales.forEach((l, i) => db.collection('salesInvoices').add({ ...l, lineId: `s${i}-${id}`, filingId: id, customerId: c.id, idx: i, computed: res.lines.sales[i], createdAt: TS }));
    purchases.forEach((l, i) => db.collection('purchaseInvoices').add({ ...l, lineId: `p${i}-${id}`, filingId: id, customerId: c.id, idx: i, computed: res.lines.purchases[i], createdAt: TS }));
  }
  const S = (n, amt, date, o = {}) => ({ entryType: 'invoice', invoiceNo: `INV-${n}`, date, party: 'DEMO Buyer', description: 'Goods', supplyCategory: 'standard', amount: amt, amountBasis: 'exclusive', ...o });
  const PU = (n, amt, elig, date, o = {}) => ({ entryType: 'invoice', kind: 'local', invoiceNo: `PUR-${n}`, date, party: 'DEMO Supplier', description: 'Stock', category: 'Inventory', amount: amt, amountBasis: 'exclusive', eligibleInputVat: elig, ...o });
  // historical + recent monthly filings (relative to the seed year)
  const y = 2026;
  await filing(cust[0], y, 9, 'completed', [S(1, 800000, `${y}-09-05`), S(2, 250000, `${y}-09-12`, { supplyCategory: 'zero' })], [PU(1, 400000, 72000, `${y}-09-08`)]);
  await filing(cust[0], y, 10, 'completed', [S(3, 900000, `${y}-10-05`)], [PU(2, 500000, 90000, `${y}-10-09`), PU(3, 120000, 21600, `${y}-10-20`, { kind: 'import' })]);
  await filing(cust[0], y, 11, 'under_review', [S(4, 950000, `${y}-11-06`)], [PU(4, 450000, 81000, `${y}-11-11`)]);
  await filing(cust[1], y, 10, 'completed', [S(5, 300000, `${y}-10-04`), S(6, 50000, `${y}-10-18`, { entryType: 'creditNote' })], [PU(5, 200000, 36000, `${y}-10-10`)]);
  await filing(cust[1], y, 11, 'draft', [S(7, 280000, `${y}-11-03`)], []);
  await filing(cust[4], y, 11, 'in_progress', [S(8, 118000, `${y}-11-09`, { amountBasis: 'inclusive' })], [PU(6, 20000, 3600, `${y}-11-14`)]);
  await filing(cust[5], y, 10, 'correction_required', [S(9, 600000, `${y}-10-07`)], [PU(7, 700000, 126000, `${y}-10-15`)]);
  await filing(cust[2], y, 3, 'completed', [S(10, 1500000, `${y}-08-10`)], [PU(8, 300000, 54000, `${y}-08-12`)]);
  await filing(cust[3], y - 1, 4, 'completed', [S(11, 700000, `${y - 1}-11-20`)], [PU(9, 100000, 18000, `${y - 1}-12-01`)]);
  console.log(`Seeded ${cust.length} fictional customers, 2 staff and ${seq} filings (${production ? 'PRODUCTION' : 'emulator'}).`);
  process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
