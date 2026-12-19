# Smart Bike Rental App - PedalTech
Software Engineering - GIU Cairo - Milestones 2, 3 & 4
## Team
| Name | ID | Role in team |
|------|----|--------------|
| Mohamed Emam | 16002760 | Team leader |
| Ahmed Aser | 16009538 | Member |
| Youssef Tarek | 16001745 | Member |
| Ayad Saher | 16004359 | Member |
| Ewan Mohamed | 16005055 | Member |
| Ziad Tarek | 16007692 | Member |
| Ahmed Kenawy | 16009101 | Member |
## ERD
Editable diagram: [erd.drawio](https://drive.google.com/file/d/1l_Dc1KIywyKDmu_cn-PlUROWy86eYXWq/view?usp=sharing)

![ERD](https://github.com/user-attachments/assets/3b63edbd-8d9e-4442-b4e2-496e68c428dc)
## Traceability: entities to user stories
| Entity | Justified by backlog items |
|--------|----------------------------|
| users | University Email Login, Basic Settings, Basic Security and Permissions, Account Privacy, Admin Dashboard |
| verification_codes | University Email Login |
| password_reset_tokens | Password Recovery |
| user_settings | Basic Settings |
| stations | Parking Stations, Start and End Destinations, Return-Location Validation |
| bikes | Available Bikes Map, QR-Code Bike Unlocking, Physical Smart-Lock Integration, Admin Dashboard |
| zones | Green and Red Riding Zones |
| bike_locations | Available Bikes Map, Real-Time Geofencing, Advanced Map Navigation |
| zone_alerts | Real-Time Geofencing |
| pricing_tiers | Ride Cost Calculation |
| discounts | Student Discounts |
| wallets | In-App Wallet |
| wallet_transactions | Wallet Transaction History, In-App Wallet |
| subscription_plans, subscriptions | Subscription Plans |
| rentals | One-Time Rental, Start and End Destinations, Outstanding Ride Balance, Prevent Duplicate Rentals, One Active Ride per User, Ride Completion Confirmation, Ride Cost Calculation |
| ratings | Rating System |
| support_tickets, support_ticket_updates | Broken-Bike Support, Support Ticket Tracking |
| maintenance_records | Maintenance Management |
| damage_reports, fine_disputes | Damage Verification and Disputes |
| fines | Damage Fines |
| safety_notices, safety_notice_dismissals | Safety Rules, Dismissible Safety Notifications |
## Database
- DBMS: PostgreSQL 18
- Database name: smart_bike_rental
- Scripts are in the `schema/` folder; run them in numeric order (01 → 04). `04_milestone3_changes.sql` adds the columns the Milestone 3 API needs (live bike location, QR image, ride distance / CO2 / calories) and switches timestamps to `TIMESTAMPTZ`.

## Backend (Milestone 3)
Node.js + Express REST API on top of the database above, secured with JWT, tested in Postman.

### How to run
1. Install Node.js LTS and PostgreSQL (with pgAdmin 4).
2. In pgAdmin, create the database `smart_bike_rental` and run `schema/01` → `04` in the Query Tool (F5).
3. Install dependencies: `npm install`
4. Copy `.env.example` to `.env` and fill in `DATABASE_URL` (the same values pgAdmin uses), `JWT_SECRET` and `DEVICE_KEY`. `.env` is never committed.
5. Start the API: `npm run dev` (auto-reload) or `npm start`. It prints `API on :3000` once the database is reachable.
6. Run the automated tests: `npm test`
7. Optional, to simulate a bike's lock/GPS device: with the API running, open a second terminal and run `npm run device -- <bikeId>` (for example `npm run device -- 3`). Every 3 s it asks `GET /api/bikes/:id/lock-status` and prints whether the relay is open or shut; while the lock is open (during a ride) it sends a position to `POST /api/bikes/:id/location` every 5 s, and a docked, locked bike sends nothing. It reads `DEVICE_KEY` from `.env`. Stop it with Ctrl+C.

The seeded users have placeholder password hashes and cannot log in. Register through `POST /api/auth/register`, then promote an admin in pgAdmin with `UPDATE users SET role = 'admin' WHERE email = '...';` and log in again (the old token stops working once the role changes).

### Architecture
```
src/
|-- server.js  app.js  config/db.js
|-- middleware/   auth.js  deviceAuth.js  validate.js  errorHandler.js
|-- routes/       index.js + one router per module
|-- controllers/  read req, call a service, send res (no SQL)
|-- services/     business rules + SQL (no req/res)
`-- utils/        httpError.js  sustainability.js
tests/            Jest unit tests + Supertest integration tests
scripts/          simulate-device.js (bike lock / GPS simulator, see step 7)
postman/          exported Postman collections (v2.1)
docs/copilot/     GitHub Copilot screenshots
```
Middleware order in `app.js`: helmet → cors → morgan → JSON body (100 kb) → routes → 404 → error handler. Login and register are rate-limited (20 failed attempts / 15 min per IP; successful ones don't count). On every protected request `authenticate` checks the JWT and then that its user still exists, is active and still has the role in the token, so a deactivated, deleted or demoted account loses access at once instead of when the token expires.

### Postman
Postman workspace (public, no sign-in needed): [Ewan Mohamed's Workspace](https://www.postman.com/ewan-essam2020-7444233/workspace/ewan-mohamed-s-workspace) · the same collections are exported in `postman/` (import them in Postman with File → Import):

| File | Covers | Variables to set before running |
|---|---|---|
| `auth-users-admin.postman_collection.json` | Register, login, profile, ride stats, damage reports, admin dashboard (registers its own rider) | `adminToken` (admin requests are skipped while it is empty) |
| `bikes.postman_collection.json` | List/filter bikes, create bikes, update bike status | `adminToken`, `riderToken` |
| `lock-location.postman_collection.json` | Lock status, bike location, ride stats | `deviceKey` (the `DEVICE_KEY` from `.env`), `token` (any user's JWT) |
| `rentals.postman_collection.json` | Unlock, end ride, ride history (registers its own test riders in the Setup folder) | `adminToken` |
| `stations.postman_collection.json` | List stations with their bike counts, add a station (each run adds one station with a unique name) | `adminToken`, `riderToken` |

Running them in the Collection Runner:
1. Build the database from `schema/01` → `04` and start the API (`npm start`). `baseUrl` already points at `http://localhost:3000`.
2. Get the tokens: register a user with `POST /api/auth/register` and log in with `POST /api/auth/login`; the `token` in the reply is the `riderToken`. For `adminToken`, register a second user, promote it (`UPDATE users SET role = 'admin' WHERE email = '...';`) and log in again.
3. Set the variables in the table above (collection → Variables), then Run. Every other variable has a working default for the seeded database.

All five collections pass on a freshly seeded database, in any order, and can be run again. The bikes request "Create at full station -> 409" is skipped because the seed has no full station; set `fullStationId` to a full station's id to include it. Login and register allow 20 failed attempts per 15 minutes per IP. The negative tests in one run of all five collections make 5 failed attempts, so three full runs in a row fit; restarting the API resets the count.

### User story IDs
The Milestone 1 backlog lists the stories by name only. We number them in the M1 order: US-001 to US-022 are the Version 1 priority objectives and US-023 to US-035 are the later objectives. Branch names use these IDs (e.g. `feature/US-003-unlock-rentals`).

<details>
<summary>Full list (35 stories)</summary>

| ID | Version 1 (priority) |
|----|----------------------|
| US-001 | University Email Login |
| US-002 | Available Bikes Map |
| US-003 | QR-Code Bike Unlocking |
| US-004 | Parking Stations |
| US-005 | Green and Red Riding Zones |
| US-006 | In-App Wallet |
| US-007 | Ride Cost Calculation |
| US-008 | Outstanding Ride Balance |
| US-009 | Student Discounts |
| US-010 | One-Time Rental |
| US-011 | Start and End Destinations |
| US-012 | Broken-Bike Support |
| US-013 | Safety Rules |
| US-014 | Basic Settings |
| US-015 | Prevent Two Users from Renting the Same Bike |
| US-016 | One Active Ride per User |
| US-017 | Ride Completion Confirmation |
| US-018 | Return-Location Validation |
| US-019 | Admin Dashboard |
| US-020 | Wallet Transaction History |
| US-021 | Basic Security and Permissions |
| US-022 | Account Privacy |

| ID | Later versions |
|----|----------------|
| US-023 | Subscription Plans |
| US-024 | Rating System |
| US-025 | Damage Fines |
| US-026 | Dismissible Safety Notifications |
| US-027 | Advanced Return-Station Features |
| US-028 | Password Recovery |
| US-029 | Support Ticket Tracking |
| US-030 | Maintenance Management |
| US-031 | Damage Verification and Disputes |
| US-032 | Advanced Map Navigation |
| US-033 | Real-Time Geofencing |
| US-034 | Physical Smart-Lock Integration |
| US-035 | Admin Analytics |

</details>

### Endpoints → user stories
| Endpoint | Access | User stories |
|----------|--------|--------------|
| POST /api/auth/register | public | US-001 University Email Login, US-021 Basic Security and Permissions |
| POST /api/auth/login | public | US-001 University Email Login, US-021 Basic Security and Permissions |
| GET /api/users/me | JWT | US-014 Basic Settings, US-022 Account Privacy |
| PATCH /api/users/me | JWT | US-014 Basic Settings |
| GET /api/users/me/stats | JWT | US-017 Ride Completion Confirmation |
| GET /api/stations | JWT | US-004 Parking Stations |
| POST /api/stations | admin | US-004 Parking Stations, US-019 Admin Dashboard |
| GET /api/bikes | JWT | US-002 Available Bikes Map |
| POST /api/bikes | admin | US-019 Admin Dashboard, US-003 QR-Code Bike Unlocking |
| PATCH /api/bikes/:id/status | admin | US-030 Maintenance Management, US-019 Admin Dashboard |
| POST /api/bikes/:id/unlock | rider | US-003 QR-Code Bike Unlocking, US-010 One-Time Rental, US-015 Prevent Two Users from Renting the Same Bike, US-016 One Active Ride per User |
| GET /api/bikes/:id/lock-status | device | US-034 Physical Smart-Lock Integration |
| POST /api/bikes/:id/location | device | US-002 Available Bikes Map, US-033 Real-Time Geofencing |
| GET /api/bikes/:id/location | JWT | US-002 Available Bikes Map |
| POST /api/rentals/:id/end | JWT | US-017 Ride Completion Confirmation, US-018 Return-Location Validation, US-007 Ride Cost Calculation, US-011 Start and End Destinations |
| GET /api/rentals/history | JWT | US-010 One-Time Rental, US-011 Start and End Destinations |
| POST /api/reports | JWT | US-012 Broken-Bike Support |
| GET /api/reports | admin | US-031 Damage Verification and Disputes, US-019 Admin Dashboard |
| GET /api/admin/stats | admin | US-019 Admin Dashboard, US-035 Admin Analytics |

US-030 (Maintenance Management) and US-034 (Physical Smart-Lock Integration) are "later" objectives in M1; the Milestone 3 brief requires their endpoints now, so they are delivered early.

## Frontend (Milestone 4)
React app made with Vite, in the `frontend/` folder. It talks only to the Express API above.

### How to run
1. Start the API first (see Backend, `npm run dev` in the repo root).
2. In a second terminal: `cd frontend`, then `npm install` (needs Node.js 22.22 or newer)
3. Copy `frontend/.env.example` to `frontend/.env`. `VITE_API_URL` is the address of the API; the default is right for a local API.
4. `npm run dev`, then open http://localhost:5173
5. Production build: `npm run build`, then `npm run preview` (http://localhost:4173)
6. Automated tests: `npm test` (inside `frontend/`; no API or database needed)

Deployed link: https://smart-bike-rental-pedal-tech-kihm.vercel.app

### Try it
With the seeded database and the API running:
1. **Rider:** create an account in the app. Choose a station, then a bike, then **Unlock**.
2. Scan the bike's QR code or type it. Bikes 1, 2 and 3 are free at the start, with the codes `QR-0001`, `QR-0002` and `QR-0003`. Browsers only allow the camera on `localhost` or over HTTPS; typing the code always works.
3. To see the bike move on the map, run `npm run device -- <bikeId>` in the repo root during the ride (see Backend, step 7).
4. Choose a return station and end the ride. The summary shows the distance, CO2 saved, calories, time and cost in EGP, and the ride appears in **History**.
5. **Profile** shows your totals and lets you change your name and phone number. **Report** sends a damage report about a bike.
6. **Admin:** register a second account, run `UPDATE users SET role = 'admin' WHERE email = '...';` in pgAdmin, and log in again. Admins get their own menu and can't unlock bikes. There you can see the statistics, add a station, add a bike and print its QR code, change a bike's status and read the damage reports.

### PWA (install and offline use)
- **Try it:** the service worker only exists in the built app, so use `npm run build` and `npm run preview`, not `npm run dev`. While online, log in and open each page once. Then go offline (browser DevTools: Network, Offline) and reload.
- **Install:** Chrome and Edge show an **Install app** button. On an iPhone use Share, then Add to Home Screen. Phones need the app on HTTPS.
- **Works offline:** the app opens with the last saved stations, bikes, rides and profile, and a banner says that the data is saved. A page that can't be loaded shows `offline.html`.
- **Needs internet:** unlocking a bike, ending a ride, sending a report and every other change. Only GET requests are saved; nothing is sent later by itself.
- **Where:** the manifest and the caching rules are in `vite.config.js`.

### Structure
```
frontend/
|-- index.html  vite.config.js
|-- public/             icons/, offline.html, favicon
|-- src/
|   |-- main.jsx  App.jsx         all routes
|   |-- api/client.js             the one Axios instance, errorMessage()
|   |-- context/AuthContext.jsx   user (id, role), login(), logout()
|   |-- styles/                   tokens.css (colours), app.css (shared classes)
|   |-- components/               ProtectedRoute, Page, Navbar, OfflineBanner, InstallButton, AuthCard
|   `-- pages/                    one file per page (some with their own .css), admin pages in admin/
`-- tests/              Vitest + Testing Library
```
- **Token:** login stores the JWT in `localStorage` and `api/client.js` adds it to every request. When the API answers 401 to that token, or the token expires, the user is logged out and sent to `/login`.
- **Routes:** without a login every page redirects to `/login`; a rider who opens an `/admin` page is sent to `/stations`. This is only for user experience: the real protection is `authenticate` and `authorize('admin')` in the API.
- **Adding to a page:** edit only that page's file (its route and menu entry already exist). Use `api.get(...)` / `api.post(...)` from `api/client.js`, show `errorMessage(err)` when a request fails, and wrap the content in `<Page title="...">`.
- **Caching rule for the PWA:** name every cache that holds API data `api-...`. Logging out deletes those caches, so the next person on the same phone can't see the previous user's data.

### Pages → user stories
| Page | Route | API calls | Access | User stories | Status |
|------|-------|-----------|--------|--------------|--------|
| Register | `/register` | POST /api/auth/register | public | US-001, US-021 | done |
| Login | `/login` | POST /api/auth/login | public | US-001, US-021 | done |
| Stations | `/stations` | GET /api/stations | rider | US-004 | done |
| Bikes | `/bikes` | GET /api/bikes, GET /api/stations | rider | US-002 | done |
| Unlock (QR) | `/unlock/:bikeId` | POST /api/bikes/:id/unlock | rider | US-003, US-010, US-015, US-016 | done |
| Active ride | `/ride` | GET /api/rentals/history, GET /api/stations, GET /api/bikes/:id/location, POST /api/rentals/:id/end | rider | US-007, US-011, US-017, US-018 | done |
| History | `/history` | GET /api/rentals/history | rider | US-010, US-011 | done |
| Profile & stats | `/profile` | GET/PATCH /api/users/me, GET /api/users/me/stats | rider | US-014, US-017, US-022 | done |
| Report damage | `/report` | GET /api/bikes, POST /api/reports | rider | US-012 | done |
| Admin: stations | `/admin/stations` | GET/POST /api/stations | admin | US-004, US-019 | done |
| Admin: bikes | `/admin/bikes` | GET/POST /api/bikes, PATCH /api/bikes/:id/status, GET /api/stations | admin | US-019, US-030 | done |
| Admin: reports | `/admin/reports` | GET /api/reports | admin | US-019, US-031 | done |
| Admin: statistics | `/admin/stats` | GET /api/admin/stats | admin | US-019, US-035 | done |
| Offline page | `/offline.html` | none (static) | public | no story (PWA requirement) | done |
