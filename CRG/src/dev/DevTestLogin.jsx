// REFERENCE DEV HARNESS ONLY: temporary sign-in page for standalone local testing.
// Your Unified Portal already provides authentication — do NOT copy this file into the Unified Portal.
import { useState } from 'react';
import { signInWithEmailAndPassword } from 'firebase/auth';
import { Navigate, useNavigate } from 'react-router-dom';
import { auth } from '../firebase.js';
import { useAuth } from '../context/AuthContext.jsx';

export default function DevTestLogin() {
  const navigate = useNavigate();
  const { user, loading } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  if (!loading && user) return <Navigate to="/crg" replace />;

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      await signInWithEmailAndPassword(auth, email.trim(), password);
      navigate('/crg', { replace: true });
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="container d-flex justify-content-center align-items-center min-vh-100">
      <div className="card shadow-sm p-4" style={{ width: '100%', maxWidth: '420px' }}>
        <h4 className="mb-1">CRG Dev Sign In</h4>
        <p className="text-muted small mb-3">Local test authentication (Unified Portal provides its own login)</p>

        <form onSubmit={handleSubmit}>
          <div className="mb-3">
            <label htmlFor="devEmail" className="form-label">Email</label>
            <input id="devEmail" type="email" className="form-control" value={email} onChange={(e) => setEmail(e.target.value)} required />
          </div>
          <div className="mb-3">
            <label htmlFor="devPassword" className="form-label">Password</label>
            <input id="devPassword" type="password" className="form-control" value={password} onChange={(e) => setPassword(e.target.value)} required />
          </div>
          {error && <div className="alert alert-danger py-2">{error}</div>}
          <button type="submit" className="btn btn-primary w-100" disabled={busy}>
            {busy ? 'Signing in...' : 'Sign In'}
          </button>
        </form>
      </div>
    </div>
  );
}
