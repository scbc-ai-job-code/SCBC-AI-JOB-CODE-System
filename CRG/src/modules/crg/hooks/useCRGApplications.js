import { useEffect, useState } from 'react';
import { subscribeApplications } from '../services/crgService.js';

// Live list. Staff get only their own applications; admins get all (enforced by the query AND the rules).
export default function useCRGApplications(user) {
  const [state, setState] = useState({ apps: [], loading: true, error: '' });
  useEffect(() => {
    if (!user?.role) return undefined;
    setState((s) => ({ ...s, loading: true, error: '' }));
    return subscribeApplications(
      user,
      (apps) => setState({ apps, loading: false, error: '' }),
      (err) => setState({ apps: [], loading: false, error: err.code === 'permission-denied' ? 'You do not have permission to view these applications.' : 'Could not load applications.' }),
    );
  }, [user?.uid, user?.role]); // eslint-disable-line react-hooks/exhaustive-deps
  return state;
}
