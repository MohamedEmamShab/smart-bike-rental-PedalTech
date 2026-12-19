import { useEffect, useState } from 'react';
import Page from '../components/Page.jsx';
import api, { errorMessage } from '../api/client.js';

// Owner: Kenawy.
// API: GET /rentals/history (US-010, US-011).

function formatDate(value) {
  return value ? new Date(value).toLocaleString() : 'Not ended yet';
}

function formatNumber(value) {
  return value == null ? '—' : Number(value).toFixed(2);
}

export default function History() {
  const [rentals, setRentals] = useState(null);
  const [error, setError] = useState('');
  const [reload, setReload] = useState(0);

  useEffect(() => {
    let active = true;
    setRentals(null);
    setError('');

    api.get('/rentals/history')
      .then(({ data }) => {
        if (active) setRentals(data);
      })
      .catch((err) => {
        if (active) setError(errorMessage(err));
      });

    return () => {
      active = false;
    };
  }, [reload]);

  return (
    <Page title="History">
      {error && (
        <div>
          <p className="alert alert-error" role="alert">
            {error}
          </p>
          <button
            type="button"
            className="btn btn-outline"
            onClick={() => setReload((count) => count + 1)}
          >
            Try again
          </button>
        </div>
      )}

      {!error && !rentals && (
        <p role="status">Loading rental history…</p>
      )}

      {!error && rentals?.length === 0 && (
        <p className="card">You have no rental history yet.</p>
      )}

      {!error && rentals?.map((rental) => (
        <article className="card" key={rental.rental_id}>
          <h2>Ride #{rental.rental_id}</h2>

          <p>
            <strong>Status:</strong>{' '}
            {rental.status === 'active'
              ? 'Active ride'
              : rental.status === 'completed'
                ? 'Completed'
                : rental.status}
          </p>

          <p><strong>Bike:</strong> #{rental.bike_id}</p>

          <p>
            <strong>Start station:</strong>{' '}
            {rental.start_station_name}
          </p>

          <p>
            <strong>End station:</strong>{' '}
            {rental.end_station_name || 'Not returned yet'}
          </p>

          <p>
            <strong>Start time:</strong>{' '}
            {formatDate(rental.start_time)}
          </p>

          <p>
            <strong>End time:</strong>{' '}
            {formatDate(rental.end_time)}
          </p>

          {rental.status === 'completed' && (
            <>
              <p>
                <strong>Total cost:</strong>{' '}
                {formatNumber(rental.total_cost)}
              </p>
              <p>
                <strong>Outstanding balance:</strong>{' '}
                {formatNumber(rental.outstanding_amount)}
              </p>
              <p>
                <strong>Distance:</strong>{' '}
                {formatNumber(rental.distance_km)} km
              </p>
              <p>
                <strong>CO₂ saved:</strong>{' '}
                {formatNumber(rental.co2_saved_g)} g
              </p>
              <p>
                <strong>Calories burned:</strong>{' '}
                {formatNumber(rental.calories_burned)} kcal
              </p>
            </>
          )}
        </article>
      ))}
    </Page>
  );
}