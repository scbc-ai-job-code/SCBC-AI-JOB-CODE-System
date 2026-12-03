import { useState } from 'react';
import { signInWithEmailAndPassword, sendPasswordResetEmail } from 'firebase/auth';
import { auth } from '../firebase.js';

const Icon = ({ d }) => (
  <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{d}</svg>
);

export default function LoginCard({ problem }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(e) {
    e.preventDefault();
    setMsg('');
    setBusy(true);
    try {
      await signInWithEmailAndPassword(auth, email, password);
      window.location.hash = '/';
    } catch {
      setMsg('Email or password is wrong.');
    }
    setBusy(false);
  }
  async function reset() {
    if (!email) return setMsg('Type your email first.');
    await sendPasswordResetEmail(auth, email).catch(() => {});
    setMsg('If the account exists, a reset email has been sent.');
  }

  return (
    <form className="mx-card mx-login" onSubmit={submit}>
      <h2>Login to Matrix</h2>
      <p className="mx-sub">Access your account securely</p>
      <label className="mx-field">
        <span className="sr">Email</span>
        <Icon d={<><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" /><circle cx="12" cy="7" r="4" /></>} />
        <input id="mx-email" type="email" required autoComplete="username" placeholder="Email" value={email} onChange={(e) => setEmail(e.target.value)} />
      </label>
      <label className="mx-field">
        <span className="sr">Password</span>
        <Icon d={<><rect x="3" y="11" width="18" height="11" rx="2" /><path d="M7 11V7a5 5 0 0 1 10 0v4" /></>} />
        <input type={show ? 'text' : 'password'} required autoComplete="current-password" placeholder="Password" value={password} onChange={(e) => setPassword(e.target.value)} />
        <button type="button" className="mx-eye" aria-label={show ? 'Hide password' : 'Show password'} onClick={() => setShow(!show)}>
          <Icon d={!show
            ? <><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24" /><path d="M1 1l22 22" /></>
            : <><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" /><circle cx="12" cy="12" r="3" /></>} />
        </button>
      </label>
      <p className="mx-err" role="alert">{msg || problem}</p>
      <button className="mx-submit" disabled={busy}>{busy ? 'Please wait...' : 'Login'}
        <span className="mx-arrow"><Icon d={<><path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4" /><path d="M10 17l5-5-5-5" /><path d="M15 12H3" /></>} /></span>
      </button>
      <button type="button" className="mx-forgot" onClick={reset}>Forgot password?</button>
    </form>
  );
}