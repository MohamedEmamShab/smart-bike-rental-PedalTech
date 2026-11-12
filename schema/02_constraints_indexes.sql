-- 02_constraints_indexes.sql  (run after 01)

-- Prevent Duplicate Rentals: a bike can have only ONE active rental
CREATE UNIQUE INDEX uq_rentals_one_active_per_bike
    ON rentals(bike_id) WHERE status = 'active';

-- One Active Ride per User
CREATE UNIQUE INDEX uq_rentals_one_active_per_user
    ON rentals(user_id) WHERE status = 'active';

-- One active subscription per user
CREATE UNIQUE INDEX uq_subscriptions_one_active_per_user
    ON subscriptions(user_id) WHERE status = 'active';

-- Foreign-key and search indexes
CREATE INDEX idx_verification_codes_user ON verification_codes(user_id);
CREATE INDEX idx_bikes_station           ON bikes(station_id);
CREATE INDEX idx_bikes_status            ON bikes(status);
CREATE INDEX idx_bike_locations_bike     ON bike_locations(bike_id, recorded_at);
CREATE INDEX idx_rentals_user            ON rentals(user_id);
CREATE INDEX idx_rentals_bike            ON rentals(bike_id);
CREATE INDEX idx_wallet_tx_wallet        ON wallet_transactions(wallet_id);
CREATE INDEX idx_support_tickets_user    ON support_tickets(user_id);
CREATE INDEX idx_support_updates_ticket  ON support_ticket_updates(support_ticket_id);
CREATE INDEX idx_maintenance_bike        ON maintenance_records(bike_id);
CREATE INDEX idx_damage_reports_bike     ON damage_reports(bike_id);
CREATE INDEX idx_fines_user              ON fines(user_id);
Script 3: sample data
sql
-- 03_seed_data.sql  (run after 01 and 02)
INSERT INTO users (email, password_hash, full_name, phone, date_of_birth, role, is_university_member) VALUES
 ('ahmed@giu-uni.de',  'hash_1', 'Ahmed Samir',   '+20 111 000 0001', '2004-03-12', 'rider',   TRUE),
 ('sara@giu-uni.de',   'hash_2', 'Sara Mostafa',  '+20 111 000 0002', '2005-07-01', 'rider',   TRUE),
 ('omar@gmail.com',    'hash_3', 'Omar Khaled',   '+20 111 000 0003', '2003-11-30', 'rider',   FALSE),
 ('admin@giu-uni.de',  'hash_4', 'Mona Admin',    NULL,               '1990-01-15', 'admin',   TRUE),
 ('support@giu-uni.de','hash_5', 'Karim Support', NULL,               '1995-05-20', 'support', TRUE);

INSERT INTO verification_codes (user_id, code, expires_at, used_at) VALUES
 (1, '482913', NOW() + INTERVAL '10 minutes', NOW()),
 (2, '120344', NOW() + INTERVAL '10 minutes', NULL),
 (3, '998120', NOW() - INTERVAL '1 hour',    NULL);

INSERT INTO password_reset_tokens (user_id, token_hash, expires_at) VALUES
 (1, 'reset_hash_a', NOW() + INTERVAL '1 hour'),
 (2, 'reset_hash_b', NOW() + INTERVAL '1 hour'),
 (3, 'reset_hash_c', NOW() + INTERVAL '1 hour');

INSERT INTO user_settings (user_id, language, notifications_enabled) VALUES
 (1, 'en', TRUE), (2, 'ar', TRUE), (3, 'en', FALSE);

INSERT INTO stations (name, latitude, longitude, capacity, status) VALUES
 ('GIU Main Gate',   30.014400, 31.741500, 20, 'active'),
 ('GIU Library',     30.013900, 31.742100, 15, 'active'),
 ('Fifth Settlement',30.008100, 31.428500, 12, 'maintenance');

INSERT INTO bikes (station_id, qr_code, lock_device_id, is_locked, status) VALUES
 (1,    'QR-0001', 'LOCK-A1', TRUE,  'available'),
 (1,    'QR-0002', 'LOCK-A2', TRUE,  'available'),
 (2,    'QR-0003', 'LOCK-A3', TRUE,  'available'),
 (NULL, 'QR-0004', 'LOCK-A4', FALSE, 'rented'),
 (3,    'QR-0005', NULL,      TRUE,  'maintenance');

INSERT INTO zones (name, zone_type, center_latitude, center_longitude, radius_m) VALUES
 ('Campus riding area',  'green', 30.014000, 31.741800, 800),
 ('Main road',           'red',   30.016500, 31.745000, 150),
 ('Sports field',        'red',   30.012000, 31.740000, 100);

INSERT INTO bike_locations (bike_id, latitude, longitude) VALUES
 (1, 30.014400, 31.741500),
 (3, 30.013900, 31.742100),
 (4, 30.015000, 31.743000),
 (4, 30.016500, 31.745000);

INSERT INTO discounts (name, percentage, requires_university_member, is_active) VALUES
 ('University discount', 20.00, TRUE,  TRUE),
 ('Welcome offer',       10.00, FALSE, TRUE),
 ('Old promo',            5.00, FALSE, FALSE);

INSERT INTO pricing_tiers (from_minute, to_minute, price_per_minute) VALUES
 (0, 30, 1.00), (31, 60, 1.50), (61, NULL, 2.00);

INSERT INTO wallets (user_id, balance) VALUES (1, 180.00), (2, 0.00), (3, 50.00);

INSERT INTO subscription_plans (name, price, duration_days, discount_id) VALUES
 ('Monthly',  200.00,  30, 1),
 ('Semester', 700.00, 120, 1),
 ('Weekly',    60.00,   7, NULL);

INSERT INTO subscriptions (user_id, subscription_plan_id, start_date, end_date, status) VALUES
 (1, 1, '2026-11-01', '2026-12-01', 'active'),
 (2, 3, '2026-10-01', '2026-10-08', 'expired'),
 (3, 2, '2026-09-01', '2026-12-30', 'cancelled');

INSERT INTO rentals (user_id, bike_id, start_station_id, end_station_id, discount_id, subscription_id,
                     start_time, end_time, total_cost, outstanding_amount, status) VALUES
 (1, 1, 1, 2, 1,    1,    '2026-11-02 08:00', '2026-11-02 08:25', 20.00, 0.00, 'completed'),
 (2, 3, 2, 2, NULL, NULL, '2026-11-03 17:10', '2026-11-03 17:40', 30.00, 5.00, 'completed'),
 (3, 4, 2, NULL, NULL, NULL, '2026-11-09 09:00', NULL, NULL,         0.00, 'active');

INSERT INTO zone_alerts (bike_location_id, rental_id, zone_id, alert_type) VALUES
 (4, 3, 2, 'entered_red_zone'),
 (3, 3, 1, 'left_green_zone'),
 (4, 3, NULL, 'possible_theft');

INSERT INTO ratings (rental_id, score, comment) VALUES
 (1, 5, 'Smooth ride'), (2, 4, 'Seat was a bit low');

INSERT INTO support_tickets (user_id, bike_id, rental_id, assigned_to, category, description, status, resolved_at) VALUES
 (2, 5, 2,    5,    'broken_bike', 'Chain came off during the ride', 'in_progress', NULL),
 (1, NULL, NULL, NULL, 'wallet',   'Top-up not shown in balance',     'open',        NULL),
 (3, 4, 3,    5,    'other',       'Lock beeps constantly',           'resolved',    NOW());

INSERT INTO support_ticket_updates (support_ticket_id, updated_by, status, note) VALUES
 (1, 5, 'open',        'Ticket received'),
 (1, 5, 'in_progress', 'Mechanic assigned'),
 (3, 5, 'resolved',    'Lock battery replaced');

INSERT INTO maintenance_records (bike_id, support_ticket_id, assigned_to, description, status, completed_at) VALUES
 (5, 1, 4,    'Replace chain',          'in_progress', NULL),
 (4, 3, 4,    'Replace lock battery',   'completed',   NOW()),
 (2, NULL, NULL, 'Routine inspection',  'open',        NULL);

INSERT INTO damage_reports (bike_id, rental_id, reported_by, verified_by, description, status, verified_at) VALUES
 (5, 2, 5, 4,    'Bent front wheel',  'verified', NOW()),
 (1, 1, 5, NULL, 'Scratched frame',   'reported', NULL),
 (3, 2, 5, 4,    'Cosmetic scratch',  'rejected', NOW());

INSERT INTO fines (damage_report_id, user_id, amount, status) VALUES
 (1, 2, 50.00, 'disputed');

INSERT INTO fine_disputes (fine_id, reviewed_by, reason, status) VALUES
 (1, NULL, 'The wheel was already bent when I unlocked it', 'open');

INSERT INTO wallet_transactions (wallet_id, rental_id, subscription_id, fine_id, amount, transaction_type) VALUES
 (1, NULL, NULL, NULL, 400.00, 'top_up'),
 (1, NULL, 1,    NULL, 200.00, 'subscription'),
 (1, 1,    NULL, NULL,  20.00, 'ride_charge'),
 (2, NULL, NULL, NULL,  25.00, 'top_up'),
 (2, 2,    NULL, NULL,  25.00, 'ride_charge'),
 (3, NULL, NULL, NULL,  50.00, 'top_up');

INSERT INTO safety_notices (title, content, is_dismissible) VALUES
 ('Wear a helmet',       'Always wear a helmet while riding.',      TRUE),
 ('Follow traffic rules','Ride only inside the green zones.',       FALSE),
 ('Parking',             'Return the bike to a station to end the ride.', TRUE);

INSERT INTO safety_notice_dismissals (user_id, safety_notice_id) VALUES
 (1, 1), (1, 3), (2, 1);