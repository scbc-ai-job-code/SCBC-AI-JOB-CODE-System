const test = require('node:test');
const assert = require('node:assert/strict');
const { calculate, pickRate } = require('../../functions/src/vatCalc');

const RATES = [{ category: 'standard', rate: 18, effectiveFrom: '2024-01-01', effectiveUntil: null }];
const base = { periodStart: '2026-01-01', periodEnd: '2026-01-31', rates: RATES };
const sale = (o) => ({ entryType: 'invoice', supplyCategory: 'standard', amountBasis: 'exclusive', date: '2026-01-10', ...o });
const purch = (o) => ({ entryType: 'invoice', kind: 'local', amountBasis: 'exclusive', date: '2026-01-12', ...o });

test('spec example: 100,000 sales, 50,000 purchases/9,000 eligible => 9,000 payable', () => {
  const r = calculate({ ...base, sales: [sale({ amount: 100000 })], purchases: [purch({ amount: 50000, eligibleInputVat: 9000 })] });
  assert.equal(r.totals.outputVat, 18000); assert.equal(r.totals.eligibleInputVat, 9000);
  assert.equal(r.totals.netVat, 9000); assert.equal(r.totals.position, 'payable');
});
test('VAT-inclusive amount is split without double counting', () => {
  const r = calculate({ ...base, sales: [sale({ amount: 118000, amountBasis: 'inclusive' })] });
  assert.equal(r.totals.standardSales, 100000); assert.equal(r.totals.outputVat, 18000);
  assert.equal(r.lines.sales[0].total, 118000);
});
test('zero-rated sales carry no VAT; exempt excluded from taxable sales', () => {
  const r = calculate({ ...base, sales: [sale({ amount: 50000, supplyCategory: 'zero' }), sale({ amount: 30000, supplyCategory: 'exempt' })] });
  assert.equal(r.totals.outputVat, 0); assert.equal(r.totals.zeroRatedSales, 50000);
  assert.equal(r.totals.exemptSales, 30000); assert.equal(r.totals.totalTaxableSales, 50000);
});
test('VAT amount typed on a zero-rated line is ignored and flagged', () => {
  const r = calculate({ ...base, sales: [sale({ amount: 1000, supplyCategory: 'zero', invoiceVatAmount: 180 })] });
  assert.equal(r.totals.outputVat, 0); assert.ok(r.issues.some((i) => /ignored/.test(i.message)));
});
test('sales credit note reduces, debit note increases output VAT', () => {
  const r = calculate({ ...base, sales: [sale({ amount: 100000 }), sale({ amount: 10000, entryType: 'creditNote' }), sale({ amount: 5000, entryType: 'debitNote' })] });
  assert.equal(r.totals.standardSales, 95000); assert.equal(r.totals.outputVat, 17100);
});
test('purchase credit note reduces eligible input VAT', () => {
  const r = calculate({ ...base, purchases: [purch({ amount: 100000, eligibleInputVat: 18000 }), purch({ amount: 10000, entryType: 'creditNote', eligibleInputVat: 1800 })] });
  assert.equal(r.totals.eligibleInputVat, 16200);
});
test('only staff-recorded eligible input VAT is deducted; rest is non-creditable', () => {
  const r = calculate({ ...base, purchases: [purch({ amount: 100000, eligibleInputVat: 10000 })] });
  assert.equal(r.totals.totalInputVat, 18000); assert.equal(r.totals.eligibleInputVat, 10000); assert.equal(r.totals.nonCreditableInputVat, 8000);
});
test('eligible input VAT above invoice VAT is an error', () => {
  const r = calculate({ ...base, purchases: [purch({ amount: 1000, eligibleInputVat: 500 })] });
  assert.ok(r.hasErrors);
});
test('out-of-range manual VAT rates are rejected by the server calculation', () => {
  const sales = calculate({ ...base, sales: [sale({ amount: 1000, vatRate: -1 })] });
  const purchases = calculate({ ...base, purchases: [purch({ amount: 1000, vatRate: 101 })] });
  assert.ok(sales.hasErrors);
  assert.ok(purchases.hasErrors);
});
test('imports are kept separate from local purchases', () => {
  const r = calculate({ ...base, purchases: [purch({ amount: 1000, eligibleInputVat: 180 }), purch({ amount: 2000, kind: 'import', eligibleInputVat: 360 })] });
  assert.equal(r.totals.localPurchases, 1000); assert.equal(r.totals.importPurchases, 2000); assert.equal(r.totals.eligibleInputVat, 540);
});
test('apportionment reduces eligible input VAT and is flagged for review', () => {
  const r = calculate({ ...base, apportionmentPercent: 50, purchases: [purch({ amount: 100000, eligibleInputVat: 18000 })] });
  assert.equal(r.totals.eligibleInputVat, 9000); assert.equal(r.totals.nonCreditableInputVat, 9000); assert.ok(r.needsAdminReview);
});
test('adjustments move the net position', () => {
  const r = calculate({ ...base, sales: [sale({ amount: 100000 })], adjustments: [{ description: 'Bad debt relief', direction: 'decrease', amount: 2000 }, { description: 'Correction', direction: 'increase', amount: 500 }] });
  assert.equal(r.totals.totalAdjustments, -1500); assert.equal(r.totals.netVat, 16500);
});
test('credit position is flagged, never described as a guaranteed refund', () => {
  const r = calculate({ ...base, purchases: [purch({ amount: 100000, eligibleInputVat: 18000 })] });
  assert.equal(r.totals.position, 'credit'); assert.equal(r.totals.netVat, -18000);
  assert.ok(r.issues.some((i) => /not a guaranteed refund/.test(i.message)));
});
test('nil position', () => {
  const r = calculate({ ...base, sales: [sale({ amount: 100000 })], purchases: [purch({ amount: 100000, eligibleInputVat: 18000 })] });
  assert.equal(r.totals.position, 'nil');
});
test('empty filing needs nil-return confirmation', () => {
  assert.ok(calculate({ ...base }).hasErrors);
  assert.ok(!calculate({ ...base, nilReturn: true }).hasErrors);
});
test('documented invoice VAT is used and mismatches are flagged', () => {
  const r = calculate({ ...base, sales: [sale({ amount: 100000, invoiceVatAmount: 17000 })] });
  assert.equal(r.totals.outputVat, 17000); assert.ok(r.needsAdminReview);
});
test('rates are effective-dated; missing rate is an error', () => {
  assert.equal(pickRate(RATES, 'standard', '2026-01-01', '2026-01-31').rate, 18);
  assert.equal(pickRate(RATES, 'standard', '2023-01-01', '2023-01-31').rate, null);
  assert.ok(calculate({ periodStart: '2023-01-01', periodEnd: '2023-01-31', rates: RATES, nilReturn: true }).hasErrors);
});
test('rate change inside a period uses each invoice date', () => {
  const rates = [{ category: 'standard', rate: 15, effectiveFrom: '2020-01-01', effectiveUntil: '2026-01-14' }, { category: 'standard', rate: 18, effectiveFrom: '2026-01-15', effectiveUntil: null }];
  const r = calculate({ ...base, rates, sales: [sale({ amount: 1000, date: '2026-01-10' }), sale({ amount: 1000, date: '2026-01-20' })] });
  assert.equal(r.totals.outputVat, 330);
});
test('rounding to 2 decimals', () => {
  const r = calculate({ ...base, sales: [sale({ amount: 333.33 })] });
  assert.equal(r.totals.outputVat, 60);
});
