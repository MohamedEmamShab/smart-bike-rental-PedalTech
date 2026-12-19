import { useEffect, useState } from 'react';
import './OfflineBanner.css';

// Owner: Ahmed Aser (PWA). Shown above the routes in App.jsx, so it is on every page.
// While the browser is offline the service worker shows saved data, so we say so.
export default function OfflineBanner() {
  const [offline, setOffline] = useState(() => !navigator.onLine);

  useEffect(() => {
    const goOffline = () => setOffline(true);
    const goOnline = () => setOffline(false);
    window.addEventListener('offline', goOffline);
    window.addEventListener('online', goOnline);
    return () => {
      window.removeEventListener('offline', goOffline);
      window.removeEventListener('online', goOnline);
    };
  }, []);

  if (!offline) return null;
  return (
    <p className="offline-banner" role="status">
      You are offline. Showing saved data.
    </p>
  );
}
