# smart-bike-rental-PedalTech
Smart Bike Rental App — GIU Software Engineering
# Smart Bike Rental App - <Team Name>
Software Engineering - GIU Cairo - Milestone 2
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
![ERD](<img width="2562" height="1828" alt="docs_erd drawio" src="https://github.com/user-attachments/assets/3b63edbd-8d9e-4442-b4e2-496e68c428dc" />
)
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
- DBMS: PostgreSQL <version>
- Database name: smart_bike_rental
- Scripts are in the ‘schema/‘ folder; run them in numeric order.
