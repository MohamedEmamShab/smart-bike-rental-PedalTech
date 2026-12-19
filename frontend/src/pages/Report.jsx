import { useState } from 'react';
import Page from '../components/Page';
import api, { errorMessage } from '../api/client';

const MAX_DESCRIPTION = 1000;

// Owner: Ewan.
// API: POST /reports with { bike_id, description, rental_id? } (US-012)
export default function Report() {
  const [bikeId, setBikeId] = useState('');
  const [rentalId, setRentalId] = useState('');
  const [description, setDescription] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(null);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setSuccess(null);

    const parsedBikeId = bikeId.trim();
    if (!/^[1-9]\d{0,9}$/.test(parsedBikeId)) {
      setError('Bike ID must be a positive whole number.');
      return;
    }

    const parsedRentalId = rentalId.trim();
    if (parsedRentalId && !/^[1-9]\d{0,9}$/.test(parsedRentalId)) {
      setError('Rental ID must be a positive whole number.');
      return;
    }

    const trimmedDesc = description.trim();
    if (!trimmedDesc || trimmedDesc.length > MAX_DESCRIPTION) {
      setError(`Description must be 1 to ${MAX_DESCRIPTION} characters.`);
      return;
    }

    const payload = {
      bike_id: Number(parsedBikeId),
      description: trimmedDesc,
    };
    if (parsedRentalId) {
      payload.rental_id = Number(parsedRentalId);
    }

    setSubmitting(true);
    try {
      const { data } = await api.post('/reports', payload);
      setSuccess(data);
      setBikeId('');
      setRentalId('');
      setDescription('');
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Page title="Report damage">
      <div className="card">
        <p style={{ marginTop: 0 }}>
          Found a broken or damaged bike? Submit a report below so an admin can inspect it.
        </p>

        {error && (
          <p className="error" role="alert">
            {error}
          </p>
        )}

        {success && (
          <div
            role="status"
            style={{
              padding: '0.75rem 1rem',
              marginBottom: '1rem',
              border: '1px solid var(--gold, #b8860b)',
              borderRadius: '6px',
            }}
          >
            <strong>Report submitted!</strong> Reference #{success.damage_report_id} for bike #
            {success.bike_id} is now <em>{success.status}</em>.
          </div>
        )}

        <form onSubmit={handleSubmit} noValidate>
          <div style={{ marginBottom: '1rem' }}>
            <label htmlFor="report-bike-id" style={{ display: 'block', marginBottom: '0.25rem' }}>
              Bike ID (required)
            </label>
            <input
              id="report-bike-id"
              name="bike_id"
              type="number"
              min="1"
              step="1"
              value={bikeId}
              onChange={(e) => setBikeId(e.target.value)}
              placeholder="e.g. 3"
              required
              style={{ width: '100%' }}
            />
          </div>

          <div style={{ marginBottom: '1rem' }}>
            <label htmlFor="report-rental-id" style={{ display: 'block', marginBottom: '0.25rem' }}>
              Rental ID (optional)
            </label>
            <input
              id="report-rental-id"
              name="rental_id"
              type="number"
              min="1"
              step="1"
              value={rentalId}
              onChange={(e) => setRentalId(e.target.value)}
              placeholder="Leave blank if not tied to a ride"
              style={{ width: '100%' }}
            />
          </div>

          <div style={{ marginBottom: '1rem' }}>
            <label
              htmlFor="report-description"
              style={{ display: 'block', marginBottom: '0.25rem' }}
            >
              Description (required)
            </label>
            <textarea
              id="report-description"
              name="description"
              rows={4}
              maxLength={MAX_DESCRIPTION}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Describe the damage (e.g. flat front tire, broken brake lever)"
              required
              style={{ width: '100%' }}
            />
            <small>
              {description.length}/{MAX_DESCRIPTION} characters
            </small>
          </div>

          <button type="submit" disabled={submitting}>
            {submitting ? 'Submitting...' : 'Submit report'}
          </button>
        </form>
      </div>
    </Page>
  );
}
