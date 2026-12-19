import { useEffect, useState } from 'react';
import Page from '../../components/Page.jsx';
import api, { errorMessage } from '../../api/client.js';
import './AdminBikes.css';

// Owner: Ahmed Aser.
// API: GET and POST /bikes, PATCH /bikes/:id/status, GET /stations for the station names (US-019, US-030)
// The QR image (qr_data_url) is only in the POST answer, so it is shown right after adding a bike.

const STATUSES = ['available', 'rented', 'maintenance', 'broken', 'stolen'];

export default function AdminBikes() {
  // Bike list
  const [bikes, setBikes] = useState(null); // null = still loading
  const [filter, setFilter] = useState('');
  const [error, setError] = useState('');
  const [reload, setReload] = useState(0);

  // Stations, for the add form and to show names instead of numbers
  const [stations, setStations] = useState([]);

  // Add form
  const [stationId, setStationId] = useState('');
  const [lockDeviceId, setLockDeviceId] = useState('');
  const [adding, setAdding] = useState(false);
  const [addError, setAddError] = useState('');
  const [newBike, setNewBike] = useState(null);

  // Status changes: which bike is being saved, and the last error
  const [savingId, setSavingId] = useState(null);
  const [statusError, setStatusError] = useState('');

  useEffect(() => {
    let active = true;
    setBikes(null);
    setError('');
    api.get('/bikes', filter ? { params: { status: filter } } : undefined)
      .then(({ data }) => { if (active) setBikes(data); })
      .catch((err) => { if (active) setError(errorMessage(err)); });
    return () => { active = false; };
  }, [filter, reload]);

  // Reloaded with the list, so the docked counts in the form stay correct after adding a bike.
  useEffect(() => {
    let active = true;
    api.get('/stations')
      .then(({ data }) => { if (active) setStations(data); })
      .catch(() => {}); // the list above already shows an error if the API is down
    return () => { active = false; };
  }, [reload]);

  const stationName = (id) => stations.find((station) => station.station_id === id)?.name ?? `Station ${id}`;
  const isFull = (station) => station.docked_bikes >= station.capacity;
  const openStations = stations.filter((station) => station.status === 'active');

  async function addBike(event) {
    event.preventDefault();
    setAdding(true);
    setAddError('');
    setNewBike(null);
    const body = { station_id: Number(stationId) };
    if (lockDeviceId.trim()) body.lock_device_id = lockDeviceId.trim(); // left out when empty
    try {
      const { data } = await api.post('/bikes', body);
      setNewBike(data);
      setStationId('');
      setLockDeviceId('');
      setReload((count) => count + 1);
    } catch (err) {
      setAddError(errorMessage(err)); // keep what was typed
    } finally {
      setAdding(false);
    }
  }

  async function changeStatus(bike, status) {
    setSavingId(bike.bike_id);
    setStatusError('');
    try {
      await api.patch(`/bikes/${bike.bike_id}/status`, { status });
      setReload((count) => count + 1);
    } catch (err) {
      setStatusError(`Bike ${bike.bike_id}: ${errorMessage(err)}`); // e.g. 409 while rented
    } finally {
      setSavingId(null);
    }
  }

  return (
    <Page title="Bikes">
      <form className="card" onSubmit={addBike}>
        <h2 className="admin-bikes-heading">Add a bike</h2>
        <label className="field">
          Station
          <select value={stationId} onChange={(e) => setStationId(e.target.value)} required>
            <option value="">Choose a station</option>
            {openStations.map((station) => (
              <option key={station.station_id} value={station.station_id} disabled={isFull(station)}>
                {station.name} ({station.docked_bikes} of {station.capacity} docked{isFull(station) ? ', full' : ''})
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          Lock device ID (optional)
          <input value={lockDeviceId} onChange={(e) => setLockDeviceId(e.target.value)} maxLength={50} />
        </label>
        {addError && <p className="alert alert-error admin-bikes-gap" role="alert">{addError}</p>}
        <button type="submit" className="btn admin-bikes-gap" disabled={adding}>
          {adding ? 'Adding…' : 'Add bike'}
        </button>
      </form>

      {newBike && (
        <section className="card admin-qr" aria-labelledby="new-bike-heading">
          <h2 id="new-bike-heading" className="admin-bikes-heading">Bike {newBike.bike_id} added</h2>
          <p className="hint no-print">Print this QR code now and stick it on the bike: it is only shown once.</p>
          <img src={newBike.qr_data_url} alt={`QR code for bike ${newBike.bike_id}`} width="200" height="200" />
          <p>Bike {newBike.bike_id} · {stationName(newBike.station_id)}</p>
          <p className="hint">Code: <code>{newBike.qr_code}</code></p>
          <div className="admin-bikes-actions no-print">
            <button type="button" className="btn" onClick={() => window.print()}>Print QR code</button>
            <button type="button" className="btn btn-outline" onClick={() => setNewBike(null)}>Done</button>
          </div>
        </section>
      )}

      <label className="field">
        Filter by status
        <select value={filter} onChange={(e) => setFilter(e.target.value)}>
          <option value="">All statuses</option>
          {STATUSES.map((status) => <option key={status} value={status}>{status}</option>)}
        </select>
      </label>

      {statusError && <p className="alert alert-error" role="alert">{statusError}</p>}
      {error && (
        <div>
          <p className="alert alert-error" role="alert">{error}</p>
          <button type="button" className="btn btn-outline admin-bikes-gap"
            onClick={() => setReload((count) => count + 1)}>
            Try again
          </button>
        </div>
      )}
      {!error && !bikes && <p role="status">Loading bikes…</p>}
      {!error && bikes?.length === 0 && (
        <p className="card">{filter ? `No bikes with status "${filter}".` : 'No bikes yet. Add one above.'}</p>
      )}
      {!error && bikes?.map((bike) => (
        <article className="card" key={bike.bike_id}>
          <div className="admin-bikes-row">
            <h2 className="admin-bikes-heading">Bike {bike.bike_id}</h2>
            <span className="admin-bikes-status">{bike.status}</span>
          </div>
          <p className="hint">{bike.station_id != null ? stationName(bike.station_id) : 'Not at a station'}</p>
          {bike.status === 'rented' ? (
            <p className="hint">On a ride: its status can't be changed now.</p>
          ) : (
            <div className="admin-bikes-actions">
              {bike.status !== 'maintenance' && (
                <button type="button" className="btn btn-outline" disabled={savingId === bike.bike_id}
                  onClick={() => changeStatus(bike, 'maintenance')}>
                  Set to maintenance
                </button>
              )}
              {bike.status !== 'available' && (
                <button type="button" className="btn btn-outline" disabled={savingId === bike.bike_id}
                  onClick={() => changeStatus(bike, 'available')}>
                  Set available
                </button>
              )}
            </div>
          )}
        </article>
      ))}
    </Page>
  );
}
