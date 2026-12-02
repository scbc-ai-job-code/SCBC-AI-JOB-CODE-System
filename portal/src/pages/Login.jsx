import { useState } from 'react';
import { signInWithEmailAndPassword, sendPasswordResetEmail } from 'firebase/auth';
import { auth } from '../firebase.js';

export default function Login({ problem }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [msg, setMsg] = useState('');

  async function submit(e) {
    e.preventDefault();
    setMsg('');
    try {
      await signInWithEmailAndPassword(auth, email, password);
      if (window.location.hash === '#/login') window.location.hash = '/jobs';
    } catch (e) {
      setMsg('Email or password is wrong. (' + e.code + ')');
  
    }
  }
  async function reset() {
    if (!email) return setMsg('Type your email first.');
    await sendPasswordResetEmail(auth, email).catch(() => {});
    setMsg('If the account exists, a reset email has been sent.');
  }

  return (
    <form className="card narrow" onSubmit={submit}>
      <h2>Staff log in</h2>
      <label>Email<input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} /></label>
      <label>Password<input type="password" required value={password} onChange={(e) => setPassword(e.target.value)} /></label>
      <p className="err" role="alert">{msg || problem}</p>
      <button className="gold">Log in</button>
      <button type="button" className="link" onClick={reset}>Forgot password?</button>
    </form>
  );
}
