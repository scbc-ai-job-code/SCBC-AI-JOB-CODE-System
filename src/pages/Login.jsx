import { useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

function formatAuthError(err) {
  const code = err?.code || '';
  if (code === 'auth/invalid-credential' || code === 'auth/wrong-password' || code === 'auth/user-not-found') {
    return 'Invalid email or password. Please check your credentials and try again.';
  }
  if (code === 'auth/too-many-requests') {
    return 'Too many failed sign-in attempts. Please wait a moment before retrying.';
  }
  if (code === 'auth/network-request-failed') {
    return 'Network error while connecting to Firebase Auth.';
  }
  return err?.message || 'Sign-in failed. Please try again.';
}

export default function Login() {
  const { user, login } = useAuth();
  const navigate = useNavigate();

  const [email, setEmail] = useState('admin@lpr.com');
  const [password, setPassword] = useState('123456');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (user) {
    return <Navigate to="/dashboard" replace />;
  }

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await login(email.trim(), password);
      navigate('/dashboard');
    } catch (err) {
      setError(formatAuthError(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center px-4 py-10">
      <div className="w-full max-w-md space-y-5">
        <div className="text-center space-y-2">
          <div
            className="w-12 h-12 rounded-2xl mx-auto flex items-center justify-center font-extrabold text-base"
            style={{
              background: 'linear-gradient(135deg, var(--gold), #CA8A04)',
              color: '#0B0F19',
            }}
          >
            LPR
          </div>
          <h1 className="text-2xl font-bold m-0" style={{ color: 'var(--text)' }}>
            Loan Purpose Report System
          </h1>
          <p className="text-sm m-0" style={{ color: 'var(--muted)' }}>
            Sign in with your officer email and password to continue.
          </p>
        </div>

        <div className="glass">
          <div className="flex items-center justify-between mb-5">
            <h2 className="text-lg font-semibold m-0">Officer Sign In</h2>
            <span className="badge ok">Firebase Auth</span>
          </div>

          {error && (
            <div
              className="mb-4 rounded-xl px-3.5 py-2.5 text-xs"
              style={{
                border: '1px solid rgba(248, 113, 113, 0.5)',
                background: 'rgba(248, 113, 113, 0.1)',
                color: 'var(--bad)',
              }}
            >
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit}>
            <div className="field">
              <label htmlFor="login-email">Email Address</label>
              <input
                id="login-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="admin@lpr.com"
              />
            </div>

            <div className="field">
              <div className="flex items-center justify-between">
                <label htmlFor="login-password">Password</label>
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="text-xs bg-transparent border-0 cursor-pointer font-medium"
                  style={{ color: 'var(--gold)' }}
                >
                  {showPassword ? 'Hide password' : 'Show password'}
                </button>
              </div>
              <input
                id="login-password"
                type={showPassword ? 'text' : 'password'}
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter password"
              />
            </div>

            <button
              type="submit"
              className="btn-gold w-full mt-2"
              disabled={submitting}
            >
              {submitting ? 'Signing In...' : 'Sign In'}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}