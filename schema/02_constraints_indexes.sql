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
