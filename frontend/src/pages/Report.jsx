import { useCallback, useEffect, useState } from 'react';
import Page from '../components/Page';
import api, { errorMessage } from '../api/client';

const MAX_DESCRIPTION = 1000;

// Owner: Mohamed Emam.
// API: POST /reports with { bike_id, description, rental_id? } (US-012)
export default function Report() {
  const [bikes, setBikes] = useState([]);
  const [loadingBikes, setLoadingBikes] = useState(true);
  const [bikesError, setBikesError] = useState('');

  const [bikeId, setBikeId] = useState('');
  const [rentalId, setRentalId] = useState('');
  const [description, setDescription] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(null);

  const loadBikes = useCallback(async () => {
    setLoadingBikes(true);
    setBikesError('');
    try {
      const { data } = await api.get('/bikes');
      setBikes(Array.isArray(data) ? data : data.bikes || []);
    } catch (err) {
      setBikesError(errorMessage(err));
    } finally {
      setLoadingBikes(false);
    }
  }, []);

  useEffect(() => {
    loadBikes();
  }, [loadBikes]);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setSuccess(null);

    const parsedBikeId = bikeId.trim();
    if (!/^[1-9]\d{0,9}$/.test(parsedBikeId)) {
      setError('Please select a bike.');
      return;
    }

    const parsedRentalId = rentalId.trim();
    if (parsedRentalId && !/^[1-9]\d{0,9}$/.test(parsedRentalId)) {
      setError('Ride number must be a positive whole number.');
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
        <p>
          Found a broken or damaged bike? Submit a report below so an admin can inspect it.
        </p>

        {bikesError && (
          <div className="alert alert-error" role="alert">
            <p>Could not load bikes: {bikesError}</p>
            <button
              type="button"
              className="btn btn-outline"
              style={{ marginTop: '0.75rem' }}
              onClick={loadBikes}
              disabled={loadingBikes}
            >
              Try again
            </button>
          </div>
        )}

        {error && (
          <p className="alert alert-error" role="alert">
            {error}
          </p>
        )}

        {success && (
          <div className="alert" role="status">
            <strong>Report submitted!</strong> Reference #{success.damage_report_id} for bike #
            {success.bike_id} is now <em>{success.status}</em>.
          </div>
        )}

        <form onSubmit={handleSubmit} noValidate>
          <div className="field">
            <label htmlFor="report-bike-id">Bike</label>
            <select
              id="report-bike-id"
              name="bike_id"
              value={bikeId}
              onChange={(e) => setBikeId(e.target.value)}
              disabled={loadingBikes || bikes.length === 0}
              required
            >
              <option value="">
                {loadingBikes ? 'Loading bikes...' : 'Select a bike'}
              </option>
              {bikes.map((bike) => (
                <option key={bike.bike_id} value={bike.bike_id}>
                  Bike #{bike.bike_id} ({bike.status})
                </option>
              ))}
            </select>
          </div>

          <div className="field">
            <label htmlFor="report-rental-id">Ride number (optional)</label>
            <input
              id="report-rental-id"
              name="rental_id"
              type="number"
              min="1"
              step="1"
              value={rentalId}
              onChange={(e) => setRentalId(e.target.value)}
              placeholder="Leave blank if not tied to a ride"
            />
          </div>

          <div className="field">
            <label htmlFor="report-description">Description</label>
            <textarea
              id="report-description"
              name="description"
              rows={4}
              maxLength={MAX_DESCRIPTION}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Describe the damage (e.g. flat front tire, broken brake lever)"
              required
            />
            <p className="hint">
              {description.length}/{MAX_DESCRIPTION} characters
            </p>
          </div>

          <button type="submit" className="btn" style={{ marginTop: '1rem' }} disabled={submitting}>
            {submitting ? 'Submitting...' : 'Submit report'}
          </button>
        </form>
      </div>
    </Page>
  );
}
