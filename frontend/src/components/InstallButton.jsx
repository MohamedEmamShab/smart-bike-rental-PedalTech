import { useEffect, useState } from 'react';
import './InstallButton.css';

// Owner: Ahmed Aser (PWA). Shown above the routes in App.jsx.
// Chrome and Edge on Android and computers send "beforeinstallprompt" when the app can be installed.
// We keep that event and use it when the button is pressed. iPhones never send it: there the user
// installs with Share, then Add to Home Screen.
export default function InstallButton() {
  const [installEvent, setInstallEvent] = useState(null);

  useEffect(() => {
    const keep = (event) => {
      event.preventDefault(); // stop the browser's own mini bar, we show our button instead
      setInstallEvent(event);
    };
    const installed = () => setInstallEvent(null);
    window.addEventListener('beforeinstallprompt', keep);
    window.addEventListener('appinstalled', installed);
    return () => {
      window.removeEventListener('beforeinstallprompt', keep);
      window.removeEventListener('appinstalled', installed);
    };
  }, []);

  async function install() {
    installEvent.prompt();
    await installEvent.userChoice; // "accepted" or "dismissed"
    setInstallEvent(null); // the event can only be used once
  }

  if (!installEvent) return null;
  return (
    <div className="install-bar">
      <span>Use Smart Bike Rental like an app.</span>
      <button type="button" className="btn install-btn" onClick={install}>
        Install app
      </button>
    </div>
  );
}
