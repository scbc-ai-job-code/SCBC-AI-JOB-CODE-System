const test = require('node:test');
const assert = require('node:assert/strict');
const { periodBounds, periodEndingIn, dueDate, daysBetween } = require('../../functions/src/periods');

test('monthly bounds incl. leap February', () => {
  assert.deepEqual([periodBounds('monthly', 2028, 2).start, periodBounds('monthly', 2028, 2).end], ['2028-02-01', '2028-02-29']);
  assert.equal(periodBounds('monthly', 2026, 12).end, '2026-12-31');
});
test('quarterly cycles', () => {
  assert.equal(periodBounds('quarterly', 2026, 1, 1).end, '2026-03-31');
  assert.equal(periodBounds('quarterly', 2026, 1, 2).start, '2026-02-01');
  assert.equal(periodBounds('quarterly', 2026, 4, 2).end, '2027-01-31');
  assert.equal(periodBounds('quarterly', 2026, 4, 3).end, '2027-02-28');
});
test('invalid periods', () => {
  assert.equal(periodBounds('monthly', 2026, 13), null); assert.equal(periodBounds('quarterly', 2026, 5, 1), null);
  assert.equal(periodBounds('monthly', 'not-a-year', 1), null);
  assert.equal(periodBounds('monthly', 2026, 1.5), null);
  assert.equal(periodBounds('quarterly', 2026, 1, 2.5), null);
});
test('filing due date: last day of following month (configurable)', () => {
  assert.equal(dueDate('2026-03-31'), '2026-04-30');
  assert.equal(dueDate('2026-12-31'), '2027-01-31');
  assert.equal(dueDate('2026-01-31'), '2026-02-28');
  assert.equal(dueDate('2026-03-31', { filingDueMonthsAfter: 1, filingDueDay: 20 }), '2026-04-20');
});
test('periodEndingIn maps customers to the period ending in a month', () => {
  assert.deepEqual(periodEndingIn({ taxPeriodType: 'monthly' }, 2026, 10), { periodType: 'monthly', year: 2026, period: 11, cycle: 1 });
  assert.equal(periodEndingIn({ taxPeriodType: 'quarterly', quarterCycle: 1 }, 2026, 10), null);
  assert.deepEqual(periodEndingIn({ taxPeriodType: 'quarterly', quarterCycle: 1 }, 2026, 11), { periodType: 'quarterly', year: 2026, period: 4, cycle: 1 });
  assert.deepEqual(periodEndingIn({ taxPeriodType: 'quarterly', quarterCycle: 2 }, 2027, 0), { periodType: 'quarterly', year: 2026, period: 4, cycle: 2 });
  assert.deepEqual(periodEndingIn({ taxPeriodType: 'quarterly', quarterCycle: 3 }, 2026, 10), { periodType: 'quarterly', year: 2026, period: 3, cycle: 3 });
});
test('days remaining', () => { assert.equal(daysBetween('2026-12-04', '2026-12-31'), 27); assert.equal(daysBetween('2026-12-04', '2026-12-01'), -3); });
