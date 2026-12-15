import Page from '../components/Page.jsx';

// Owner: Youssef.
// API: POST /bikes/:bikeId/unlock with { qr_payload } (US-003, US-010, US-015, US-016)
// The QR code holds only the payload, so the bike id comes from the address: useParams().bikeId
export default function Unlock() {
  return (
    <Page title="Unlock bike">
      <p className="card">This page is not built yet.</p>
    </Page>
  );
}
