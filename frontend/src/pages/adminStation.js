import { useEffect, useState } from 'react';
import api from '../api';

const empty = { name: '', latitude: '', longitude: '', capacity: '' };

export default function AdminStations() {
  const [stations, setStations] = useState([]);
  const [form, setForm] = useState(empty);
  const [error, setError] = useState('');

  const load = async () => setStations(await api.get('/stations'));
  useEffect(() => { load(); }, []);

  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    try {
      await api.post('/stations', {
        name: form.name,
        latitude: Number(form.latitude),
        longitude: Number(form.longitude),
        capacity: Number(form.capacity),
      });
      setForm(empty);
      await load();
    } catch (err) {
      setError(err.status === 409 ? 'A station with this name already exists.' : err.message);
    }
  };

  return (
    <div>
      <h1>Stations</h1>
      <ul>
        {stations.map(s => (
          <li key={s.id}>{s.name} · {s.status} · {s.docked_bikes ?? s.bikes_count ?? 0}/{s.capacity}</li>
        ))}
      </ul>
      <h2>Add station</h2>
      <form onSubmit={submit}>
        <input placeholder="Name" value={form.name} onChange={set('name')} required />
        <input type="number" step="any" placeholder="Latitude" value={form.latitude} onChange={set('latitude')} required />
        <input type="number" step="any" placeholder="Longitude" value={form.longitude} onChange={set('longitude')} required />
        <input type="number" placeholder="Capacity" value={form.capacity} onChange={set('capacity')} required />
        <button type="submit">Add</button>
      </form>
      {error && <p role="alert" style={{ color: 'crimson' }}>{error}</p>}
    </div>
  );
}