import { useEffect, useState } from 'react';
import { onAuthStateChanged, signOut } from 'firebase/auth';
import { doc, getDoc } from 'firebase/firestore';
import { auth, db } from './firebase.js';
import Home from './pages/Home.jsx';
import Login from './pages/Login.jsx';
import Jobs from './pages/Jobs.jsx';
import Clients from './pages/Clients.jsx';
import Registrations from './pages/Registrations.jsx';
import Staff from './pages/Staff.jsx';

const route = () => window.location.hash.replace(/^#\/?/, '').split('/');

export default function App() {
  const [path, setPath] = useState(route());
  const [user, setUser] = useState(undefined); // undefined = still checking
  const [problem, setProblem] = useState('');

  useEffect(() => {
    const onHash = () => setPath(route());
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

  const [page = '', id] = path;
  if (user === undefined) return <p className="center">Loading...</p>;
  if (!user && page && page !== 'login') return <Shell user={user}><Login problem={problem} /></Shell>;

  let view = <Home user={user} />;
  if (page === 'login') view = user ? <Home user={user} /> : <Login problem={problem} />;
  if (user && page === 'jobs') view = <Jobs user={user} code={id} />;
  if (user && page === 'clients') view = <Clients user={user} />;
  if (user && page === 'crp') view = <Registrations user={user} id={id} />;
  if (user && page === 'staff' && user.role === 'admin') view = <Staff user={user} />;
  return <Shell user={user}>{view}</Shell>;
}

function Shell({ user, children }) {
  return (
    <>
      <header className="bar">
        <a className="brand" href="#/">S&amp;C <span>Staff Portal</span></a>
        <nav>
          {user && <>
            <a href="#/jobs">Job codes</a>
            <a href="#/clients">Clients</a>
            <a href="#/crp">Company registration</a>
            {user.role === 'admin' && <a href="#/staff">Staff</a>}
          </>}
        </nav>
        {user
          ? <div className="row"><span className="muted">{user.name}</span><button onClick={() => signOut(auth).then(() => { window.location.hash = '/'; })}>Log out</button></div>
          : <a className="btn gold" href="#/login">Staff Log in</a>}
      </header>
      <main>{children}</main>
      <footer>Authorised use only. S&amp;C Business Consultants (Pvt) Ltd</footer>
    </>
  );
}
