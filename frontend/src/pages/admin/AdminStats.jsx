// Owner: Mohamed Emam
import { useEffect, useState } from 'react';
import Page from '../../components/Page.jsx';
import api, { errorMessage } from '../../api/client.js';

export default function AdminStats() {
  const [stats, setStats] = useState(null); // null = still loading
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;

    api
      .get('/admin/stats')
      .then((res) => {
        if (active) setStats(res.data);
      })
      .catch((err) => {
        if (active) setError(errorMessage(err));
      });

    return () => {
      active = false;
    };
  }, []);

  const bikesByStatus = stats?.bikes_by_status ?? {};
  const stations = stats?.station_occupancy ?? [];
  const totalCo2Kg = (Number(stats?.total_co2_g ?? 0) / 1000).toFixed(2);
  const totalKm = Number(stats?.total_km ?? 0).toFixed(2);

  return (
    <Page title="Statistics">
      {error && (
        <p className="alert alert-error" role="alert">
          {error}
        </p>
      )}

      {!error && !stats && <p>Loading...</p>}

      {!error && stats && (
        <>
          <h2 style={{ fontSize: '1.1rem', marginBottom: '0.5rem' }}>Overview</h2>
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(140px, 1fr))',
              gap: '0.75rem',
              marginBottom: '1.5rem',
            }}
          >
            <div className="card">
              <div className="hint">Active rentals</div>
              <strong style={{ fontSize: '1.4rem' }}>{stats.active_rentals ?? 0}</strong>
            </div>
            <div className="card">
              <div className="hint">Rides today</div>
              <strong style={{ fontSize: '1.4rem' }}>{stats.rides_today ?? 0}</strong>
            </div>
            <div className="card">
              <div className="hint">Open reports</div>
              <strong style={{ fontSize: '1.4rem' }}>{stats.open_reports ?? 0}</strong>
            </div>
            <div className="card">
              <div className="hint">Total distance</div>
              <strong style={{ fontSize: '1.4rem' }}>{totalKm} km</strong>
            </div>
            <div className="card">
              <div className="hint">CO₂ saved</div>
              <strong style={{ fontSize: '1.4rem' }}>{totalCo2Kg} kg</strong>
            </div>
          </div>

          <h2 style={{ fontSize: '1.1rem', marginBottom: '0.5rem' }}>Bikes by status</h2>
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(120px, 1fr))',
              gap: '0.75rem',
              marginBottom: '1.5rem',
            }}
          >
            <div className="card">
              <div className="hint">Available</div>
              <strong style={{ fontSize: '1.4rem' }}>{bikesByStatus.available ?? 0}</strong>
            </div>
            <div className="card">
              <div className="hint">Rented</div>
              <strong style={{ fontSize: '1.4rem' }}>{bikesByStatus.rented ?? 0}</strong>
            </div>
            <div className="card">
              <div className="hint">Maintenance</div>
              <strong style={{ fontSize: '1.4rem' }}>{bikesByStatus.maintenance ?? 0}</strong>
            </div>
          </div>

          <h2 style={{ fontSize: '1.1rem', marginBottom: '0.5rem' }}>Station occupancy</h2>
          {stations.length === 0 ? (
            <p className="hint">No stations found.</p>
          ) : (
            <div className="card">
              {stations.map((station) => {
                const docked = Number(station.docked_bikes ?? 0);
                const capacity = Number(station.capacity ?? 0);
                const pct = capacity > 0 ? Math.min(100, Math.round((docked / capacity) * 100)) : 0;

                return (
                  <div
                    key={station.station_id ?? station.name}
                    style={{ marginBottom: '0.85rem' }}
                  >
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        gap: '0.5rem',
                        marginBottom: '0.25rem',
                        fontSize: '0.95rem',
                      }}
                    >
                      <span>{station.name}</span>
                      <span>
                        {docked} / {capacity}
                      </span>
                    </div>
                    <div
                      style={{
                        width: '100%',
                        height: '12px',
                        backgroundColor: 'var(--line)',
                        borderRadius: '6px',
                        overflow: 'hidden',
                      }}
                    >
                      <div
                        style={{
                          width: `${pct}%`,
                          height: '100%',
                          backgroundColor: 'var(--gold)',
                          borderRadius: '6px',
                        }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </>
      )}
    </Page>
  );
}