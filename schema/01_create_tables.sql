sql
-- =====================================================================
-- Smart Bike Rental App - Milestone 2
-- 01_create_tables.sql  (run on an EMPTY database: smart_bike_rental)
-- Tables are created in dependency order (referenced tables first).
-- Covers the full Milestone 1 backlog (Version 1 + Later objectives).
-- =====================================================================

-- ---------- ACCOUNTS ----------
-- users: riders, admins and support staff share one login table
CREATE TABLE users (
    user_id              SERIAL PRIMARY KEY,
    email                VARCHAR(255) NOT NULL UNIQUE,            -- university email (University Login)
    password_hash        VARCHAR(255) NOT NULL,
    full_name            VARCHAR(100) NOT NULL,
    phone                VARCHAR(20),
    date_of_birth        DATE NOT NULL
                         CHECK (date_of_birth <= (CURRENT_DATE - INTERVAL '15 years')),  -- minimum age 15
    role                 VARCHAR(10) NOT NULL DEFAULT 'rider'
                         CHECK (role IN ('rider', 'admin', 'support')),
    is_university_member BOOLEAN NOT NULL DEFAULT TRUE,           -- eligible for Student Discount
    is_active            BOOLEAN NOT NULL DEFAULT TRUE,
    deleted_at           TIMESTAMP,                               -- Account Privacy: soft account deletion
    created_at           TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE TABLE verification_codes (
    verification_code_id SERIAL PRIMARY KEY,
    user_id              INT NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,  -- codes are meaningless without the user
    code                 CHAR(6) NOT NULL,
    expires_at           TIMESTAMP NOT NULL,
    used_at              TIMESTAMP,
    created_at           TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE TABLE password_reset_tokens (
    password_reset_token_id SERIAL PRIMARY KEY,
    user_id      INT NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,          -- tokens die with the user
    token_hash   VARCHAR(255) NOT NULL UNIQUE,
    expires_at   TIMESTAMP NOT NULL,
    used_at      TIMESTAMP,
    created_at   TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE TABLE user_settings (
    user_setting_id       SERIAL PRIMARY KEY,
    user_id               INT NOT NULL UNIQUE REFERENCES users(user_id) ON DELETE CASCADE, -- UNIQUE = 1:1, settings die with user
    language              VARCHAR(10) NOT NULL DEFAULT 'en',
    notifications_enabled BOOLEAN NOT NULL DEFAULT TRUE
);

-- ---------- BIKES, STATIONS, ZONES ----------
CREATE TABLE stations (
    station_id  SERIAL PRIMARY KEY,
    name        VARCHAR(100) NOT NULL UNIQUE,
    latitude    NUMERIC(9,6) NOT NULL CHECK (latitude  BETWEEN -90  AND 90),
    longitude   NUMERIC(9,6) NOT NULL CHECK (longitude BETWEEN -180 AND 180),
    capacity    INT NOT NULL CHECK (capacity > 0),
    status      VARCHAR(15) NOT NULL DEFAULT 'active'
                CHECK (status IN ('active', 'inactive', 'maintenance'))
);

CREATE TABLE bikes (
    bike_id         SERIAL PRIMARY KEY,
    -- SET NULL: removing a station must not delete its bikes, they just become undocked
    station_id      INT REFERENCES stations(station_id) ON DELETE SET NULL,   -- NULL while out on a ride
    qr_code         VARCHAR(50) NOT NULL UNIQUE,
    lock_device_id  VARCHAR(50) UNIQUE,                                       -- Physical Smart-Lock Integration
    is_locked       BOOLEAN NOT NULL DEFAULT TRUE,
    status          VARCHAR(15) NOT NULL DEFAULT 'available'
                    CHECK (status IN ('available', 'rented', 'broken', 'stolen', 'maintenance')),
    created_at      TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE TABLE zones (
    zone_id           SERIAL PRIMARY KEY,
    name              VARCHAR(100) NOT NULL,
    zone_type         VARCHAR(5) NOT NULL CHECK (zone_type IN ('green', 'red')),  -- green = riding allowed, red = prohibited
    center_latitude   NUMERIC(9,6) NOT NULL CHECK (center_latitude  BETWEEN -90  AND 90),
    center_longitude  NUMERIC(9,6) NOT NULL CHECK (center_longitude BETWEEN -180 AND 180),
    radius_m          INT NOT NULL CHECK (radius_m > 0),
    is_active         BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE bike_locations (
    bike_location_id SERIAL PRIMARY KEY,
    bike_id          INT NOT NULL REFERENCES bikes(bike_id) ON DELETE CASCADE,  -- GPS history is only useful with its bike
    latitude         NUMERIC(9,6) NOT NULL CHECK (latitude  BETWEEN -90  AND 90),
    longitude        NUMERIC(9,6) NOT NULL CHECK (longitude BETWEEN -180 AND 180),
    recorded_at      TIMESTAMP NOT NULL DEFAULT NOW()
);

-- ---------- PRICING ----------
CREATE TABLE discounts (
    discount_id               SERIAL PRIMARY KEY,
    name                      VARCHAR(50) NOT NULL UNIQUE,
    percentage                NUMERIC(5,2) NOT NULL CHECK (percentage > 0 AND percentage <= 100),
    requires_university_member BOOLEAN NOT NULL DEFAULT TRUE,
    is_active                 BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE pricing_tiers (
    pricing_tier_id  SERIAL PRIMARY KEY,
    from_minute      INT NOT NULL CHECK (from_minute >= 0),
    to_minute        INT,                                  -- NULL = no upper limit
    price_per_minute NUMERIC(8,2) NOT NULL CHECK (price_per_minute >= 0),
    CHECK (to_minute IS NULL OR to_minute > from_minute)
);

-- ---------- WALLET ----------
CREATE TABLE wallets (
    wallet_id  SERIAL PRIMARY KEY,
    user_id    INT NOT NULL UNIQUE REFERENCES users(user_id) ON DELETE RESTRICT,  -- UNIQUE = 1:1; keep money records
    balance    NUMERIC(10,2) NOT NULL DEFAULT 0 CHECK (balance >= 0)             -- never negative; debt is stored on the rental
);

-- ---------- SUBSCRIPTIONS ----------
CREATE TABLE subscription_plans (
    subscription_plan_id SERIAL PRIMARY KEY,
    name                 VARCHAR(50) NOT NULL UNIQUE,
    price                NUMERIC(8,2) NOT NULL CHECK (price >= 0),
    duration_days        INT NOT NULL CHECK (duration_days > 0),
    discount_id          INT REFERENCES discounts(discount_id) ON DELETE SET NULL  -- plan keeps existing if the discount is removed
);

CREATE TABLE subscriptions (
    subscription_id      SERIAL PRIMARY KEY,
    user_id              INT NOT NULL REFERENCES users(user_id) ON DELETE RESTRICT,
    subscription_plan_id INT NOT NULL REFERENCES subscription_plans(subscription_plan_id) ON DELETE RESTRICT,
    start_date           DATE NOT NULL,
    end_date             DATE NOT NULL,
    status               VARCHAR(10) NOT NULL DEFAULT 'active'
                         CHECK (status IN ('active', 'expired', 'cancelled')),
    CHECK (end_date > start_date)
);

-- ---------- RENTALS ----------
CREATE TABLE rentals (
    rental_id          SERIAL PRIMARY KEY,
    -- RESTRICT: ride history must never disappear with its parents
    user_id            INT NOT NULL REFERENCES users(user_id)       ON DELETE RESTRICT,
    bike_id            INT NOT NULL REFERENCES bikes(bike_id)       ON DELETE RESTRICT,
    start_station_id   INT NOT NULL REFERENCES stations(station_id) ON DELETE RESTRICT,
    end_station_id     INT REFERENCES stations(station_id)          ON DELETE RESTRICT,   -- FK to stations = Return-Location Validation
    discount_id        INT REFERENCES discounts(discount_id)        ON DELETE SET NULL,   -- keep the ride if the discount is removed
    subscription_id    INT REFERENCES subscriptions(subscription_id) ON DELETE SET NULL,  -- NULL = One-Time Rental
    start_time         TIMESTAMP NOT NULL DEFAULT NOW(),
    end_time           TIMESTAMP,
    total_cost         NUMERIC(10,2) CHECK (total_cost >= 0),
    outstanding_amount NUMERIC(10,2) NOT NULL DEFAULT 0 CHECK (outstanding_amount >= 0),  -- Outstanding Ride Balance
    status             VARCHAR(10) NOT NULL DEFAULT 'active'
                       CHECK (status IN ('active', 'completed', 'cancelled')),
    CHECK (end_time IS NULL OR end_time > start_time),
    -- Ride Completion Confirmation: a completed ride must have its final details saved
    CHECK (status <> 'completed' OR (end_time IS NOT NULL AND end_station_id IS NOT NULL AND total_cost IS NOT NULL)),
    CHECK (total_cost IS NULL OR outstanding_amount <= total_cost)
);

CREATE TABLE zone_alerts (
    zone_alert_id    SERIAL PRIMARY KEY,
    bike_location_id INT NOT NULL REFERENCES bike_locations(bike_location_id) ON DELETE CASCADE, -- alert belongs to its GPS reading (bike is found through it)
    rental_id        INT REFERENCES rentals(rental_id) ON DELETE SET NULL,                      -- keep alert if the ride record goes
    zone_id          INT REFERENCES zones(zone_id) ON DELETE SET NULL,
    alert_type       VARCHAR(20) NOT NULL
                     CHECK (alert_type IN ('left_green_zone', 'entered_red_zone', 'possible_theft')),
    sent_at          TIMESTAMP NOT NULL DEFAULT NOW(),
    resolved_at      TIMESTAMP
);

CREATE TABLE ratings (
    rating_id   SERIAL PRIMARY KEY,
    rental_id   INT NOT NULL UNIQUE REFERENCES rentals(rental_id) ON DELETE CASCADE,  -- UNIQUE = at most one rating per ride
    score       INT NOT NULL CHECK (score BETWEEN 1 AND 5),
    comment     TEXT,
    created_at  TIMESTAMP NOT NULL DEFAULT NOW()
);

-- ---------- SUPPORT, DAMAGE, MAINTENANCE ----------
CREATE TABLE support_tickets (
    support_ticket_id SERIAL PRIMARY KEY,
    user_id           INT NOT NULL REFERENCES users(user_id) ON DELETE RESTRICT,
    bike_id           INT REFERENCES bikes(bike_id)          ON DELETE SET NULL,   -- keep ticket if bike is removed
    rental_id         INT REFERENCES rentals(rental_id)      ON DELETE SET NULL,
    assigned_to       INT REFERENCES users(user_id)          ON DELETE SET NULL,   -- support user may leave
    category          VARCHAR(15) NOT NULL
                      CHECK (category IN ('broken_bike', 'stolen_bike', 'wallet', 'account', 'other')),
    description       TEXT NOT NULL,
    status            VARCHAR(12) NOT NULL DEFAULT 'open'
                      CHECK (status IN ('open', 'in_progress', 'resolved')),
    created_at        TIMESTAMP NOT NULL DEFAULT NOW(),
    resolved_at       TIMESTAMP
);

CREATE TABLE support_ticket_updates (     -- Support Ticket Tracking: progress history
    support_ticket_update_id SERIAL PRIMARY KEY,
    support_ticket_id        INT NOT NULL REFERENCES support_tickets(support_ticket_id) ON DELETE CASCADE, -- history dies with ticket
    updated_by               INT NOT NULL REFERENCES users(user_id) ON DELETE RESTRICT,
    status                   VARCHAR(12) NOT NULL CHECK (status IN ('open', 'in_progress', 'resolved')),
    note                     TEXT,
    created_at               TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE TABLE maintenance_records (
    maintenance_record_id SERIAL PRIMARY KEY,
    bike_id               INT NOT NULL REFERENCES bikes(bike_id) ON DELETE RESTRICT,          -- keep repair history
    support_ticket_id     INT REFERENCES support_tickets(support_ticket_id) ON DELETE SET NULL,
    assigned_to           INT REFERENCES users(user_id) ON DELETE SET NULL,
    description           TEXT NOT NULL,
    status                VARCHAR(12) NOT NULL DEFAULT 'open'
                          CHECK (status IN ('open', 'in_progress', 'completed')),
    started_at            TIMESTAMP NOT NULL DEFAULT NOW(),
    completed_at          TIMESTAMP
);

CREATE TABLE damage_reports (             -- Damage Verification: staff review reported damage
    damage_report_id SERIAL PRIMARY KEY,
    bike_id          INT NOT NULL REFERENCES bikes(bike_id)   ON DELETE RESTRICT,
    rental_id        INT REFERENCES rentals(rental_id)        ON DELETE SET NULL,
    reported_by      INT NOT NULL REFERENCES users(user_id)   ON DELETE RESTRICT,
    verified_by      INT REFERENCES users(user_id)            ON DELETE SET NULL,
    description      TEXT NOT NULL,
    status           VARCHAR(10) NOT NULL DEFAULT 'reported'
                     CHECK (status IN ('reported', 'verified', 'rejected')),
    created_at       TIMESTAMP NOT NULL DEFAULT NOW(),
    verified_at      TIMESTAMP
);

CREATE TABLE fines (                      -- Damage Fines: only for verified damage (bike is found via the report)
    fine_id          SERIAL PRIMARY KEY,
    damage_report_id INT NOT NULL REFERENCES damage_reports(damage_report_id) ON DELETE RESTRICT,
    user_id          INT NOT NULL REFERENCES users(user_id) ON DELETE RESTRICT,
    amount           NUMERIC(10,2) NOT NULL CHECK (amount > 0),
    status           VARCHAR(10) NOT NULL DEFAULT 'unpaid'
                     CHECK (status IN ('unpaid', 'paid', 'disputed', 'waived')),
    created_at       TIMESTAMP NOT NULL DEFAULT NOW()
);

CREATE TABLE fine_disputes (
    fine_dispute_id SERIAL PRIMARY KEY,
    fine_id         INT NOT NULL REFERENCES fines(fine_id) ON DELETE CASCADE,         -- dispute is part of the fine
    reviewed_by     INT REFERENCES users(user_id) ON DELETE SET NULL,
    reason          TEXT NOT NULL,
    status          VARCHAR(10) NOT NULL DEFAULT 'open'
                    CHECK (status IN ('open', 'accepted', 'rejected')),
    created_at      TIMESTAMP NOT NULL DEFAULT NOW(),
    resolved_at     TIMESTAMP
);

-- wallet_transactions comes after rentals, subscriptions and fines because it points to them
CREATE TABLE wallet_transactions (        -- Wallet Transaction History
    wallet_transaction_id SERIAL PRIMARY KEY,
    wallet_id             INT NOT NULL REFERENCES wallets(wallet_id) ON DELETE RESTRICT,  -- never lose financial history
    rental_id             INT REFERENCES rentals(rental_id)             ON DELETE SET NULL,
    subscription_id       INT REFERENCES subscriptions(subscription_id) ON DELETE SET NULL,
    fine_id               INT REFERENCES fines(fine_id)                 ON DELETE SET NULL,
    amount                NUMERIC(10,2) NOT NULL CHECK (amount > 0),    -- direction comes from transaction_type
    transaction_type      VARCHAR(20) NOT NULL
                          CHECK (transaction_type IN ('top_up', 'ride_charge', 'subscription', 'fine', 'outstanding_payment')),
    created_at            TIMESTAMP NOT NULL DEFAULT NOW()
);

-- ---------- SAFETY NOTICES ----------
CREATE TABLE safety_notices (
    safety_notice_id SERIAL PRIMARY KEY,
    title            VARCHAR(100) NOT NULL,
    content          TEXT NOT NULL,
    is_dismissible   BOOLEAN NOT NULL DEFAULT TRUE,
    is_active        BOOLEAN NOT NULL DEFAULT TRUE,
    created_at       TIMESTAMP NOT NULL DEFAULT NOW()
);

-- junction table: resolves users (N) <-> safety_notices (M)
CREATE TABLE safety_notice_dismissals (
    user_id          INT NOT NULL REFERENCES users(user_id)                     ON DELETE CASCADE,
    safety_notice_id INT NOT NULL REFERENCES safety_notices(safety_notice_id)   ON DELETE CASCADE,
    dismissed_at     TIMESTAMP NOT NULL DEFAULT NOW(),
    PRIMARY KEY (user_id, safety_notice_id)
);