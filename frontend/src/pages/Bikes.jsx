import { useEffect, useState } from 'react';
import { Link, useLocation, useSearchParams } from 'react-router-dom';
import Page from '../components/Page.jsx';
import api, { errorMessage } from '../api/client.js';
import './Bikes.css';

// Owner: Ahmed Aser.
// API: GET /bikes, filters ?status= and ?station_id= (US-002)
export default function Bikes() {
  const [searchParams] = useSearchParams();
  const { state } = useLocation();
  const stationId = searchParams.get('station_id');
  const stationNameFromState = state?.stationName;
  const [stationName, setStationName] = useState(stationNameFromState ?? '');
  const [stationNameError, setStationNameError] = useState('');
  const [bikes, setBikes] = useState(null);
  const [error, setError] = useState('');
  const [reload, setReload] = useState(0);

  useEffect(() => {
    let active = true;
    setBikes(null);
    setError('');

    const request = stationId
      ? api.get('/bikes', { params: { station_id: stationId } })
      : api.get('/bikes');

    request
      .then(({ data }) => {
        if (active) setBikes(data);
      })
      .catch((err) => {
        if (active) setError(errorMessage(err));
      });

    return () => {
      active = false;
    };
  }, [stationId, reload]);

  useEffect(() => {
    if (!stationId) {
      setStationName('');
      setStationNameError('');
      return undefined;
    }

    if (stationNameFromState) {
      setStationName(stationNameFromState);
      setStationNameError('');
      return undefined;
    }

    let active = true;
    setStationName('');
    setStationNameError('');
    api.get('/stations')
      .then(({ data }) => {
        if (!active) return;
        const station = data.find((item) => String(item.station_id) === stationId);
        setStationName(station?.name ?? '');
      })
      .catch((err) => {
        if (active) setStationNameError(errorMessage(err));
      });

    return () => {
      active = false;
    };
  }, [stationId, stationNameFromState]);

  return (
    <Page title={stationName ? `Bikes at ${stationName}` : 'Bikes'}>
      {stationNameError && <p className="alert alert-error" role="alert">{stationNameError}</p>}
      {error && (
        <div>
          <p className="alert alert-error" role="alert">{error}</p>
          <button type="button" className="btn btn-outline bike-retry"
            onClick={() => setReload((count) => count + 1)}>
            Try again
          </button>
        </div>
      )}
      {!error && !bikes && <p role="status">Loading bikes…</p>}
      {!error && bikes?.length === 0 && (
        <p className="card">{stationId ? 'No bikes at this station yet.' : 'No bikes are available yet.'}</p>
      )}
      {!error && bikes?.map((bike) => (
        <article className="card bike-card" key={bike.bike_id}>
          <div className="bike-card-heading">
            <h2>Bike {bike.bike_id}</h2>
            <span className="bike-status">{bike.status}</span>
          </div>
          {bike.station_id != null && <p className="hint">Station {bike.station_id}</p>}
          {bike.status === 'available' ? (
            <Link className="btn bike-unlock" to={`/unlock/${bike.bike_id}`}>
              Unlock
            </Link>
          ) : (
            <p className="hint">This bike is not available to unlock.</p>
          )}
        </article>
      ))}
      {stationId && <Link className="btn btn-outline bike-back" to="/stations">Back to stations</Link>}
    </Page>
  );
}
