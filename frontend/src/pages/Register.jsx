import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import AuthCard from '../components/AuthCard.jsx';
import api, { errorMessage } from '../api/client.js';
import { homePath, useAuth } from '../context/AuthContext.jsx';

const MIN_AGE_YEARS = 15; // same rule as the API

// The latest birth date allowed, as YYYY-MM-DD for <input type="date" max>.
function latestBirthDate() {
  const date = new Date();
  date.setUTCFullYear(date.getUTCFullYear() - MIN_AGE_YEARS);
  return date.toISOString().slice(0, 10);
}

// Owner: Ayad. POST /api/auth/register (US-001, US-021)
// The browser checks the fields first (required, minLength, max); the API checks them again.
export default function Register() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState({
    full_name: '', email: '', phone: '', date_of_birth: '', password: '',
  });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  if (user) return <Navigate to={homePath(user)} replace />;

  // Each input's name is the name of the field in the API.
  const bind = (name) => ({
    name,
    value: form[name],
    onChange: (e) => setForm({ ...form, [name]: e.target.value }),
  });

  async function handleSubmit(event) {
    event.preventDefault();
    setError('');
    setBusy(true);
    const email = form.email.trim();
    const phone = form.phone.trim();
    try {
      await api.post('/auth/register', { ...form, email, phone: phone || undefined }); // phone is optional
      navigate('/login', { state: { email, created: true } });
    } catch (err) {
      setError(errorMessage(err));
      setBusy(false);
    }
  }

  return (
    <AuthCard title="Create account">
      {error && <p className="alert alert-error" role="alert">{error}</p>}
      <form onSubmit={handleSubmit}>
        <label className="field">
          Full name
          <input type="text" autoComplete="name" maxLength={100} required {...bind('full_name')} />
        </label>
        <label className="field">
          Email
          <input type="email" autoComplete="username" maxLength={255} required
            aria-describedby="email-hint" {...bind('email')} />
        </label>
        <p className="hint" id="email-hint">Use your @giu-uni.de email to get the student discount.</p>
        <label className="field">
          Phone (optional)
          <input type="tel" autoComplete="tel" maxLength={20} {...bind('phone')} />
        </label>
        <label className="field">
          Date of birth
          <input type="date" autoComplete="bday" max={latestBirthDate()} required
            aria-describedby="dob-hint" {...bind('date_of_birth')} />
        </label>
        <p className="hint" id="dob-hint">You must be at least {MIN_AGE_YEARS} years old to ride.</p>
        <label className="field">
          Password
          <input type="password" autoComplete="new-password" minLength={8} maxLength={72} required
            aria-describedby="password-hint" {...bind('password')} />
        </label>
        <p className="hint" id="password-hint">At least 8 characters.</p>
        <button type="submit" className="btn" disabled={busy}>
          {busy ? 'Creating account…' : 'Create account'}
        </button>
      </form>
      <p className="auth-switch">Already registered? <Link to="/login">Sign in</Link></p>
    </AuthCard>
  );
}
