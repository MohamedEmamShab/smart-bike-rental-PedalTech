-- =====================================================================
-- 02_additional_objects.sql
-- Run after 01_schema.sql and before 03_seed_data.sql.
-- Helpful indexes for common joins and lookups.
-- =====================================================================

CREATE INDEX idx_verification_codes_user_id ON verification_codes(user_id);
CREATE INDEX idx_password_reset_tokens_user_id ON password_reset_tokens(user_id);
CREATE INDEX idx_safety_notice_dismissals_user_id ON safety_notice_dismissals(user_id);
CREATE INDEX idx_safety_notice_dismissals_notice_id ON safety_notice_dismissals(safety_notice_id);
CREATE INDEX idx_subscriptions_user_id ON subscriptions(user_id);
CREATE INDEX idx_subscriptions_plan_id ON subscriptions(subscription_plan_id);
CREATE INDEX idx_bikes_station_id ON bikes(station_id);
CREATE INDEX idx_bike_locations_bike_recorded ON bike_locations(bike_id, recorded_at DESC);
CREATE INDEX idx_rentals_user_id ON rentals(user_id);
CREATE INDEX idx_rentals_bike_id ON rentals(bike_id);
CREATE INDEX idx_rentals_status ON rentals(status);
CREATE INDEX idx_zone_alerts_rental_id ON zone_alerts(rental_id);
CREATE INDEX idx_damage_reports_bike_id ON damage_reports(bike_id);
CREATE INDEX idx_damage_reports_reported_by ON damage_reports(reported_by);
CREATE INDEX idx_fines_user_id ON fines(user_id);
CREATE INDEX idx_fine_disputes_fine_id ON fine_disputes(fine_id);
CREATE INDEX idx_wallet_transactions_wallet_created ON wallet_transactions(wallet_id, created_at DESC);
CREATE INDEX idx_support_tickets_user_id ON support_tickets(user_id);
CREATE INDEX idx_support_tickets_assigned_to ON support_tickets(assigned_to);
CREATE INDEX idx_support_ticket_updates_ticket_id ON support_ticket_updates(support_ticket_id);
CREATE INDEX idx_maintenance_records_bike_id ON maintenance_records(bike_id);
