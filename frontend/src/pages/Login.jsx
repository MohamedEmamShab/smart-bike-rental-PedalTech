import { useState } from 'react';
import { Link, Navigate, useLocation } from 'react-router-dom';
import AuthCard from '../components/AuthCard.jsx';
import { errorMessage } from '../api/client.js';
import { homePath, useAuth } from '../context/AuthContext.jsx';

// Owner: Ayad. POST /api/auth/login (US-001, US-021)
export default function Login() {
  const { user, notice, login } = useAuth();
  const { state } = useLocation(); // { from } from ProtectedRoute, { email, created } from Register
  const [email, setEmail] = useState(state?.email ?? '');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  // Runs after a successful login, and for a logged-in user who opens /login.
  if (user) {
    // Go back to the page that was asked for. Not /stations for an admin: that is usually
    // left over from a rider who logged out on this device.
    const from = state?.from;
    const goBack = from && !(user.role === 'admin' && from.pathname === '/stations');
    return <Navigate to={goBack ? from : homePath(user)} replace />;
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setError('');
    setBusy(true);
    try {
      await login(email.trim(), password);
    } catch (err) {
      setError(errorMessage(err));
      setBusy(false);
    }
  }

  const info = state?.created ? 'Account created. Sign in to start riding.' : notice;
  return (
    <AuthCard title="Sign in">
      {error && <p className="alert alert-error" role="alert">{error}</p>}
      {!error && info && <p className="alert" role="status">{info}</p>}
      <form onSubmit={handleSubmit}>
        <label className="field">
          Email
          <input type="email" autoComplete="username" required
            value={email} onChange={(e) => setEmail(e.target.value)} />
        </label>
        <label className="field">
          Password
          <input type="password" autoComplete="current-password" required
            value={password} onChange={(e) => setPassword(e.target.value)} />
        </label>
        <button type="submit" className="btn" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button>
      </form>
      <p className="auth-switch">New here? <Link to="/register">Create account</Link></p>
    </AuthCard>
  );
}
