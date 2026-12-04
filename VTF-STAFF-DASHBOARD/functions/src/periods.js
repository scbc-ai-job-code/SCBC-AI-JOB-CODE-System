'use strict';
// Pure date helpers for VAT taxable periods. All dates are ISO strings (YYYY-MM-DD), no timezone drift.
const pad = (n) => String(n).padStart(2, '0');
const iso = (y, m0, d) => {
  const dt = new Date(Date.UTC(y, m0, d));
  return `${dt.getUTCFullYear()}-${pad(dt.getUTCMonth() + 1)}-${pad(dt.getUTCDate())}`;
};
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

// Monthly: period = 1..12. Quarterly: period = 1..4, cycle = 1|2|3 (first month of the customer's quarter cycle:
// 1 = Jan/Apr/Jul/Oct, 2 = Feb/May/Aug/Nov, 3 = Mar/Jun/Sep/Dec). "year" is the year the period STARTS in.
function periodBounds(type, year, period, cycle = 1) {
  year = Number(year); period = Number(period); cycle = Number(cycle);
  if (!Number.isInteger(year) || year < 100 || year > 9999) return null;
  if (type === 'monthly') {
    if (!Number.isInteger(period) || !(period >= 1 && period <= 12)) return null;
    return { start: iso(year, period - 1, 1), end: iso(year, period, 0), key: `${year}-M${pad(period)}`, label: `${MON[period - 1]} ${year}` };
  }
  if (type === 'quarterly') {
    if (!Number.isInteger(period) || !(period >= 1 && period <= 4) || ![1, 2, 3].includes(cycle)) return null;
    const sm0 = cycle - 1 + 3 * (period - 1);
    const em = sm0 + 2;
    return {
      start: iso(year, sm0, 1), end: iso(year, sm0 + 3, 0), key: `${year}-Q${period}-C${cycle}`,
      label: `Q${period} (${MON[sm0 % 12]} ${year + Math.floor(sm0 / 12)} – ${MON[em % 12]} ${year + Math.floor(em / 12)})`,
    };
  }
  return null;
}

// The taxable period of a customer that ENDS in the given calendar month (month0 = 0..11), or null.
function periodEndingIn(customer, year, month0) {
  const type = customer.taxPeriodType === 'quarterly' ? 'quarterly' : 'monthly';
  if (type === 'monthly') return { periodType: 'monthly', year, period: month0 + 1, cycle: 1 };
  const cycle = Number(customer.quarterCycle) || 1;
  const start = year * 12 + month0 - 2;
  const sy = Math.floor(start / 12);
  const sm0 = ((start % 12) + 12) % 12;
  if ((((sm0 - (cycle - 1)) % 3) + 3) % 3 !== 0) return null;
  const q = ((sm0 - (cycle - 1) + 12) % 12) / 3 + 1;
  return { periodType: 'quarterly', year: sy, period: q, cycle };
}

// Configurable rule: filing due = `filingDueDay` of the month `filingDueMonthsAfter` after period end (0 = last day).
function dueDate(endIso, rules = {}) {
  const m = rules.filingDueMonthsAfter ?? 1;
  const d = rules.filingDueDay ?? 0;
  const [y, mo] = endIso.split('-').map(Number);
  return d === 0 ? iso(y, mo - 1 + m + 1, 0) : iso(y, mo - 1 + m, d);
}
const daysBetween = (fromIso, toIso) => Math.round((Date.parse(toIso) - Date.parse(fromIso)) / 86400000);

module.exports = { periodBounds, periodEndingIn, dueDate, daysBetween, iso, MON };
