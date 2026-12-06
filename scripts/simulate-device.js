// Simulates the bike's lock/GPS device.
// Usage: npm run device -- <bikeId>     (example: npm run device -- 3)
// Every 3 s it asks GET /api/bikes/:id/lock-status what the relay should do,
// and while the lock is open (a ride is going on) it POSTs a moving position near
// GIU every 5 s. A docked, locked bike sends nothing, so it stays at its station.
const fs = require('fs');
const path = require('path');

// Reads .env without extra packages. Real environment variables win over .env.
function loadEnv() {
  try {
    const text = fs.readFileSync(path.join(__dirname, '..', '.env'), 'utf8');
    for (const line of text.split(/\r?\n/)) {
      const m = line.match(/^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*?)\s*$/);
      if (m && process.env[m[1]] === undefined) {
        process.env[m[1]] = m[2].replace(/^(['"])(.*)\1$/, '$2');
      }
    }
  } catch {
    // No .env file: rely on the environment.
  }
}
loadEnv();

const bikeId = process.argv[2];
if (!/^[1-9]\d{0,9}$/.test(bikeId || '')) {
  console.error('Usage: npm run device -- <bikeId>   (example: npm run device -- 3)');
  process.exit(1);
}

const deviceKey = process.env.DEVICE_KEY;
if (!deviceKey) {
  console.error('DEVICE_KEY is not set. Put it in .env or in the environment.');
  process.exit(1);
}

const base = process.env.API_URL || `http://localhost:${process.env.PORT || 3000}`;
const headers = { 'x-device-key': deviceKey };

// Centre of the simulated ride: between the seeded GIU Main Gate (30.0144, 31.7415)
// and GIU Library (30.0139, 31.7421) stations. The ride's distance is measured
// start station -> pings -> end station, so a centre far from the stations would
// add a fake jump to the km, CO2 and calories. The circle (about 200 m radius,
// about 20 m every 5 s, roughly cycling speed) stays around the campus stations.
const CENTER_LAT = 30.0142;
const CENTER_LNG = 31.7418;
let step = 0;
let relayOpen = false; // last answer from lock-status: true while the bike is being ridden

async function pollLock() {
  try {
    const res = await fetch(`${base}/api/bikes/${bikeId}/lock-status`, { headers });
    const body = await res.json();
    if (!res.ok) {
      console.log(`[lock] ${res.status} ${body.error || ''}`);
    } else if (body.command === 'unlock') {
      relayOpen = true;
      console.log('relay OPEN');
    } else if (body.command === 'lock') {
      relayOpen = false;
      console.log('relay SHUT');
    } else {
      console.log(`[lock] unexpected response: ${JSON.stringify(body)}`);
    }
  } catch (err) {
    console.log(`[lock] cannot reach server: ${err.message}`);
  }
}

async function sendLocation() {
  if (!relayOpen) return; // docked and locked: no ride to track
  step += 1;
  // A slow circle around the centre, rounded to 6 decimals (the DB column size).
  const lat = Number((CENTER_LAT + 0.002 * Math.sin(step / 10)).toFixed(6));
  const lng = Number((CENTER_LNG + 0.002 * Math.cos(step / 10)).toFixed(6));
  try {
    const res = await fetch(`${base}/api/bikes/${bikeId}/location`, {
      method: 'POST',
      headers: { ...headers, 'Content-Type': 'application/json' },
      body: JSON.stringify({ lat, lng }),
    });
    const body = await res.json();
    console.log(res.ok
      ? `[gps] sent ${lat}, ${lng}`
      : `[gps] ${res.status} ${body.error || ''}`);
  } catch (err) {
    console.log(`[gps] cannot reach server: ${err.message}`);
  }
}

console.log(`Simulating bike ${bikeId} against ${base} (Ctrl+C to stop)`);
pollLock().then(sendLocation); // ask the lock first, so the first position is sent only if it is open
setInterval(pollLock, 3000);
setInterval(sendLocation, 5000);
