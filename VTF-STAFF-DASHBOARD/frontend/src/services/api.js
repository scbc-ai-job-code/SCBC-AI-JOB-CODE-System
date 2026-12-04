import { httpsCallable } from 'firebase/functions';
import { functions } from './firebase';

// All data access goes through ONE Cloud Function ("api"). The browser has no direct Firestore/Storage access.
const callable = httpsCallable(functions, 'api', { timeout: 120000 });
export const ACTOR_KEY = 'vtf.actorId'; // UI preference only: which staff member's name is stamped on edits (not a login)

export async function api(action, data = {}) {
  try {
    const res = await callable({ action, actorId: localStorage.getItem(ACTOR_KEY) || '', ...data });
    return res.data;
  } catch (e) {
    const m = String(e?.message || 'Request failed');
    throw new Error(/internal|unavailable|Failed to fetch|NetworkError/i.test(m) && !/Unexpected server/.test(m)
      ? 'Cannot reach the backend. Check Firebase setup / emulators (see SETUP_GUIDE.md). ' + m : m);
  }
}
