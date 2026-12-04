const test = require('node:test');
const assert = require('node:assert/strict');
const { canTransition, EDITABLE } = require('../../functions/src/workflow');
const { validateCustomer } = require('../../functions/src/validate');

test('status workflow follows the specified path', () => {
  const path = ['draft', 'in_progress', 'ready_for_review', 'under_review', 'correction_required', 'resubmitted', 'under_review', 'completed'];
  for (let i = 0; i < path.length - 1; i++) assert.ok(canTransition(path[i], path[i + 1]), `${path[i]} -> ${path[i + 1]}`);
});
test('illegal transitions and locked states', () => {
  assert.ok(!canTransition('draft', 'completed')); assert.ok(!canTransition('ready_for_review', 'completed'));
  assert.ok(!canTransition('completed', 'draft')); assert.ok(!canTransition('completed', 'in_progress'));
});
test('only draft / in-progress / correction-required are editable', () => {
  assert.deepEqual(EDITABLE.sort(), ['correction_required', 'draft', 'in_progress']);
});
const ok = { name: 'Acme', tin: '123456789', vatNumber: '1234567890000', vatStatus: 'registered', businessType: 'Private Limited Company', taxPeriodType: 'monthly' };
test('customer validation', () => {
  assert.deepEqual(validateCustomer(ok), []);
  assert.ok(validateCustomer({ ...ok, tin: '' }).some((m) => /TIN is mandatory/.test(m)));
  assert.ok(validateCustomer({ ...ok, vatNumber: '' }).length);
  assert.ok(validateCustomer({ ...ok, phone: 'abc' }).length);
  assert.ok(validateCustomer({ ...ok, email: 'nope' }).length);
  assert.ok(validateCustomer({ ...ok, taxPeriodType: 'quarterly' }).length);
  assert.deepEqual(validateCustomer({ ...ok, vatStatus: 'not_registered', vatNumber: '' }), []);
});
