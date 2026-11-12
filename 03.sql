-- =====================================================================
-- 03_seed_data.sql
-- Run after 01_schema.sql and 02_additional_objects.sql.
-- Run only once after creating a fresh schema.
-- Passwords below are fake placeholders, not real password hashes.
-- =====================================================================

INSERT INTO users (email, password_hash, full_name, phone, date_of_birth, role, is_university_member) VALUES
('sara.ali@student.giu.example',     'hash_sara',    'Sara Ali',          '01000000001', '2004-05-12', 'rider',   TRUE),
('omar.hassan@student.giu.example',  'hash_omar',    'Omar Hassan',       '01000000002', '2003-09-03', 'rider',   TRUE),
('youssef.nabil@mail.example',       'hash_youssef', 'Youssef Nabil',     NULL,          '2000-01-20', 'rider',   FALSE),
('admin@bikes.example',              'hash_admin',   'Admin One',         '01000000004', '1990-03-15', 'admin',   FALSE),
('manager@bikes.example',            'hash_manager', 'Company Manager',   NULL,          '1985-07-01', 'company', FALSE),
('tech@bikes.example',               'hash_tech',    'Maintenance Staff', '01000000006', '1995-11-30', 'admin',   FALSE);

INSERT INTO verification_codes (user_id, code, expires_at, used_at) VALUES
(1, '123456', '2026-11-01 09:10', '2026-11-01 09:05'),
(2, '654321', '2026-11-02 10:10', '2026-11-02 10:04'),
(3, '111222', '2026-11-03 12:10', NULL);

INSERT INTO password_reset_tokens (user_id, token_hash, expires_at, used_at) VALUES
(2, 'reset_hash_1', '2026-11-05 10:00', '2026-11-05 09:40'),
(3, 'reset_hash_2', '2026-11-06 10:00', NULL);

INSERT INTO user_settings (user_id, language, notifications_enabled) VALUES
(1, 'en', TRUE), (2, 'ar', TRUE), (3, 'en', FALSE);

INSERT INTO safety_notices (title, content, is_dismissible, is_active) VALUES
('Wear a helmet', 'Always wear a helmet while riding.', TRUE, TRUE),
('Stay in green zones', 'Do not ride inside red zones.', FALSE, TRUE),
('Watch for pedestrians', 'Slow down near crowded areas.', TRUE, TRUE);

INSERT INTO safety_notice_dismissals (user_id, safety_notice_id, dismissed_at) VALUES
(1, 1, '2026-11-02 08:01'),
(2, 1, '2026-11-03 14:01'),
(2, 3, '2026-11-03 14:02');

INSERT INTO wallets (user_id, balance) VALUES
(1, 72.00), (2, 0.00), (3, 50.00);

INSERT INTO discounts (name, percentage, requires_university_member, is_active) VALUES
('GIU Member', 20.00, TRUE, TRUE),
('Semester Promo', 10.00, FALSE, TRUE);

INSERT INTO pricing_tiers (from_minute, to_minute, price_per_minute) VALUES
(0, 30, 1.00), (31, 60, 0.80), (61, NULL, 0.60);

INSERT INTO subscription_plans (discount_id, name, price, duration_days) VALUES
(NULL, 'Monthly', 200.00, 30),
(2, 'Semester', 700.00, 120),
(NULL, 'Weekly', 60.00, 7);

INSERT INTO subscriptions (user_id, subscription_plan_id, start_date, end_date, status) VALUES
(1, 1, '2026-11-01', '2026-12-01', 'active'),
(2, 2, '2026-06-01', '2026-09-29', 'expired'),
(3, 3, '2026-10-01', '2026-10-08', 'expired');

INSERT INTO stations (name, latitude, longitude, capacity, status) VALUES
('Campus Main Gate', 30.017000, 31.731000, 20, 'active'),
('Faculty Building A', 30.018500, 31.733000, 15, 'active'),
('Monorail Station NAC', 30.020000, 31.740000, 25, 'active');

INSERT INTO bikes (station_id, qr_code, lock_device_id, is_locked, status) VALUES
(3, 'QR-0001', 'LOCK-001', TRUE, 'available'),
(3, 'QR-0002', 'LOCK-002', TRUE, 'available'),
(NULL, 'QR-0003', 'LOCK-003', FALSE, 'in_use'),
(2, 'QR-0004', 'LOCK-004', TRUE, 'available'),
(1, 'QR-0005', 'LOCK-005', TRUE, 'broken');

INSERT INTO bike_locations (bike_id, latitude, longitude, recorded_at) VALUES
(1, 30.020000, 31.740000, '2026-11-02 08:20'),
(3, 30.019000, 31.736000, '2026-11-12 09:05'),
(3, 30.019500, 31.738000, '2026-11-12 09:08');

INSERT INTO zones (name, zone_type, center_latitude, center_longitude, radius_m, is_active) VALUES
('Campus Riding Area', 'green', 30.018000, 31.732000, 800, TRUE),
('Construction Site', 'red', 30.019500, 31.738000, 150, TRUE),
('Highway Entrance', 'red', 30.022000, 31.745000, 200, TRUE);

INSERT INTO rentals (user_id, bike_id, start_station_id, end_station_id, discount_id, subscription_id,
                     start_time, end_time, total_cost, outstanding_amount, status) VALUES
(1, 1, 1, 3, 1, 1, '2026-11-02 08:00', '2026-11-02 08:20', 16.00, 0.00, 'completed'),
(2, 2, 2, 3, 1, NULL, '2026-11-03 14:00', '2026-11-03 14:40', 25.60, 5.60, 'completed'),
(3, 3, 3, NULL, NULL, NULL, '2026-11-12 09:00', NULL, NULL, 0.00, 'active'),
(1, 4, 1, 2, 1, 1, '2026-11-05 17:00', '2026-11-05 17:15', 12.00, 0.00, 'completed');

INSERT INTO ratings (rental_id, score, comment) VALUES
(1, 5, 'Smooth ride'), (2, 4, NULL), (4, 3, 'Brakes were a bit loose');

INSERT INTO zone_alerts (bike_location_id, rental_id, zone_id, alert_type, sent_at, resolved_at) VALUES
(2, 3, 2, 'entered_red_zone', '2026-11-12 09:05', NULL),
(3, 3, 2, 'entered_red_zone', '2026-11-12 09:08', '2026-11-12 09:09'),
(1, 1, NULL, 'left_green_zone', '2026-11-02 08:19', '2026-11-02 08:20');

INSERT INTO damage_reports (bike_id, rental_id, reported_by, verified_by, description, status, created_at, verified_at) VALUES
(4, 4, 2, 4, 'Bent front wheel', 'verified', '2026-11-06 09:00', '2026-11-06 12:00'),
(5, NULL, 4, NULL, 'Chain looks worn', 'pending', '2026-11-10 10:00', NULL),
(2, 2, 4, 4, 'Scratched frame', 'verified', '2026-11-04 10:00', '2026-11-04 11:00');

INSERT INTO fines (damage_report_id, user_id, amount, status, created_at) VALUES
(1, 1, 100.00, 'disputed', '2026-11-06 13:00'),
(3, 2, 50.00, 'unpaid', '2026-11-04 12:00');

INSERT INTO fine_disputes (fine_id, reviewed_by, reason, status, created_at, resolved_at) VALUES
(1, NULL, 'I returned the bike undamaged', 'pending', '2026-11-07 09:00', NULL),
(2, 4, 'Scratch was already there', 'rejected', '2026-11-05 09:00', '2026-11-05 15:00');

INSERT INTO wallet_transactions (wallet_id, rental_id, subscription_id, fine_id, amount, transaction_type, created_at) VALUES
(1, NULL, NULL, NULL, 300.00, 'top_up', '2026-11-01 09:30'),
(1, NULL, 1, NULL, 200.00, 'subscription_payment', '2026-11-01 09:35'),
(1, 1, NULL, NULL, 16.00, 'ride_charge', '2026-11-02 08:20'),
(1, 4, NULL, NULL, 12.00, 'ride_charge', '2026-11-05 17:15'),
(2, NULL, NULL, NULL, 20.00, 'top_up', '2026-11-03 13:50'),
(2, 2, NULL, NULL, 20.00, 'ride_charge', '2026-11-03 14:40'),
(3, NULL, NULL, NULL, 50.00, 'top_up', '2026-11-04 10:00');

INSERT INTO support_tickets (user_id, bike_id, rental_id, assigned_to, category, description, status, created_at, resolved_at) VALUES
(3, 3, 3, 6, 'broken_bike', 'Pedal makes a loud noise', 'in_progress', '2026-11-12 09:30', NULL),
(2, 5, NULL, 6, 'broken_bike', 'Chain fell off', 'resolved', '2026-11-09 11:00', '2026-11-10 16:00'),
(1, NULL, NULL, NULL, 'payment', 'Charged twice for one ride', 'open', '2026-11-11 18:00', NULL);

INSERT INTO support_ticket_updates (support_ticket_id, updated_by, status, note, created_at) VALUES
(1, 6, 'in_progress', 'Technician assigned', '2026-11-12 09:45'),
(2, 6, 'in_progress', 'Inspecting the chain', '2026-11-09 14:00'),
(2, 6, 'resolved', 'Chain replaced', '2026-11-10 16:00');

INSERT INTO maintenance_records (bike_id, support_ticket_id, assigned_to, description, status, started_at, completed_at) VALUES
(5, 2, 6, 'Replace chain', 'completed', '2026-11-09 14:00', '2026-11-10 16:00'),
(3, 1, 6, 'Check noisy pedal', 'in_progress', '2026-11-12 10:00', NULL);