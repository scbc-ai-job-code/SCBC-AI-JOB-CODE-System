import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { api, ACTOR_KEY } from '../services/api';

const Ctx = createContext(null);
export const useApp = () => useContext(Ctx);

export function AppProvider({ children }) {
  const [staff, setStaff] = useState([]);
  const [actorId, setActorIdState] = useState(localStorage.getItem(ACTOR_KEY) || '');
  const [unread, setUnread] = useState(0);
  const [toasts, setToasts] = useState([]);
  const [backendError, setBackendError] = useState('');

  const toast = useCallback((message, kind = 'ok') => {
    const id = Math.random();
    setToasts((t) => [...t, { id, message, kind }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), kind === 'err' ? 7000 : 3500);
  }, []);
  const setActorId = (id) => { localStorage.setItem(ACTOR_KEY, id); setActorIdState(id); };
  const loadStaff = useCallback(async () => {
    try {
      const { staff: list } = await api('listStaff');
      setStaff(list); setBackendError('');
      const cur = localStorage.getItem(ACTOR_KEY);
      if (!list.some((s) => s.id === cur && s.active !== false)) {
        const first = list.find((s) => s.active !== false);
        setActorId(first ? first.id : '');
      }
    } catch (e) { setBackendError(e.message); }
  }, []);
  const refreshUnread = useCallback(() => api('unreadCount').then((r) => setUnread(r.count)).catch(() => {}), []);

  useEffect(() => {
    loadStaff();
    api('ensureDefaults').then(() => api('scanDeadlines')).then(refreshUnread).catch(() => {});
    const t = setInterval(refreshUnread, 60000);
    return () => clearInterval(t);
  }, [loadStaff, refreshUnread]);

  const actor = staff.find((s) => s.id === actorId) || null;
  return (
    <Ctx.Provider value={{ staff, actor, actorId, setActorId, loadStaff, unread, refreshUnread, toast, backendError }}>
      {children}
      <div className="toasts noprint">{toasts.map((t) => <div key={t.id} className={`toast-i ${t.kind === 'err' ? 'err' : ''}`}>{t.message}</div>)}</div>
    </Ctx.Provider>
  );
}
