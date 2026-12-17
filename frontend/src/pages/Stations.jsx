import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import Page from '../components/Page.jsx';
import api, { errorMessage } from '../api/client.js';
import './Stations.css';

// Owner: Ahmed Aser.
// API: GET /stations (US-004)
export default function Stations() {
  const [stations, setStations] = useState(null);
  const [search, setSearch] = useState('');
  const [error, setError] = useState('');
  const [reload, setReload] = useState(0);

  useEffect(() => {
    let active = true;
    setStations(null);
    setError('');

    api.get('/stations')
      .then(({ data }) => {
        if (active) setStations(data);
      })
      .catch((err) => {
        if (active) setError(errorMessage(err));
      });

    return () => {
      active = false;
    };
  }, [reload]);

  const filteredStations = useMemo(() => {
    if (!stations) return [];
    const query = search.trim().toLocaleLowerCase();
    return stations.filter((station) => station.name.toLocaleLowerCase().includes(query));
  }, [stations, search]);

  return (
    <Page title="Stations">
      <label className="field">
        Search stations
        <input
          type="search"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="Search by name"
        />
      </label>

      {error && (
        <div>
          <p className="alert alert-error" role="alert">{error}</p>
          <button type="button" className="btn btn-outline station-retry"
            onClick={() => setReload((count) => count + 1)}>
            Try again
          </button>
        </div>
      )}
      {!error && !stations && <p role="status">Loading stations…</p>}
      {!error && stations?.length === 0 && <p className="card">No stations are available yet.</p>}
      {!error && stations?.length > 0 && filteredStations.length === 0 && (
        <p className="card">No stations match your search.</p>
      )}
      {!error && filteredStations.map((station) => {
        const ratio = station.capacity > 0
          ? Math.min((station.available_bikes / station.capacity) * 100, 100)
          : 0;
        const active = station.status === 'active';

        const cardContent = (
          <>
            <div className="station-card-heading">
              <h2>{station.name}</h2>
              <span className={active ? 'station-availability-label' : 'station-closed'}>
                {active
                  ? `${station.available_bikes} ${station.available_bikes === 1 ? 'bike' : 'bikes'} free`
                  : 'Closed'}
              </span>
            </div>
            {active && (
              <>
                <div
                  className="station-availability-bar"
                  role="img"
                  aria-label={`${station.available_bikes} of ${station.capacity} bikes available`}
                >
                  <span style={{ width: `${ratio}%` }} />
                </div>
                <p className="hint">
                  {station.available_bikes} of {station.capacity} bikes available
                </p>
              </>
            )}
          </>
        );

        return active ? (
          <Link
            className="card station-card"
            to={`/bikes?station_id=${station.station_id}`}
            state={{ stationName: station.name }}
            key={station.station_id}
          >
            {cardContent}
          </Link>
        ) : (
          <article className="card station-card" key={station.station_id}>
            {cardContent}
          </article>
        );
      })}
    </Page>
  );
}
