# Smart Bike Rental App - PedalTech
Software Engineering - GIU Cairo - Milestones 2 & 3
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

The seeded users have placeholder password hashes and cannot log in. Register through `POST /api/auth/register`, then promote an admin in pgAdmin with `UPDATE users SET role = 'admin' WHERE email = '...';` and log in again.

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
```
Middleware order in `app.js`: helmet → cors → morgan → JSON body (100 kb) → routes → 404 → error handler. Login and register are rate-limited (20 attempts / 15 min per IP).

### Postman
Collection link: _to be added_ · exported collection: `postman/`

### Endpoints → user stories
| Endpoint | Access | User story |
|----------|--------|------------|
| POST /api/auth/register | public | University Email Login |
| POST /api/auth/login | public | University Email Login, Basic Security and Permissions |
| GET /api/users/me | JWT | Basic Settings, Account Privacy |
| PATCH /api/users/me | JWT | Basic Settings |
| GET /api/users/me/stats | JWT | Ride Completion Confirmation |
| GET /api/stations | JWT | Parking Stations |
| POST /api/stations | admin | Parking Stations, Admin Dashboard |
| GET /api/bikes | JWT | Available Bikes Map |
| POST /api/bikes | admin | Admin Dashboard, QR-Code Bike Unlocking |
| PATCH /api/bikes/:id/status | admin | Maintenance Management |
| POST /api/bikes/:id/unlock | rider | QR-Code Bike Unlocking, Prevent Duplicate Rentals, One Active Ride per User |
| GET /api/bikes/:id/lock-status | device | Physical Smart-Lock Integration |
| POST /api/bikes/:id/location | device | Available Bikes Map, Real-Time Geofencing |
| GET /api/bikes/:id/location | JWT | Available Bikes Map |
| POST /api/rentals/:id/end | JWT | Ride Completion Confirmation, Return-Location Validation, Ride Cost Calculation |
| GET /api/rentals/history | JWT | One-Time Rental |
| POST /api/reports | JWT | Broken-Bike Support, Damage Verification and Disputes |
| GET /api/reports | admin | Damage Verification and Disputes |
| GET /api/admin/stats | admin | Admin Dashboard |

