// REFERENCE ONLY: use your portal's existing auth context. CRG needs just: { user, role, profile, loading }
// role comes from Firestore users/{uid}.role ('staff' | 'admin'). Staff/admin are created by you; there is no client login.
import { createContext, useContext, useEffect, useState } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import { doc, getDoc } from 'firebase/firestore';
import { auth, db, isFirebaseConfigured } from '../firebase';

const AuthContext = createContext({ user: null, role: null, profile: null, loading: true });

export function AuthProvider({ children }) {
  const [fbState, setFbState] = useState(() => ({
    user: null,
    role: null,
    profile: null,
    loading: Boolean(isFirebaseConfigured && auth && db),
  }));
  const [devUser, setDevUser] = useState(() => (import.meta.env.DEV ? globalThis.__CRG_DEV_AUTH__?.getUser?.() || null : null));

  useEffect(() => {
    if (!isFirebaseConfigured || !auth || !db) return undefined;
    return onAuthStateChanged(auth, async (user) => {
      if (!user) return setFbState({ user: null, role: null, profile: null, loading: false });
      try {
        const snap = await getDoc(doc(db, 'users', user.uid));
        const profile = snap.exists() ? snap.data() : null;
        const ok = profile && profile.active !== false && ['staff', 'admin'].includes(profile.role);
        setFbState({ user, role: ok ? profile.role : null, profile, loading: false });
      } catch {
        setFbState({ user, role: null, profile: null, loading: false });
      }
    });
  }, []);

  useEffect(() => {
    if (!import.meta.env.DEV) return undefined;
    const bridge = globalThis.__CRG_DEV_AUTH__;
    if (!bridge?.subscribe) return undefined;
    return bridge.subscribe((next) => setDevUser(next));
  }, []);

  // Production always uses strictly fbState. In DEV, if no Firebase user is signed in, dev-only demo access supplies a local preview user immediately so /crg opens directly to the Dashboard.
  if (import.meta.env.DEV) {
    globalThis.__CRG_FIREBASE_SIGNED_IN__ = Boolean(fbState.user);
  }
  const useDevDemo = import.meta.env.DEV && !fbState.user && Boolean(devUser);
  const value = useDevDemo
    ? {
        user: { uid: devUser.uid, email: devUser.email, displayName: devUser.displayName, isDemo: true },
        role: devUser.role,
        profile: { role: devUser.role, displayName: devUser.displayName, active: true },
        loading: false,
      }
    : fbState;

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export const useAuth = () => useContext(AuthContext);
