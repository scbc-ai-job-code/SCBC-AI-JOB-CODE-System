process.env.GCLOUD_PROJECT = process.env.GCLOUD_PROJECT || 'demo-vtf';
const test = require('node:test');
const assert = require('node:assert/strict');
const { handlers } = require('../../functions/src/handlers');

test('getFiling rejects missing and invalid IDs before accessing Firestore', async () => {
  for (const id of [undefined, null, '', '   ', 123, 'bad/id']) {
    await assert.rejects(
      handlers.getFiling({ id }),
      (error) => error.code === 'invalid-argument' && error.message === 'A valid filing ID is required.',
    );
  }
});
