import { initializeApp, deleteApp } from 'firebase/app';
import { getAuth, createUserWithEmailAndPassword, sendPasswordResetEmail, signOut } from 'firebase/auth';
import { getFirestore, doc, setDoc } from 'firebase/firestore';
import { getStorage } from 'firebase/storage';

const config = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
};

const app = initializeApp(config);
export const auth = getAuth(app);
export const db = getFirestore(app);
export const storage = getStorage(app);

// A second app instance lets an admin create a staff login without being signed out.
export async function createStaff({ name, email, role }) {
  const second = initializeApp(config, 'staff-' + Date.now());
  try {
    const a = getAuth(second);
    const temp = crypto.randomUUID() + 'Aa1!';
    const { user } = await createUserWithEmailAndPassword(a, email, temp);
    await setDoc(doc(db, 'users', user.uid), { name, email, role, active: true });
    await sendPasswordResetEmail(auth, email);
    await signOut(a);
  } finally {
    await deleteApp(second);
  }
}
