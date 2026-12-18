import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import Page from '../components/Page.jsx';
import api, { errorMessage } from '../api/client.js';
import './Unlock.css';

// Owner: Ahmed Aser.
// API: POST /bikes/:bikeId/unlock with { qr_payload } (US-003)
export default function Unlock() {
  const { bikeId } = useParams();
  const navigate = useNavigate();
  const scannerRef = useRef(null);
  const submittingRef = useRef(false);
  const pageActiveRef = useRef(true);
  const [qrPayload, setQrPayload] = useState('');
  const [error, setError] = useState('');
  const [conflict, setConflict] = useState(false);
  const [sending, setSending] = useState(false);
  const [cameraStarting, setCameraStarting] = useState(false);
  const [cameraActive, setCameraActive] = useState(false);

  const stopCamera = useCallback(async () => {
    const scanner = scannerRef.current;
    scannerRef.current = null;
    setCameraActive(false);
    if (!scanner) return;

    try {
      if (scanner.getState() === 2) await scanner.stop();
      scanner.clear();
    } catch (stopError) {
      console.error('Could not stop the QR scanner cleanly.', stopError);
    }
  }, []);

  useEffect(() => {
    pageActiveRef.current = true;
    return () => {
      pageActiveRef.current = false;
      const scanner = scannerRef.current;
      scannerRef.current = null;
      if (!scanner) return;

      const clear = () => {
        try {
          scanner.clear();
        } catch (clearError) {
          console.error('Could not clear the QR scanner on page exit.', clearError);
        }
      };

      if (scanner.getState() === 2) {
        scanner.stop().then(clear).catch((stopError) => {
          console.error('Could not stop the QR scanner on page exit.', stopError);
        });
      } else {
        clear();
      }
    };
  }, []);

  const submitCode = useCallback(async (code) => {
    const payload = code.trim();
    if (!payload || submittingRef.current) return;

    submittingRef.current = true;
    setSending(true);
    setError('');
    setConflict(false);
    await stopCamera();

    try {
      await api.post(`/bikes/${bikeId}/unlock`, { qr_payload: payload });
      navigate('/ride', { replace: true });
    } catch (requestError) {
      const status = requestError.response?.status;
      if (status === 400) {
        setError(`This code does not belong to bike ${bikeId}. Scan the code on the bike you chose.`);
      } else if (status === 403) {
        setError('Only riders can unlock bikes.');
      } else {
        setError(errorMessage(requestError));
        setConflict(status === 409);
      }
    } finally {
      submittingRef.current = false;
      setSending(false);
    }
  }, [bikeId, navigate, stopCamera]);

  async function startCamera() {
    setError('');
    setConflict(false);
    setCameraStarting(true);
    let scanner;

    try {
      const { Html5Qrcode } = await import('html5-qrcode');
      if (!pageActiveRef.current) return;
      scanner = new Html5Qrcode('unlock-qr-reader');
      scannerRef.current = scanner;
      await scanner.start(
        { facingMode: 'environment' },
        { fps: 10, qrbox: { width: 250, height: 250 } },
        (decodedText) => {
          if (!pageActiveRef.current) return;
          setQrPayload(decodedText);
          void submitCode(decodedText);
        },
        () => {},
      );
      if (!pageActiveRef.current) {
        scannerRef.current = null;
        if (scanner.getState() === 2) await scanner.stop();
        scanner.clear();
        return;
      }
      setCameraActive(true);
    } catch (cameraError) {
      if (scanner && pageActiveRef.current) {
        scannerRef.current = null;
        try {
          scanner.clear();
        } catch (clearError) {
          console.error('Could not clear the QR scanner after camera startup failed.', clearError);
        }
      }
      if (pageActiveRef.current) {
        setError(`Could not start the camera. ${cameraError.message || 'Check camera permissions or enter the code below.'}`);
      }
    } finally {
      if (pageActiveRef.current) setCameraStarting(false);
    }
  }

  async function handleSubmit(event) {
    event.preventDefault();
    await submitCode(qrPayload);
  }

  return (
    <Page title={`Unlock bike ${bikeId}`}>
      <section className="card unlock-card">
        <p>Scan the QR code on bike {bikeId}, or enter its code manually.</p>
        <div id="unlock-qr-reader" className="unlock-qr-reader" aria-live="polite" />
        {!cameraActive ? (
          <button
            type="button"
            className="btn btn-outline unlock-camera-button"
            onClick={startCamera}
            disabled={cameraStarting || sending}
          >
            {cameraStarting ? 'Starting camera…' : 'Scan QR code'}
          </button>
        ) : (
          <button type="button" className="btn btn-outline unlock-camera-button" onClick={stopCamera}>
            Stop camera
          </button>
        )}

        {error && <p className="alert alert-error" role="alert">{error}</p>}
        {conflict && (
          <p className="unlock-conflict-links">
            <Link to="/bikes">Browse bikes</Link>
            {' · '}
            <Link to="/ride">View your active ride</Link>
          </p>
        )}

        <form onSubmit={handleSubmit}>
          <label className="field">
            Enter code
            <input
              type="text"
              value={qrPayload}
              onChange={(event) => setQrPayload(event.target.value)}
              autoComplete="off"
              required
            />
          </label>
          <button type="submit" className="btn unlock-submit" disabled={sending || cameraStarting}>
            {sending ? 'Unlocking…' : 'Unlock bike'}
          </button>
        </form>
      </section>
    </Page>
  );
}
