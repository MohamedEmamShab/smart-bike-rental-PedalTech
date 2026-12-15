import Page from '../components/Page.jsx';

// Owner: Youssef.
// API: GET /bikes/:id/location, POST /rentals/:id/end with { end_station_id } (US-017, US-018, US-007, US-011)
// To find the ride after a page refresh: GET /rentals/history, the entry with status 'active'
export default function Ride() {
  return (
    <Page title="Active ride">
      <p className="card">This page is not built yet.</p>
    </Page>
  );
}
