
import { doc, runTransaction } from 'firebase/firestore';
import {
  db,
  isFirebaseConfigured,
  ensureAnonymousAuth,
} from '../services/firebase';

const COUNTER_KEY = 'lpr_system_client_counter_v1';

export function previewNextClientId() {
  const current = Number(localStorage.getItem(COUNTER_KEY) || '1000');
  return `LPR-${current + 1}`;
}

export async function generateClientId() {
  if (!isFirebaseConfigured) {
    const current = Number(localStorage.getItem(COUNTER_KEY) || '1000');
    const next = current + 1;
    localStorage.setItem(COUNTER_KEY, String(next));
    return `LPR-${next}`;
  }

  try {
    // Sign in anonymously before accessing Firestore
    await ensureAnonymousAuth();

    const counterRef = doc(db, 'counters', 'clients');

    const nextNumber = await runTransaction(db, async (transaction) => {
      const snap = await transaction.get(counterRef);
      const current = snap.exists()
        ? Number(snap.data().lastNumber || 1000)
        : 1000;

      const next = current + 1;

      transaction.set(
        counterRef,
        { lastNumber: next },
        { merge: true }
      );

      return next;
    });

    return `LPR-${nextNumber}`;
  } catch (err) {
    console.error('Client ID generation error:', err);

    throw new Error(
      `Failed to generate client ID: ${err?.message || 'Unknown Firestore error'}`
    );
  }
}
