import { lazy, Suspense, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import Page from '../components/Page.jsx';
import api, { errorMessage } from '../api/client.js';
import './Ride.css';

const RideMap = lazy(() => import('./RideMap.jsx'));

function formatDuration(seconds) {
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const remainingSeconds = seconds % 60;
  return [hours, minutes, remainingSeconds].map((value) => String(value).padStart(2, '0')).join(':');
}

function Summary({ ride }) {
  const metrics = [
    ['Distance', `${Number(ride.distance_km ?? 0).toFixed(2)} km`],
    ['CO₂ saved', `${Number(ride.co2_saved_g ?? 0).toFixed(0)} g`],
    ['Calories burned', `${Number(ride.calories_burned ?? 0).toFixed(0)} kcal`],
    ['Ride time', `${ride.minutes ?? 0} min`],
    ['Total cost', `EGP ${Number(ride.total_cost ?? 0).toFixed(2)}`],
  ];

  return (
    <section aria-labelledby="ride-summary-title">
      <h2 id="ride-summary-title" className="ride-section-title">Ride summary</h2>
      <div className="ride-summary-grid">
        {metrics.map(([label, value]) => (
          <div className="card ride-metric" key={label}>
            <p className="hint">{label}</p>
            <strong>{value}</strong>
          </div>
        ))}
      </div>
      {Number(ride.outstanding_amount ?? 0) > 0 && (
        <p className="alert" role="status">
          Still to pay: EGP {Number(ride.outstanding_amount).toFixed(2)}
        </p>
      )}
      <Link className="btn btn-outline ride-back-link" to="/stations">Back to stations</Link>
    </section>
  );
}

// Owner: Ahmed Aser.
// API: GET /rentals/history, GET /bikes/:id/location, POST /rentals/:id/end
export default function Ride() {
  const [ride, setRide] = useState(null);
  const [summary, setSummary] = useState(null);
  const [historyLoading, setHistoryLoading] = useState(true);
  const [historyError, setHistoryError] = useState('');
  const [historyReload, setHistoryReload] = useState(0);
  const [now, setNow] = useState(Date.now());
  const [location, setLocation] = useState(null);
  const [locationStale, setLocationStale] = useState(false);
  const [stations, setStations] = useState(null);
  const [stationsError, setStationsError] = useState('');
  const [stationsReload, setStationsReload] = useState(0);
  const [endStationId, setEndStationId] = useState('');
  const [ending, setEnding] = useState(false);
  const [endError, setEndError] = useState('');

  useEffect(() => {
    let active = true;
    setHistoryLoading(true);
    setHistoryError('');

    api.get('/rentals/history')
      .then(({ data }) => {
        if (!active) return;
        setRide(data.find((rental) => rental.status === 'active') ?? null);
      })
      .catch((err) => {
        if (active) setHistoryError(errorMessage(err));
      })
      .finally(() => {
        if (active) setHistoryLoading(false);
      });

    return () => {
      active = false;
    };
  }, [historyReload]);

  useEffect(() => {
    if (!ride || summary) return undefined;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [ride, summary]);

  useEffect(() => {
    if (!ride || summary) return undefined;
    let active = true;
    let loading = false;

    const refreshLocation = async () => {
      if (loading) return;
      loading = true;
      try {
        const { data } = await api.get(`/bikes/${ride.bike_id}/location`);
        if (!active) return;
        if (data.lat == null || data.lng == null) {
          setLocation(null);
        } else {
          const lat = Number(data.lat);
          const lng = Number(data.lng);
          setLocation(
            Number.isFinite(lat) && lat >= -90 && lat <= 90
              && Number.isFinite(lng) && lng >= -180 && lng <= 180
              ? { lat, lng }
              : null,
          );
        }
        setLocationStale(false);
      } catch {
        if (active) setLocationStale(true);
      } finally {
        loading = false;
      }
    };

    refreshLocation();
    const timer = setInterval(refreshLocation, 5000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [ride, summary]);

  useEffect(() => {
    if (!ride || summary) return undefined;
    let active = true;
    setStations(null);
    setStationsError('');

    api.get('/stations')
      .then(({ data }) => {
        if (!active) return;
        setStations(data.filter((station) => (
          station.status === 'active'
          && Number(station.docked_bikes) < Number(station.capacity)
        )));
      })
      .catch((err) => {
        if (active) setStationsError(errorMessage(err));
      });

    return () => {
      active = false;
    };
  }, [ride, summary, stationsReload]);

  async function endRide(event) {
    event.preventDefault();
    if (!ride || !endStationId || ending) return;

    setEnding(true);
    setEndError('');
    try {
      const { data } = await api.post(`/rentals/${ride.rental_id}/end`, {
        end_station_id: Number(endStationId),
      });
      setSummary(data);
      setRide(null);
    } catch (err) {
      setEndError(errorMessage(err));
    } finally {
      setEnding(false);
    }
  }

  if (summary) {
    return (
      <Page title="Ride complete">
        <Summary ride={summary} />
      </Page>
    );
  }

  return (
    <Page title="Active ride">
      {historyError && (
        <div>
          <p className="alert alert-error" role="alert">{historyError}</p>
          <button type="button" className="btn btn-outline" onClick={() => setHistoryReload((count) => count + 1)}>
            Try again
          </button>
        </div>
      )}
      {!historyError && historyLoading && <p role="status">Loading your ride…</p>}
      {!historyError && !historyLoading && !ride && (
        <section className="card">
          <p>No active ride.</p>
          <Link className="btn ride-back-link" to="/stations">Find a bike</Link>
        </section>
      )}
      {!historyError && ride && (
        <>
          <section className="card ride-details">
            <h2>Bike {ride.bike_id}</h2>
            {ride.start_station_name && <p className="hint">Started at {ride.start_station_name}</p>}
            <p className="ride-timer-label">Ride time</p>
            <p className="ride-timer" role="timer">
              {formatDuration(Math.max(0, Math.floor((now - Date.parse(ride.start_time)) / 1000)))}
            </p>
          </section>

          <section aria-labelledby="bike-location-title">
            <h2 id="bike-location-title" className="ride-section-title">Bike location</h2>
            {location && (
              <Suspense fallback={<p role="status">Loading map…</p>}>
                <RideMap position={location} />
              </Suspense>
            )}
            {!location && !locationStale && <p className="hint">Bike location is not available yet.</p>}
            {locationStale && (
              <p className="hint" role="status">
                {location
                  ? 'Location update failed. Showing the last known position, which may be old.'
                  : 'Could not load the bike location. Try again shortly.'}
              </p>
            )}
          </section>

          <section className="card">
            <h2>Return your bike</h2>
            {stationsError && (
              <div>
                <p className="alert alert-error" role="alert">{stationsError}</p>
                <button type="button" className="btn btn-outline ride-retry"
                  onClick={() => setStationsReload((count) => count + 1)}>
                  Try stations again
                </button>
              </div>
            )}
            {!stationsError && !stations && <p role="status">Loading return stations…</p>}
            {!stationsError && stations?.length === 0 && (
              <p className="hint">No active station has an available dock right now.</p>
            )}
            {!stationsError && stations?.length > 0 && (
              <form onSubmit={endRide}>
                <label className="field">
                  Return station
                  <select required value={endStationId} onChange={(event) => setEndStationId(event.target.value)}>
                    <option value="">Choose a station</option>
                    {stations.map((station) => (
                      <option key={station.station_id} value={station.station_id}>
                        {station.name} · {station.docked_bikes}/{station.capacity} docks occupied
                      </option>
                    ))}
                  </select>
                </label>
                {endError && <p className="alert alert-error" role="alert">{endError}</p>}
                <button className="btn ride-end-button" type="submit" disabled={!endStationId || ending}>
                  {ending ? 'Ending ride…' : 'End ride'}
                </button>
              </form>
            )}
          </section>
        </>
      )}
    </Page>
  );
}
