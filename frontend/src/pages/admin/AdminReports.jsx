// Owner: Mohamed Emam
import { useEffect, useState } from 'react';
import Page from '../../components/Page.jsx';
import api, { errorMessage } from '../../api/client.js';

export default function AdminReports() {
  const [reports, setReports] = useState(null); // null = still loading
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    setReports(null);
    setError('');

    const path = status ? `/reports?status=${encodeURIComponent(status)}` : '/reports';

    api
      .get(path)
      .then((res) => {
        if (active) setReports(res.data);
      })
      .catch((err) => {
        if (active) setError(errorMessage(err));
      });

    return () => {
      active = false;
    };
  }, [status]);

  return (
    <Page title="Admin Reports">
      <div className="field" style={{ marginBottom: '1rem' }}>
        <label htmlFor="report-status-filter">Filter by status</label>
        <select
          id="report-status-filter"
          value={status}
          onChange={(e) => setStatus(e.target.value)}
        >
          <option value="">All statuses</option>
          <option value="reported">Reported</option>
          <option value="verified">Verified</option>
          <option value="rejected">Rejected</option>
        </select>
      </div>

      {error && (
        <p className="alert alert-error" role="alert">
          {error}
        </p>
      )}

      {!error && !reports && <p>Loading...</p>}

      {!error && reports && reports.length === 0 && (
        <p className="hint">No reports found{status ? ` with status "${status}"` : ''}.</p>
      )}

      {!error &&
        reports?.map((report) => (
          <div
            className="card"
            key={report.report_id ?? report.id ?? `${report.bike_id}-${report.created_at}`}
            style={{ marginBottom: '0.75rem' }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', gap: '0.5rem' }}>
              <strong>Bike #{report.bike_id}</strong>
              <span style={{ textTransform: 'capitalize' }}>{report.status}</span>
            </div>
            <p style={{ margin: '0.5rem 0', overflowWrap: 'anywhere', wordBreak: 'break-word' }}>
  {report.description}
</p>
            <p className="hint" style={{ margin: 0 }}>
              Reported by {report.reporter_name || 'Unknown'} &middot;{' '}
              {report.created_at ? new Date(report.created_at).toLocaleString() : '—'}
            </p>
          </div>
        ))}
    </Page>
  );
}