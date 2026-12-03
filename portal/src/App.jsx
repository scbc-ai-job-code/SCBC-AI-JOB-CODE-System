import { useEffect, useState } from 'react';
import { onAuthStateChanged, signOut } from 'firebase/auth';
import { doc, getDoc } from 'firebase/firestore';
import { auth, db } from './firebase.js';
import Home from './pages/Home.jsx';
import Dashboard from './pages/Dashboard.jsx';
import Jobs from './pages/Jobs.jsx';
import Clients from './pages/Clients.jsx';
import Registrations from './pages/Registrations.jsx';
import Staff from './pages/Staff.jsx';
import Sidebar from './components/Sidebar.jsx';
import { logActivity, getActivity } from './activity.js';
import DASH_BG from './dash-bg.jpg';
import { DASH_WAVE_LINES } from './dashWaveLines.js';

const route = () => window.location.hash.replace(/^#\/?/, '').split('/');

// Fixed positions so the particles are the same on every visit.
const PARTICLES = Array.from({ length: 18 }, (_, i) => ({
  left: (i * 37 + 11) % 100, top: (i * 53 + 7) % 100,
  size: 3 + (i % 4) * 3, dur: 14 + (i % 7), delay: -(i * 2.1), dx: ((i % 5) - 2) * 16,
}));

export default function App() {
  const [path, setPath] = useState(route());
  const [user, setUser] = useState(undefined); // undefined = still checking
  const [problem, setProblem] = useState('');
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => {
    const onHash = () => { setPath(route()); setMenuOpen(false); };
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  useEffect(() => onAuthStateChanged(auth, async (u) => {
    if (!u) return setUser(null);
    try {
      const snap = await getDoc(doc(db, 'users', u.uid));
      if (snap.exists() && snap.data().active) {
        setProblem('');
        return setUser({ uid: u.uid, ...snap.data() });
      }
      setProblem('This account has no access. Contact your administrator.');
    } catch {
      setProblem('Could not check your access. Try again.');
    }
    await signOut(auth);
  }), []);

  // Remember what the user did, for the Dashboard "Recent Activity" list.
  useEffect(() => {
    if (!user) return;
    try {
      if (!sessionStorage.getItem('mx-login-logged')) {
        logActivity(user.uid, 'login', 'Login Successful');
        sessionStorage.setItem('mx-login-logged', '1');
      }
    } catch { /* ignore */ }
    const [p, id] = path;
    if (p === 'jobs' && id) logActivity(user.uid, 'job', `Viewed Job Code: ${id}`);
    if (p === 'sop') logActivity(user.uid, 'sop', 'Accessed SOP Documents');
    if (p === 'clients') logActivity(user.uid, 'clients', 'Viewed Clients List');
  }, [user, path]);

  const [page = '', id] = path;
  if (user === undefined) return <p className="center">Loading...</p>;

  // Not logged in: full-screen login, no sidebar, no job codes
  if (!user) return <div className="auth-wrap"><Home user={null} problem={problem} /></div>;

  let view = <Dashboard user={user} />;
  if (page === 'jobs') view = <Jobs user={user} code={id} />;
  if (page === 'clients') view = <Clients user={user} />;
  if (page === 'crp') view = <Registrations user={user} id={id} />;
  if (page === 'staff' && user.role === 'admin') view = <Staff user={user} />;
  if (page === 'sop') view = <Soon title="SOP Access" />;
  if (page === 'reports') view = <Soon title="Reports" />;
  if (page === 'profile') view = <Profile user={user} />;

  const logout = () => {
    try { sessionStorage.removeItem('mx-login-logged'); } catch { /* ignore */ }
    return signOut(auth).then(() => { window.location.hash = '/'; });
  };
  const initials = (user.name || '?').split(/\s+/).map((w) => w[0]).slice(0, 2).join('').toUpperCase();
  const today = new Date().toDateString();
  const todayCount = getActivity(user.uid).filter((a) => new Date(a.ts).toDateString() === today).length;
  const goActivity = () => {
    const scroll = () => document.getElementById('recent-activity')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    if (page === '') scroll(); else { window.location.hash = '/'; setTimeout(scroll, 250); }
  };

  return (
    <div className="app">
      <div className="mx-bg app-bg" aria-hidden="true">
        <div className="dbg">
          <img src={DASH_BG} alt="" />
          <span className="phx-glow" />
          <span className="shine" />
          <svg className="dwave" viewBox="0 0 1390 941" preserveAspectRatio="none">
            {DASH_WAVE_LINES.map((d, i) => (
              <g key={i} style={{ '--dur': `${6 + (i * 1.7) % 5}s`, '--del': `${-((i * 2.3) % 7)}s` }}>
                <path className="wl0" d={d} pathLength="1000" />
                <path className="wl1" d={d} pathLength="1000" />
                <path className="wl2" d={d} pathLength="1000" />
                <path className="wl3" d={d} pathLength="1000" />
              </g>
            ))}
          </svg>
        </div>
        <i className="w1" /><i className="w2" />
        {PARTICLES.map((p, k) => (
          <b key={k} style={{ left: `${p.left}%`, top: `${p.top}%`, width: p.size, height: p.size, animationDuration: `${p.dur}s`, animationDelay: `${p.delay}s`, '--dx': `${p.dx}px` }} />
        ))}
      </div>
      <Sidebar user={user} page={page} code={id} open={menuOpen}
        onClose={() => setMenuOpen(false)} onLogout={logout} />
      <div className="main-col">
        <header className="topbar">
          <button className="menu-btn" onClick={() => setMenuOpen(true)} aria-label="Menu">&#9776;</button>
          <button className="bell" onClick={goActivity} aria-label="Recent activity">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9" /><path d="M13.7 21a2 2 0 0 1-3.4 0" /></svg>
            {todayCount > 0 && <b>{Math.min(todayCount, 9)}</b>}
          </button>
          <div className="topbar-user">
            <span className="avatar" aria-hidden="true">{initials}</span>
            <div className="who">
              <b>{user.name}</b>
              <span className="muted">{user.role === 'admin' ? 'Admin' : 'Staff Member'}</span>
            </div>
          </div>
        </header>
        <main>{view}</main>
        <footer>MATRIX · Authorised use only</footer>
      </div>
    </div>
  );
}

function Soon({ title }) {
  return <div className="panel"><h2>{title}</h2><p className="muted">Coming soon.</p></div>;
}

function Profile({ user }) {
  return <div className="panel"><h2>Profile</h2><p><b>{user.name}</b></p><p className="muted">{user.role}</p></div>;
}