import { useEffect, useState } from 'react';
import { subscribeApplication, subscribeHistory } from '../services/crgService.js';

// Live single application + its status history.
export default function useCRGApplication(id) {
  const [state, setState] = useState({ app: undefined, history: [], loading: true, error: '' });
  useEffect(() => {
    setState({ app: undefined, history: [], loading: true, error: '' });
    const fail = (err) => setState((s) => ({ ...s, loading: false, error: err.code === 'permission-denied' ? 'You do not have access to this application.' : 'Could not load the application.' }));
    const offApp = subscribeApplication(id, (app) => setState((s) => ({ ...s, app, loading: false, error: '' })), fail);
    const offHistory = subscribeHistory(id, (history) => setState((s) => ({ ...s, history })), () => {});
    return () => { offApp(); offHistory(); };
  }, [id]);
  return state;
}
