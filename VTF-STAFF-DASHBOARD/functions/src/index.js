'use strict';
const { onCall, HttpsError } = require('firebase-functions/v2/https');
const { onSchedule } = require('firebase-functions/v2/scheduler');
const { setGlobalOptions } = require('firebase-functions/v2');
const { handlers, scanDeadlines } = require('./handlers');

setGlobalOptions({ region: 'us-central1', maxInstances: 10, memory: '512MiB' });

// One callable entry point. The browser never touches Firestore/Storage directly (rules deny it);
// every request is validated here with the Admin SDK.
exports.api = onCall({ timeoutSeconds: 120 }, async (request) => {
  const data = request.data || {};
  const fn = handlers[data.action];
  if (typeof fn !== 'function') throw new HttpsError('invalid-argument', `Unknown action: ${data.action}`);
  try { return await fn(data); } catch (e) {
    if (e instanceof HttpsError) throw e;
    console.error(data.action, e);
    throw new HttpsError('internal', 'Unexpected server error. See the function logs.');
  }
});

exports.dailyDeadlineScan = onSchedule({ schedule: 'every day 06:00', timeZone: 'Asia/Colombo' }, async () => { await scanDeadlines(); });
