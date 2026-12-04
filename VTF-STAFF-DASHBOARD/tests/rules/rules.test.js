// Run with: npm run test:rules  (needs the Firestore + Storage emulators). Verifies browsers get NO direct access.
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const { initializeTestEnvironment, assertFails } = require('@firebase/rules-unit-testing');

let env;
test('setup', async () => {
  env = await initializeTestEnvironment({
    projectId: 'demo-vtf-rules',
    firestore: { rules: fs.readFileSync('firestore.rules', 'utf8'), host: '127.0.0.1', port: 8080 },
    storage: { rules: fs.readFileSync('storage.rules', 'utf8'), host: '127.0.0.1', port: 9199 },
  });
});
test('anonymous clients cannot read or write any Firestore collection', async () => {
  const db = env.unauthenticatedContext().firestore();
  for (const col of ['customers', 'vatFilings', 'salesInvoices', 'purchaseInvoices', 'filingDocuments', 'auditLogs', 'users', 'taxRates']) {
    await assertFails(db.collection(col).get());
    await assertFails(db.collection(col).doc('x').set({ a: 1 }));
  }
});
test('anonymous clients cannot read or write Storage', async () => {
  const st = env.unauthenticatedContext().storage();
  await assertFails(st.ref('filings/x/y.pdf').getDownloadURL());
  await assertFails(st.ref('filings/x/y.pdf').putString('hello'));
});
test('teardown', async () => { await env.cleanup(); });
