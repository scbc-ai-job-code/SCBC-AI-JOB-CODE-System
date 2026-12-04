'use strict';
/**
 * VAT calculation engine (pure, no I/O). The Cloud Function is the source of truth; the React app only displays
 * what this returns. Rates are never hardcoded: they come from the configurable `taxRates` collection.
 *
 * Sign convention: invoices and debit notes add (+1), credit notes subtract (-1). Staff always type positive amounts.
 * Taxable sales = standard-rated + zero-rated. Exempt sales are reported separately and never attract output VAT.
 * Input VAT: only the amount staff record as ELIGIBLE counts (never assumed from the invoice VAT), then the optional
 * apportionment percentage is applied. Non-creditable input VAT is kept separate.
 * NOT an official IRD calculator: uncertain treatments are flagged for administrator review.
 */
const r2 = (n) => Math.round((Number(n) + Number.EPSILON) * 100) / 100;
const num = (v) => { const n = Number(v); return Number.isFinite(n) ? n : 0; };
const has = (v) => v !== null && v !== undefined && v !== '';
const SIGN = { invoice: 1, debitNote: 1, creditNote: -1 };

function ratesFor(rates, category, from, to) {
  return (rates || [])
    .filter((r) => r.category === category && r.effectiveFrom <= to && (!r.effectiveUntil || r.effectiveUntil >= from))
    .sort((a, b) => (a.effectiveFrom < b.effectiveFrom ? 1 : -1));
}
function pickRate(rates, category, start, end) {
  const m = ratesFor(rates, category, start, end);
  if (!m.length) return { rate: null, warning: `No ${category} VAT rate is configured for this period. Add one in Settings → Tax rules.` };
  const mixed = m.length > 1 || m[0].effectiveFrom > start || (m[0].effectiveUntil && m[0].effectiveUntil < end);
  return { rate: Number(m[0].rate), warning: mixed ? 'The VAT rate changes within this period. Verify the rate on each invoice date.' : null };
}
const rateOn = (rates, category, date) => {
  if (!date) return null;
  const m = ratesFor(rates, category, date, date);
  return m.length ? Number(m[0].rate) : null;
};

// amount + basis -> {taxable, vat}. A documented invoice VAT amount (if entered) wins over the rate-based figure.
function split(amount, basis, rate, documentedVat) {
  amount = Math.abs(num(amount));
  const rateBased = () => {
    if (!(rate > 0)) return { taxable: r2(amount), vat: 0 };
    if (basis === 'inclusive') { const vat = r2(amount - amount / (1 + rate / 100)); return { taxable: r2(amount - vat), vat }; }
    return { taxable: r2(amount), vat: r2((amount * rate) / 100) };
  };
  const rb = rateBased();
  if (!has(documentedVat)) return { ...rb, rateBasedVat: rb.vat, documented: false };
  const vat = r2(Math.abs(num(documentedVat)));
  return { taxable: basis === 'inclusive' ? r2(amount - vat) : r2(amount), vat, rateBasedVat: rb.vat, documented: true };
}

function calculate({ periodStart, periodEnd, rates = [], sales = [], purchases = [], adjustments = [], apportionmentPercent = 100, nilReturn = false }) {
  const issues = [];
  const add = (severity, message, review = false) => issues.push({ severity, message, review });
  const pr = pickRate(rates, 'standard', periodStart, periodEnd);
  if (pr.warning) add(pr.rate == null ? 'error' : 'warn', pr.warning, true);
  const periodRate = pr.rate ?? 0;
  const inPeriod = (d) => !d || (d >= periodStart && d <= periodEnd);
  const ref = (l, i, p) => l.invoiceNo || `${p} line ${i + 1}`;

  const T = { standardSales: 0, zeroRatedSales: 0, exemptSales: 0, outputVat: 0, salesCreditNotes: 0, salesDebitNotes: 0,
    salesCreditNoteVat: 0, salesDebitNoteVat: 0 };
  const salesLines = sales.map((l, i) => {
    const sign = SIGN[l.entryType] ?? 1;
    const cat = l.supplyCategory;
    const rate = cat === 'standard' ? (has(l.vatRate) ? num(l.vatRate) : (rateOn(rates, 'standard', l.date) ?? periodRate)) : 0;
    if (cat === 'standard' && (rate < 0 || rate > 100)) add('error', `Sales ${ref(l, i, 'sales')}: VAT rate must be between 0% and 100%.`);
    if (num(l.amount) < 0) add('error', `Sales ${ref(l, i, 'sales')}: enter amounts as positive numbers (use a credit note for reductions).`);
    if (!inPeriod(l.date)) add('warn', `Sales ${ref(l, i, 'sales')} is dated outside the tax period.`);
    if (cat !== 'standard' && num(l.invoiceVatAmount) > 0) add('warn', `Sales ${ref(l, i, 'sales')}: VAT amount ignored — ${cat === 'zero' ? 'zero-rated' : 'exempt'} supplies carry no output VAT.`);
    let s = split(l.amount, l.amountBasis, rate, cat === 'standard' ? l.invoiceVatAmount : null);
    if (cat !== 'standard') s = { ...s, vat: 0 };
    if (cat === 'standard' && s.documented && Math.abs(s.vat - s.rateBasedVat) > 1) add('warn', `Sales ${ref(l, i, 'sales')}: invoice VAT differs from the ${rate}% rate-based figure by Rs. ${r2(Math.abs(s.vat - s.rateBasedVat)).toFixed(2)}.`, true);
    const taxable = r2(s.taxable * sign), vat = r2(s.vat * sign);
    if (cat === 'standard') { T.standardSales += taxable; T.outputVat += vat; }
    else if (cat === 'zero') T.zeroRatedSales += taxable;
    else T.exemptSales += taxable;
    if (l.entryType === 'creditNote') { T.salesCreditNotes += s.taxable; T.salesCreditNoteVat += s.vat; }
    if (l.entryType === 'debitNote') { T.salesDebitNotes += s.taxable; T.salesDebitNoteVat += s.vat; }
    return { lineId: l.lineId, rate, taxable, vat, total: r2(taxable + vat) };
  });

  const P = { localTaxable: 0, importTaxable: 0, localVat: 0, importVat: 0, eligibleBeforeApportionment: 0, purchaseCreditNotes: 0, purchaseDebitNotes: 0 };
  const purchaseLines = purchases.map((l, i) => {
    const sign = SIGN[l.entryType] ?? 1;
    const rate = has(l.vatRate) ? num(l.vatRate) : (rateOn(rates, 'standard', l.date) ?? periodRate);
    if (rate < 0 || rate > 100) add('error', `Purchase ${ref(l, i, 'purchase')}: VAT rate must be between 0% and 100%.`);
    if (num(l.amount) < 0) add('error', `Purchase ${ref(l, i, 'purchase')}: enter amounts as positive numbers.`);
    if (!inPeriod(l.date)) add('warn', `Purchase ${ref(l, i, 'purchase')} is dated outside the tax period.`);
    const s = split(l.amount, l.amountBasis, rate, l.invoiceVatAmount);
    if (s.documented && rate > 0 && Math.abs(s.vat - s.rateBasedVat) > 1) add('warn', `Purchase ${ref(l, i, 'purchase')}: invoice VAT differs from the ${rate}% rate-based figure.`, true);
    const elig = Math.abs(num(l.eligibleInputVat));
    if (elig > s.vat + 0.005) add('error', `Purchase ${ref(l, i, 'purchase')}: eligible input VAT (Rs. ${elig.toFixed(2)}) exceeds the VAT on the invoice (Rs. ${s.vat.toFixed(2)}).`);
    const taxable = r2(s.taxable * sign), vat = r2(s.vat * sign), eligible = r2(elig * sign);
    if (l.kind === 'import') { P.importTaxable += taxable; P.importVat += vat; } else { P.localTaxable += taxable; P.localVat += vat; }
    P.eligibleBeforeApportionment += eligible;
    if (l.entryType === 'creditNote') P.purchaseCreditNotes += s.taxable;
    if (l.entryType === 'debitNote') P.purchaseDebitNotes += s.taxable;
    return { lineId: l.lineId, rate, taxable, vat, eligible, nonCreditable: r2(vat - eligible), total: r2(taxable + vat) };
  });

  const pct = num(apportionmentPercent);
  if (!(pct > 0 && pct <= 100)) add('error', 'Input VAT apportionment must be between 0.01% and 100%.');
  const usePct = pct > 0 && pct <= 100 ? pct : 100;
  if (usePct < 100) add('warn', `Input VAT apportionment of ${usePct}% applied — confirm the basis for the ratio.`, true);
  const eligibleInputVat = r2((P.eligibleBeforeApportionment * usePct) / 100);
  const totalInputVat = r2(P.localVat + P.importVat);

  let inc = 0, dec = 0;
  adjustments.forEach((a, i) => {
    if (!String(a.description || '').trim()) add('error', `Adjustment ${i + 1} needs a description.`);
    if (num(a.amount) < 0) add('error', `Adjustment ${i + 1}: enter a positive amount and choose increase/decrease.`);
    if (a.direction === 'decrease') dec += Math.abs(num(a.amount)); else inc += Math.abs(num(a.amount));
  });
  const netAdjustments = r2(inc - dec);
  const outputVat = r2(T.outputVat);
  const netVat = r2(outputVat + netAdjustments - eligibleInputVat);
  const position = netVat > 0 ? 'payable' : netVat < 0 ? 'credit' : 'nil';
  if (position === 'credit') add('warn', 'Credit position: eligibility for refund or carry-forward must be verified manually. It is not a guaranteed refund.', true);
  if (adjustments.length) add('warn', 'Adjustments entered — administrator should verify supporting documents.', true);
  if (!sales.length && !purchases.length && !adjustments.length && !nilReturn) add('error', 'No invoices entered. Tick “Nil return” if there were no transactions in this period.');

  const totals = {
    standardSales: r2(T.standardSales), zeroRatedSales: r2(T.zeroRatedSales), exemptSales: r2(T.exemptSales),
    totalTaxableSales: r2(T.standardSales + T.zeroRatedSales), outputVat,
    salesCreditNotes: r2(T.salesCreditNotes), salesDebitNotes: r2(T.salesDebitNotes),
    localPurchases: r2(P.localTaxable), importPurchases: r2(P.importTaxable), totalInputVat,
    eligibleInputVat, nonCreditableInputVat: r2(totalInputVat - eligibleInputVat),
    purchaseCreditNotes: r2(P.purchaseCreditNotes), purchaseDebitNotes: r2(P.purchaseDebitNotes),
    adjustmentsIncrease: r2(inc), adjustmentsDecrease: r2(dec), totalAdjustments: netAdjustments,
    netVat, position, applicableRate: pr.rate, apportionmentPercent: usePct,
  };
  const breakdown = [
    { label: 'Standard-rated taxable sales', value: totals.standardSales },
    { label: `Output VAT on standard-rated supplies${pr.rate != null ? ` (@ ${pr.rate}% period rate)` : ''}`, value: outputVat },
    { label: 'Other tax adjustments (increase − decrease)', value: netAdjustments },
    { label: 'VAT due before input credits', value: r2(outputVat + netAdjustments) },
    { label: `Less: eligible input VAT${usePct < 100 ? ` (after ${usePct}% apportionment)` : ''}`, value: -eligibleInputVat },
    { label: 'Net VAT position', value: netVat, strong: true },
    { label: 'Memo: zero-rated sales (no VAT)', value: totals.zeroRatedSales, memo: true },
    { label: 'Memo: exempt sales (excluded)', value: totals.exemptSales, memo: true },
    { label: 'Memo: non-creditable input VAT (kept separate)', value: totals.nonCreditableInputVat, memo: true },
  ];
  return { totals, lines: { sales: salesLines, purchases: purchaseLines }, breakdown, issues,
    hasErrors: issues.some((x) => x.severity === 'error'), needsAdminReview: issues.some((x) => x.review) };
}

module.exports = { calculate, pickRate, rateOn, split, r2 };
