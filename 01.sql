-- =====================================================================
-- 01_schema.sql
-- PostgreSQL schema for a campus bike-sharing system.
-- Run this first in a NEW/EMPTY database.
-- =====================================================================

CREATE TABLE users (
    user_id SERIAL PRIMARY KEY,
    email VARCHAR(255) NOT NULL UNIQUE,
    password_hash TEXT NOT NULL,
    full_name VARCHAR(150) NOT NULL,
    phone VARCHAR(30),
    date_of_birth DATE,
    role VARCHAR(20) NOT NULL CHECK (role IN ('rider', 'admin', 'company')),
    is_university_member BOOLEAN NOT NULL DEFAULT FALSE
);

CREATE TABLE verification_codes (
    verification_code_id SERIAL PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
    code VARCHAR(20) NOT NULL,
    expires_at TIMESTAMP NOT NULL,
    used_at TIMESTAMP
);

CREATE TABLE password_reset_tokens (
    password_reset_token_id SERIAL PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
    token_hash TEXT NOT NULL,
    expires_at TIMESTAMP NOT NULL,
    used_at TIMESTAMP
);

CREATE TABLE user_settings (
    user_setting_id SERIAL PRIMARY KEY,
    user_id INTEGER NOT NULL UNIQUE REFERENCES users(user_id) ON DELETE CASCADE,
    language VARCHAR(10) NOT NULL DEFAULT 'en',
    notifications_enabled BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE safety_notices (
    safety_notice_id SERIAL PRIMARY KEY,
    title VARCHAR(200) NOT NULL,
    content TEXT NOT NULL,
    is_dismissible BOOLEAN NOT NULL DEFAULT TRUE,
    is_active BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE safety_notice_dismissals (
    safety_notice_dismissal_id SERIAL PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
    safety_notice_id INTEGER NOT NULL REFERENCES safety_notices(safety_notice_id) ON DELETE CASCADE,
    dismissed_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE (user_id, safety_notice_id)
);

CREATE TABLE wallets (
    wallet_id SERIAL PRIMARY KEY,
    user_id INTEGER NOT NULL UNIQUE REFERENCES users(user_id) ON DELETE CASCADE,
    balance NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (balance >= 0)
);

CREATE TABLE discounts (
    discount_id SERIAL PRIMARY KEY,
    name VARCHAR(120) NOT NULL,
    percentage NUMERIC(5,2) NOT NULL CHECK (percentage >= 0 AND percentage <= 100),
    requires_university_member BOOLEAN NOT NULL DEFAULT FALSE,
    is_active BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE pricing_tiers (
    pricing_tier_id SERIAL PRIMARY KEY,
    from_minute INTEGER NOT NULL CHECK (from_minute >= 0),
    to_minute INTEGER,
    price_per_minute NUMERIC(10,2) NOT NULL CHECK (price_per_minute >= 0),
    CHECK (to_minute IS NULL OR to_minute >= from_minute)
);

CREATE TABLE subscription_plans (
    subscription_plan_id SERIAL PRIMARY KEY,
    discount_id INTEGER REFERENCES discounts(discount_id) ON DELETE SET NULL,
    name VARCHAR(120) NOT NULL,
    price NUMERIC(12,2) NOT NULL CHECK (price >= 0),
    duration_days INTEGER NOT NULL CHECK (duration_days > 0)
);

CREATE TABLE subscriptions (
    subscription_id SERIAL PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(user_id) ON DELETE CASCADE,
    subscription_plan_id INTEGER NOT NULL REFERENCES subscription_plans(subscription_plan_id),
    start_date DATE NOT NULL,
    end_date DATE NOT NULL,
    status VARCHAR(20) NOT NULL CHECK (status IN ('active', 'expired', 'cancelled', 'pending')),
    CHECK (end_date >= start_date)
);

CREATE TABLE stations (
    station_id SERIAL PRIMARY KEY,
    name VARCHAR(150) NOT NULL,
    latitude NUMERIC(9,6) NOT NULL CHECK (latitude BETWEEN -90 AND 90),
    longitude NUMERIC(9,6) NOT NULL CHECK (longitude BETWEEN -180 AND 180),
    capacity INTEGER NOT NULL CHECK (capacity >= 0),
    status VARCHAR(20) NOT NULL CHECK (status IN ('active', 'inactive', 'maintenance'))
);

CREATE TABLE bikes (
    bike_id SERIAL PRIMARY KEY,
    station_id INTEGER REFERENCES stations(station_id) ON DELETE SET NULL,
    qr_code VARCHAR(100) NOT NULL UNIQUE,
    lock_device_id VARCHAR(100) NOT NULL UNIQUE,
    is_locked BOOLEAN NOT NULL DEFAULT TRUE,
    status VARCHAR(20) NOT NULL CHECK (status IN ('available', 'in_use', 'broken', 'maintenance', 'inactive'))
);

CREATE TABLE bike_locations (
    bike_location_id SERIAL PRIMARY KEY,
    bike_id INTEGER NOT NULL REFERENCES bikes(bike_id) ON DELETE CASCADE,
    latitude NUMERIC(9,6) NOT NULL CHECK (latitude BETWEEN -90 AND 90),
    longitude NUMERIC(9,6) NOT NULL CHECK (longitude BETWEEN -180 AND 180),
    recorded_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE zones (
    zone_id SERIAL PRIMARY KEY,
    name VARCHAR(150) NOT NULL,
    zone_type VARCHAR(20) NOT NULL CHECK (zone_type IN ('green', 'red')),
    center_latitude NUMERIC(9,6) NOT NULL CHECK (center_latitude BETWEEN -90 AND 90),
    center_longitude NUMERIC(9,6) NOT NULL CHECK (center_longitude BETWEEN -180 AND 180),
    radius_m NUMERIC(10,2) NOT NULL CHECK (radius_m > 0),
    is_active BOOLEAN NOT NULL DEFAULT TRUE
);

CREATE TABLE rentals (
    rental_id SERIAL PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(user_id),
    bike_id INTEGER NOT NULL REFERENCES bikes(bike_id),
    start_station_id INTEGER REFERENCES stations(station_id) ON DELETE SET NULL,
    end_station_id INTEGER REFERENCES stations(station_id) ON DELETE SET NULL,
    discount_id INTEGER REFERENCES discounts(discount_id) ON DELETE SET NULL,
    subscription_id INTEGER REFERENCES subscriptions(subscription_id) ON DELETE SET NULL,
    start_time TIMESTAMP NOT NULL,
    end_time TIMESTAMP,
    total_cost NUMERIC(12,2),
    outstanding_amount NUMERIC(12,2) NOT NULL DEFAULT 0 CHECK (outstanding_amount >= 0),
    status VARCHAR(20) NOT NULL CHECK (status IN ('active', 'completed', 'cancelled')),
    CHECK (end_time IS NULL OR end_time >= start_time),
    CHECK (total_cost IS NULL OR total_cost >= 0)
);

CREATE TABLE ratings (
    rating_id SERIAL PRIMARY KEY,
    rental_id INTEGER NOT NULL UNIQUE REFERENCES rentals(rental_id) ON DELETE CASCADE,
    score INTEGER NOT NULL CHECK (score BETWEEN 1 AND 5),
    comment TEXT
);

CREATE TABLE zone_alerts (
    zone_alert_id SERIAL PRIMARY KEY,
    bike_location_id INTEGER NOT NULL REFERENCES bike_locations(bike_location_id) ON DELETE CASCADE,
    rental_id INTEGER NOT NULL REFERENCES rentals(rental_id) ON DELETE CASCADE,
    zone_id INTEGER REFERENCES zones(zone_id) ON DELETE SET NULL,
    alert_type VARCHAR(50) NOT NULL,
    sent_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    resolved_at TIMESTAMP
);

CREATE TABLE damage_reports (
    damage_report_id SERIAL PRIMARY KEY,
    bike_id INTEGER NOT NULL REFERENCES bikes(bike_id),
    rental_id INTEGER REFERENCES rentals(rental_id) ON DELETE SET NULL,
    reported_by INTEGER NOT NULL REFERENCES users(user_id),
    verified_by INTEGER REFERENCES users(user_id) ON DELETE SET NULL,
    description TEXT NOT NULL,
    status VARCHAR(20) NOT NULL CHECK (status IN ('pending', 'verified', 'rejected', 'resolved')),
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    verified_at TIMESTAMP
);

CREATE TABLE fines (
    fine_id SERIAL PRIMARY KEY,
    damage_report_id INTEGER NOT NULL REFERENCES damage_reports(damage_report_id),
    user_id INTEGER NOT NULL REFERENCES users(user_id),
    amount NUMERIC(12,2) NOT NULL CHECK (amount >= 0),
    status VARCHAR(20) NOT NULL CHECK (status IN ('unpaid', 'paid', 'disputed', 'cancelled')),
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE fine_disputes (
    fine_dispute_id SERIAL PRIMARY KEY,
    fine_id INTEGER NOT NULL REFERENCES fines(fine_id) ON DELETE CASCADE,
    reviewed_by INTEGER REFERENCES users(user_id) ON DELETE SET NULL,
    reason TEXT NOT NULL,
    status VARCHAR(20) NOT NULL CHECK (status IN ('pending', 'approved', 'rejected')),
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    resolved_at TIMESTAMP
);

CREATE TABLE wallet_transactions (
    wallet_transaction_id SERIAL PRIMARY KEY,
    wallet_id INTEGER NOT NULL REFERENCES wallets(wallet_id) ON DELETE CASCADE,
    rental_id INTEGER REFERENCES rentals(rental_id) ON DELETE SET NULL,
    subscription_id INTEGER REFERENCES subscriptions(subscription_id) ON DELETE SET NULL,
    fine_id INTEGER REFERENCES fines(fine_id) ON DELETE SET NULL,
    amount NUMERIC(12,2) NOT NULL CHECK (amount >= 0),
    transaction_type VARCHAR(30) NOT NULL CHECK (
        transaction_type IN ('top_up', 'subscription_payment', 'ride_charge', 'fine_payment', 'refund')
    ),
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE support_tickets (
    support_ticket_id SERIAL PRIMARY KEY,
    user_id INTEGER NOT NULL REFERENCES users(user_id),
    bike_id INTEGER REFERENCES bikes(bike_id) ON DELETE SET NULL,
    rental_id INTEGER REFERENCES rentals(rental_id) ON DELETE SET NULL,
    assigned_to INTEGER REFERENCES users(user_id) ON DELETE SET NULL,
    category VARCHAR(50) NOT NULL,
    description TEXT NOT NULL,
    status VARCHAR(20) NOT NULL CHECK (status IN ('open', 'in_progress', 'resolved', 'closed')),
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    resolved_at TIMESTAMP
);

CREATE TABLE support_ticket_updates (
    support_ticket_update_id SERIAL PRIMARY KEY,
    support_ticket_id INTEGER NOT NULL REFERENCES support_tickets(support_ticket_id) ON DELETE CASCADE,
    updated_by INTEGER NOT NULL REFERENCES users(user_id),
    status VARCHAR(20) NOT NULL CHECK (status IN ('open', 'in_progress', 'resolved', 'closed')),
    note TEXT,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE maintenance_records (
    maintenance_record_id SERIAL PRIMARY KEY,
    bike_id INTEGER NOT NULL REFERENCES bikes(bike_id),
    support_ticket_id INTEGER REFERENCES support_tickets(support_ticket_id) ON DELETE SET NULL,
    assigned_to INTEGER NOT NULL REFERENCES users(user_id),
    description TEXT NOT NULL,
    status VARCHAR(20) NOT NULL CHECK (status IN ('pending', 'in_progress', 'completed', 'cancelled')),
    started_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    completed_at TIMESTAMP
);