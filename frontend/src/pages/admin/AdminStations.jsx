import { useEffect, useState } from 'react';
import Page from '../../components/Page.jsx';
import api, { errorMessage } from '../../api/client.js';

// Owner: Youssef.
// API: GET and POST /stations (US-004, US-019)

const EMPTY_FORM = { name: '', latitude: '', longitude: '', capacity: '' };

// Checks what was typed and builds the body the API wants.
// The API refuses numbers sent as text such as "30.01", so they go through Number().
function readForm(form) {
  const name = form.name.trim();
  if (!name) return { problem: 'Please enter a station name.' };
  for (const key of ['latitude', 'longitude', 'capacity']) {
    if (form[key].trim() === '' || !Number.isFinite(Number(form[key]))) {
      return { problem: `Please enter a number for ${key}.` };
    }
  }
  const latitude = Number(form.latitude);
  const longitude = Number(form.longitude);
  const capacity = Number(form.capacity);
  if (latitude < -90 || latitude > 90) return { problem: 'Latitude must be between -90 and 90.' };
  if (longitude < -180 || longitude > 180) return { problem: 'Longitude must be between -180 and 180.' };
  if (!Number.isInteger(capacity) || capacity < 1) {
    return { problem: 'Capacity must be a whole number of at least 1.' };
  }
  return { body: { name, latitude, longitude, capacity } };
}

export default function AdminStations() {
  const [stations, setStations] = useState(null); // null = still loading
  const [error, setError] = useState('');
  const [reload, setReload] = useState(0); // add 1 to load the list again

  const [form, setForm] = useState(EMPTY_FORM);
  const [sending, setSending] = useState(false);
  const [formError, setFormError] = useState('');
  const [added, setAdded] = useState('');

  useEffect(() => {
    let ignore = false;
    api.get('/stations')
      .then((res) => {
        if (ignore) return;
        setStations(res.data);
        setError('');
      })
      .catch((err) => {
        if (!ignore) setError(errorMessage(err));
      });
    return () => {
      ignore = true;
    };
  }, [reload]);

  const change = (key) => (event) => {
    setForm((old) => ({ ...old, [key]: event.target.value }));
    setAdded('');
  };

  async function handleSubmit(event) {
    event.preventDefault();
    if (sending) return;
    setFormError('');
    setAdded('');
    const { body, problem } = readForm(form);
    if (problem) return setFormError(problem);

    setSending(true);
    try {
      await api.post('/stations', body);
      setForm(EMPTY_FORM);
      setAdded(`Station "${body.name}" added.`);
      setReload((n) => n + 1);
    } catch (err) {
      // A repeated name answers 409: show the message and keep what was typed.
      setFormError(errorMessage(err));
    } finally {
      setSending(false);
    }
  }

  return (
    <Page title="Stations">
      {error && (
        <>
          <p className="alert alert-error" role="alert">{error}</p>
          <button
            type="button"
            className="btn btn-outline"
            onClick={() => { setError(''); setReload((n) => n + 1); }}
          >
            Try again
          </button>
        </>
      )}
      {!error && !stations && <p>Loading…</p>}
      {stations?.length === 0 && <p>No stations yet. Add the first one below.</p>}
      {stations?.map((station) => (
        <div className="card" key={station.station_id}>
          <strong>{station.name}</strong>
          <p>Status: {station.status}</p>
          <p>{station.docked_bikes} of {station.capacity} bikes docked</p>
        </div>
      ))}

      <form className="card" onSubmit={handleSubmit}>
        <h2>Add a station</h2>
        <div className="field">
          <label htmlFor="station-name">Name</label>
          <input id="station-name" type="text" value={form.name} onChange={change('name')} />
        </div>
        <div className="field">
          <label htmlFor="station-lat">Latitude</label>
          <input id="station-lat" type="number" step="any" value={form.latitude} onChange={change('latitude')} />
        </div>
        <div className="field">
          <label htmlFor="station-lng">Longitude</label>
          <input id="station-lng" type="number" step="any" value={form.longitude} onChange={change('longitude')} />
        </div>
        <div className="field">
          <label htmlFor="station-capacity">Capacity</label>
          <input id="station-capacity" type="number" min="1" step="1" value={form.capacity} onChange={change('capacity')} />
        </div>
        {formError && <p className="alert alert-error" role="alert">{formError}</p>}
        {added && <p role="status">{added}</p>}
        <button type="submit" className="btn" disabled={sending}>
          {sending ? 'Adding…' : 'Add station'}
        </button>
      </form>
    </Page>
  );
}