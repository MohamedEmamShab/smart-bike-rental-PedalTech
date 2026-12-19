import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import Page from '../components/Page.jsx';
import api, { errorMessage } from '../api/client.js';
import './History.css';

// Owner: Ahmed Kenawy, finished by Ayad.
// API: GET /rentals/history (US-010, US-011).

const formatDate = (value) => new Date(value).toLocaleString();
const formatMoney = (value) => `EGP ${Number(value ?? 0).toFixed(2)}`;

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
            className="btn btn-outline history-action"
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
        <section className="card">
          <p>You have no rides yet.</p>
          <Link className="btn history-action" to="/stations">Find a bike</Link>
        </section>
      )}

      {!error && rentals?.map((rental) => (
        <article className="card history-card" key={rental.rental_id}>
          <div className="history-card-heading">
            <h2>Ride #{rental.rental_id}</h2>
            <span className="history-status">
              {rental.status === 'active' ? 'In progress' : rental.status}
            </span>
          </div>

          <p><strong>Bike:</strong> {rental.bike_id}</p>
          <p><strong>From:</strong> {rental.start_station_name}</p>
          {/* A ride in progress has no end station, end time, cost or distance yet. */}
          {rental.end_station_name && <p><strong>To:</strong> {rental.end_station_name}</p>}
          <p><strong>Started:</strong> {formatDate(rental.start_time)}</p>
          {rental.end_time && <p><strong>Ended:</strong> {formatDate(rental.end_time)}</p>}

          {rental.status === 'active' && (
            <Link className="btn history-action" to="/ride">Go to your ride</Link>
          )}

          {rental.status === 'completed' && (
            <>
              <p><strong>Distance:</strong> {Number(rental.distance_km ?? 0).toFixed(2)} km</p>
              <p><strong>CO₂ saved:</strong> {Number(rental.co2_saved_g ?? 0).toFixed(0)} g</p>
              <p><strong>Calories burned:</strong> {Number(rental.calories_burned ?? 0).toFixed(0)} kcal</p>
              <p><strong>Total cost:</strong> {formatMoney(rental.total_cost)}</p>
              {Number(rental.outstanding_amount) > 0 && (
                <p className="alert">Still to pay: {formatMoney(rental.outstanding_amount)}</p>
              )}
            </>
          )}
        </article>
      ))}
    </Page>
  );
}
