import { useMemo } from 'react';
import { useAuth } from '../../../context/AuthContext.jsx';

// ADAPTER: maps the portal's existing useAuth() state into { uid, name, email, role }.
// Role must come from Firestore users/{uid}.role ('staff' | 'admin').
export default function useCRGUser() {
  const { user, role, profile, loading } = useAuth();

  return useMemo(() => {
    if (loading || !user) return null;
    const resolvedRole = profile?.active === false
      ? null
      : (role !== undefined ? role : (profile?.role ?? null));

    return {
      uid: user.uid,
      name: profile?.displayName || profile?.name || user.displayName || user.email || '',
      email: user.email || '',
      role: resolvedRole,
      ...(import.meta.env?.DEV && user.isDemo ? { isDemo: true } : {}),
    };
  }, [user, role, profile, loading]);
}
