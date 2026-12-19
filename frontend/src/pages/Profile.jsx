import { useEffect, useState } from 'react';
import Page from '../components/Page.jsx';
import api, { errorMessage } from '../api/client.js';
import './Profile.css';

// Owner: Youssef.
// API: GET and PATCH /users/me (US-014, US-022), GET /users/me/stats (US-017)

// The five totals, in the order they are shown.
const STAT_CARDS = [
  { key: 'total_rides', label: 'Rides', show: (v) => String(v) },
  { key: 'total_km', label: 'Distance', show: (v) => `${Number(v).toFixed(2)} km` },
  { key: 'total_co2_saved_g', label: 'CO2 saved', show: (v) => `${Math.round(Number(v))} g` },
  { key: 'total_calories', label: 'Calories', show: (v) => `${Math.round(Number(v))} kcal` },
  { key: 'total_minutes', label: 'Minutes', show: (v) => String(v) },
];

// The API may send the date of birth as a date or a full timestamp: show a local date.
function showDate(value) {
  if (!value) return 'Not set';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? String(value) : date.toLocaleDateString();
}

export default function Profile() {
  const [user, setUser] = useState(null); // null = still loading
  const [stats, setStats] = useState(null);
  const [error, setError] = useState('');
  const [reload, setReload] = useState(0); // add 1 to load the page again

  // The edit form
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState('');
  const [saved, setSaved] = useState(false);

  useEffect(() => {
    let ignore = false; // a late answer must not update a page we already left
    Promise.all([api.get('/users/me'), api.get('/users/me/stats')])
      .then(([me, totals]) => {
        if (ignore) return;
        setUser(me.data);
        setStats(totals.data);
        setName(me.data.full_name ?? '');
        setPhone(me.data.phone ?? '');
      })
      .catch((err) => {
        if (!ignore) setError(errorMessage(err));
      });
    return () => {
      ignore = true;
    };
  }, [reload]);

  async function handleSubmit(event) {
    event.preventDefault();
    if (saving) return;
    const fullName = name.trim();
    const phoneText = phone.trim();
    setSaved(false);
    if (!fullName) return setSaveError('Please enter your name.');
    if (fullName.length > 100) return setSaveError('Your name can be at most 100 characters.');
    if (phoneText.length > 20) return setSaveError('Your phone number can be at most 20 characters.');

    setSaving(true);
    setSaveError('');
    try {
      // Only these two fields: the API refuses anything else. An empty phone is sent as null.
      const res = await api.patch('/users/me', {
        full_name: fullName,
        phone: phoneText === '' ? null : phoneText,
      });
      setUser((old) => ({ ...old, ...res.data }));
      setName(res.data.full_name ?? fullName);
      setPhone(res.data.phone ?? '');
      setSaved(true);
    } catch (err) {
      setSaveError(errorMessage(err)); // what was typed stays in the form
    } finally {
      setSaving(false);
    }
  }

    function retry() {
    setError('');
    setReload((n) => n + 1);
  }
  return (
    <Page title="Profile">
            {error && (
        <>
          <p className="alert alert-error" role="alert">{error}</p>
          <button type="button" className="btn btn-outline" onClick={retry}>Try again</button>
        </>
      )}
      {!error && !(user && stats) && <p>Loading…</p>}

      {user && stats && (
        <>
          <section aria-label="Your totals">
            <div className="profile-stats">
              {STAT_CARDS.map((card) => (
                <div className="card profile-stat" key={card.key}>
                  <strong className="profile-stat-value">{card.show(stats[card.key] ?? 0)}</strong>
                  <span className="profile-stat-label">{card.label}</span>
                </div>
              ))}
            </div>
            {Number(stats.total_rides) === 0 && (
              <p className="hint">No rides yet. Your totals will grow after your first ride.</p>
            )}
          </section>

          <section className="card">
            <h2>Your details</h2>
            <p><strong>Email:</strong> {user.email}</p>
            <p><strong>Date of birth:</strong> {showDate(user.date_of_birth)}</p>
            {user.is_university_member && <p><strong>Student discount active</strong></p>}
          </section>

          <form className="card" onSubmit={handleSubmit}>
            <h2>Edit profile</h2>
            <div className="field">
              <label htmlFor="profile-name">Full name</label>
              <input
                id="profile-name"
                type="text"
                value={name}
                maxLength={100}
                autoComplete="name"
                onChange={(e) => { setName(e.target.value); setSaved(false); }}
              />
            </div>
            <div className="field">
              <label htmlFor="profile-phone">Phone (optional)</label>
              <input
                id="profile-phone"
                type="tel"
                value={phone}
                maxLength={20}
                autoComplete="tel"
                onChange={(e) => { setPhone(e.target.value); setSaved(false); }}
              />
              <p className="hint">Leave it empty to remove your phone number.</p>
            </div>
            {saveError && <p className="alert alert-error" role="alert">{saveError}</p>}
            {saved && <p role="status">Profile saved.</p>}
            <button type="submit" className="btn" style={{ marginTop: '1rem' }} disabled={saving}>
              {saving ? 'Saving…' : 'Save changes'}
            </button>
          </form>
        </>
      )}
    </Page>
  );
}