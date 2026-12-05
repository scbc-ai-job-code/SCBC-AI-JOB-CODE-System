// REFERENCE ONLY: your portal already has a Firebase init file. Keep yours; it just needs to export { auth, db, storage }.
// All configuration comes from environment variables. Nothing secret is committed.
// Vite uses import.meta.env.VITE_*  |  Create React App: replace with process.env.REACT_APP_* (same names after the prefix).
import { getApp, getApps, initializeApp } from 'firebase/app';
import { connectAuthEmulator, getAuth } from 'firebase/auth';
import { connectFirestoreEmulator, getFirestore } from 'firebase/firestore';
import { connectStorageEmulator, getStorage } from 'firebase/storage';

const env = import.meta.env;
const config = {
  apiKey: env.VITE_FIREBASE_API_KEY,
  authDomain: env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: env.VITE_FIREBASE_APP_ID,
};

const missing = Object.entries(config).filter(([, v]) => !v).map(([k]) => k);
export const isFirebaseConfigured = missing.length === 0;

if (!isFirebaseConfigured && !env.DEV) {
  throw new Error(`Missing Firebase environment variables for: ${missing.join(', ')}. Copy .env.example to .env and fill it in.`);
}

let auth = null;
let db = null;
let storage = null;

if (isFirebaseConfigured) {
  const app = getApps().length ? getApp() : initializeApp(config);
  auth = getAuth(app);
  db = getFirestore(app);
  storage = getStorage(app);

  // Optional local Firebase Emulator Suite support for testing without a provisioned Cloud Storage bucket.
  if (env.VITE_USE_FIREBASE_EMULATORS === 'true' && !globalThis.__CRG_EMULATORS_CONNECTED__) {
    globalThis.__CRG_EMULATORS_CONNECTED__ = true;
    connectAuthEmulator(auth, 'http://127.0.0.1:9099', { disableWarnings: true });
    connectFirestoreEmulator(db, '127.0.0.1', 8080);
    connectStorageEmulator(storage, '127.0.0.1', 9199);
  }
} else if (env.DEV) {
  console.warn(`[CRG Dev] Missing Firebase env vars (${missing.join(', ')}). Running in local Dev Demo Mode until .env is configured.`);
}

export { auth, db, storage };
