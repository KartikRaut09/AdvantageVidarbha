-- Realistic simulated seed data across Nagpur industrial clusters (Hingna MIDC, Butibori MIDC, Kalmeshwar, MIHAN).
-- Clearly marked is_demo = true per PartFinder honesty rules.

insert into public.suppliers (id, name, type, cluster, address, lat, lng, phone, trust_score, avg_response_mins, verified, is_demo)
values
  ('11111111-1111-4111-8111-111111111101', 'Vidarbha Bearings & Drives', 'dealer', 'Hingna MIDC', 'Plot E-14, Hingna Industrial Estate, Nagpur', 21.1012, 78.9865, '+91 98230 11101', 94, 6, true, true),
  ('11111111-1111-4111-8111-111111111102', 'Shree Ganesh Auto Ancillaries', 'factory_store', 'Hingna MIDC', 'Plot C-42, Hingna MIDC, Nagpur', 21.0934, 78.9791, '+91 98230 11102', 89, 9, true, true),
  ('11111111-1111-4111-8111-111111111103', 'Mahalaxmi Industrial Spares', 'dealer', 'Hingna MIDC', 'Shop 7, Wadi T-Point, Hingna Road, Nagpur', 21.1145, 78.9952, '+91 98230 11103', 86, 11, true, true),
  ('11111111-1111-4111-8111-111111111104', 'Nagpur Pneumatic & Valve Works', 'repair_shop', 'Hingna MIDC', 'Plot J-8, Hingna MIDC, Nagpur', 21.0890, 78.9910, '+91 98230 11104', 82, 14, false, true),
  ('11111111-1111-4111-8111-111111111105', 'Deccan Precision Fabricators', 'factory_store', 'Hingna MIDC', 'Plot A-19, Hingna MIDC, Nagpur', 21.1051, 78.9735, '+91 98230 11105', 91, 8, true, true),
  ('11111111-1111-4111-8111-111111111106', 'Orange City Mill Stores', 'dealer', 'Butibori MIDC', 'Plot D-3, Five Star MIDC, Butibori', 20.9281, 78.9940, '+91 98230 11106', 92, 7, true, true),
  ('11111111-1111-4111-8111-111111111107', 'Satpura Spinning Maintenance Store', 'factory_store', 'Butibori MIDC', 'Plot B-12, Butibori Industrial Area', 20.9175, 79.0042, '+91 98230 11107', 85, 13, true, true),
  ('11111111-1111-4111-8111-111111111108', 'Wardha Road Hydraulics & Seals', 'repair_shop', 'Butibori MIDC', 'Near Gate 2, Butibori MIDC', 20.9350, 79.0110, '+91 98230 11108', 79, 16, false, true),
  ('11111111-1111-4111-8111-111111111109', 'Kalmeshwar Agro & Steel Spares', 'dealer', 'Kalmeshwar', 'MIDC Road, Sector 2, Kalmeshwar', 21.2330, 78.9165, '+91 98230 11109', 88, 10, true, true),
  ('11111111-1111-4111-8111-111111111110', 'Kanhan Extrusions Store', 'factory_store', 'Kalmeshwar', 'Plot F-5, Kalmeshwar MIDC', 21.2248, 78.9255, '+91 98230 11110', 81, 15, false, true),
  ('11111111-1111-4111-8111-111111111111', 'MIHAN Automation & Sensors', 'dealer', 'MIHAN', 'SEZ Tech Park Service Road, MIHAN, Nagpur', 21.0635, 79.0442, '+91 98230 11111', 95, 5, true, true),
  ('11111111-1111-4111-8111-111111111112', 'Central India MRO Hub', 'dealer', 'MIHAN', 'Cargo Complex Lane, MIHAN, Nagpur', 21.0574, 79.0551, '+91 98230 11112', 90, 9, true, true)
on conflict (id) do nothing;

insert into public.part_substitutes (canonical_code, substitute_code, compatibility_note, safety_caveat)
values
  ('6204-2RS', '6204-ZZ', 'Same 20x47x14 mm bore/OD/width; metal shield replaces rubber contact seal.', 'Verify environment: ZZ metal shield is less sealed against fine dust or washdown than 2RS rubber seal.'),
  ('6204-ZZ', '6204-2RS', 'Same 20x47x14 mm dimensions; rubber seal offers tighter dust/moisture protection.', 'Check max RPM rating; 2RS rubber contact seal runs slightly warmer at very high spindle speeds.'),
  ('6205-2RS', '6205-ZZ', 'Same 25x52x15 mm bearing geometry; shielded vs sealed.', 'Verify grease retention and dust exposure before installing.'),
  ('6306-2RS', '6306-ZZ', 'Same 30x72x19 mm dimensions; metal shield substitute.', 'Confirm operating environment does not require IP65 contact sealing.'),
  ('A42', '4L440', 'Equivalent 1/2-inch top width, 44-inch outside length classical V-belt.', 'Verify pulley groove wear and tension allowance on twin-belt drives.'),
  ('B54', '5L570', 'Cross-reference 5/8-inch industrial V-belt length match.', 'Do not mix A/B/5L profiles in a matched multi-belt sheave.'),
  ('M12-PNP-NO', 'LJ12A3-4-Z/BY', '12 mm barrel inductive proximity sensor, 4 mm sensing, 10-30 VDC PNP NO.', 'Verify cable pinout (Brown +24V, Blue 0V, Black Signal) and sensing distance before powering PLC.'),
  ('4V210-08-24VDC', '5/2-SOL-24VDC', 'Standard 1/4" BSP 5/2-way single solenoid pneumatic valve, 24 VDC coil.', 'Verify manifold port pattern and coil voltage (24V DC vs 230V AC) prior to energizing.')
on conflict (canonical_code, substitute_code) do nothing;

insert into public.inventory_items (id, supplier_id, raw_name, canonical_code, part_category, brand, spec, quantity, unit_price_inr, is_shared, confidence_score, needs_review, source_type, last_confirmed_at)
values
  ('22222222-2222-4222-8222-222222222201', '11111111-1111-4111-8111-111111111101', 'SKF 6204 2RS Deep Groove Ball Bearing', '6204-2RS', 'bearing', 'SKF', '20x47x14 mm', 14, 320, true, 0.98, false, 'manual', now() - interval '4 hours'),
  ('22222222-2222-4222-8222-222222222202', '11111111-1111-4111-8111-111111111102', 'brg 6204 zz spare shelf B2', '6204-ZZ', 'bearing', 'FAG', '20x47x14 mm metal shield', 6, 290, true, 0.87, false, 'register_photo', now() - interval '2 days'),
  ('22222222-2222-4222-8222-222222222203', '11111111-1111-4111-8111-111111111103', '6204rs bearing NBC', '6204-2RS', 'bearing', 'NBC', '20x47x14 mm', 9, 260, true, 0.91, false, 'whatsapp_text', now() - interval '1 day'),
  ('22222222-2222-4222-8222-222222222204', '11111111-1111-4111-8111-111111111105', '6205 2rs ball brg', '6205-2RS', 'bearing', 'SKF', '25x52x15 mm', 5, 410, true, 0.94, false, 'register_photo', now() - interval '3 days'),
  ('22222222-2222-4222-8222-222222222205', '11111111-1111-4111-8111-111111111101', '6306-2RS Heavy Duty Bearing', '6306-2RS', 'bearing', 'NTN', '30x72x19 mm', 8, 780, true, 0.96, false, 'manual', now() - interval '1 day'),
  ('22222222-2222-4222-8222-222222222206', '11111111-1111-4111-8111-111111111103', 'Fenner V Belt A42', 'A42', 'belt', 'Fenner', '13x8 mm x 42 in', 22, 185, true, 0.95, false, 'csv', now() - interval '5 days'),
  ('22222222-2222-4222-8222-222222222207', '11111111-1111-4111-8111-111111111102', 'vee belt B54', 'B54', 'belt', 'Pix', '17x11 mm x 54 in', 7, 295, true, 0.89, false, 'register_photo', now() - interval '6 days'),
  ('22222222-2222-4222-8222-222222222208', '11111111-1111-4111-8111-111111111104', 'SMC 5/2 Solenoid Valve 24VDC 1/4 BSP', '4V210-08-24VDC', 'valve', 'Airtac', '24V DC 1/4" BSP', 4, 1250, true, 0.92, false, 'manual', now() - interval '12 hours'),
  ('22222222-2222-4222-8222-222222222209', '11111111-1111-4111-8111-111111111111', 'Omron E2B M12 Inductive Prox Sensor PNP NO', 'M12-PNP-NO', 'sensor', 'Omron', 'M12 4mm 10-30VDC PNP NO', 11, 1450, true, 0.99, false, 'manual', now() - interval '3 hours'),
  ('22222222-2222-4222-8222-222222222210', '11111111-1111-4111-8111-111111111112', 'LJ12A3-4-Z/BY M12 Prox Sensor', 'LJ12A3-4-Z/BY', 'sensor', 'Autonics', 'M12 4mm PNP NO', 16, 890, true, 0.94, false, 'csv', now() - interval '2 days'),
  ('22222222-2222-4222-8222-222222222211', '11111111-1111-4111-8111-111111111106', 'SKF 6204-2RSH Bearing', '6204-2RS', 'bearing', 'SKF', '20x47x14 mm', 18, 340, true, 0.97, false, 'manual', now() - interval '1 day'),
  ('22222222-2222-4222-8222-222222222212', '11111111-1111-4111-8111-111111111107', 'Vee belt 4L440 idle stock', '4L440', 'belt', 'Gates', '44 inch OD', 10, 210, true, 0.85, false, 'register_photo', now() - interval '9 days'),
  ('22222222-2222-4222-8222-222222222213', '11111111-1111-4111-8111-111111111108', 'Viton Oil Seal 35x52x7', '35X52X7-VITON', 'seal', 'NOK', '35x52x7 mm double lip', 12, 240, true, 0.90, false, 'manual', now() - interval '4 days'),
  ('22222222-2222-4222-8222-222222222214', '11111111-1111-4111-8111-111111111109', '6204 zz bearing shelf 4', '6204-ZZ', 'bearing', null, '20x47x14 mm', 7, 275, true, 0.82, false, 'register_photo', now() - interval '14 days'),
  ('22222222-2222-4222-8222-222222222215', '11111111-1111-4111-8111-111111111110', 'Schneider LC1D18 Contactor 24V Coil', 'LC1D18B7', 'electrical', 'Schneider', '18A 3P 24V', 3, 1650, true, 0.93, false, 'manual', now() - interval '5 days'),
  ('22222222-2222-4222-8222-222222222216', '11111111-1111-4111-8111-111111111104', 'Festo 5/2 Solenoid Valve 24VDC', '5/2-SOL-24VDC', 'valve', 'Festo', '24V DC G1/4', 2, 2150, true, 0.95, false, 'manual', now() - interval '2 days'),
  ('22222222-2222-4222-8222-222222222217', '11111111-1111-4111-8111-111111111111', '6306-ZZ Shielded Bearing', '6306-ZZ', 'bearing', 'SKF', '30x72x19 mm', 5, 740, true, 0.97, false, 'manual', now() - interval '8 hours'),
  ('22222222-2222-4222-8222-222222222218', '11111111-1111-4111-8111-111111111112', '6205-ZZ Bearing Pack', '6205-ZZ', 'bearing', 'FAG', '25x52x15 mm', 9, 395, true, 0.96, false, 'csv', now() - interval '2 days')
on conflict (id) do nothing;

insert into public.spare_requests (id, requester_name, factory_name, cluster, lat, lng, raw_input, canonical_code, part_category, quantity, urgency, status, claimed_supplier_id, claimed_item_id, fulfilment_mode, downtime_cost_per_hour_inr, search_radius_km, matched_at, resolved_at, is_demo, created_at)
values
  ('33333333-3333-4333-8333-333333333301', 'Rajesh Deshmukh', 'Vidarbha Forgings Pvt Ltd', 'Hingna MIDC', 21.0978, 78.9839, '6204 2RS bearing qty 2, main conveyor line stopped', '6204-2RS', 'bearing', 2, 'line_down', 'resolved', '11111111-1111-4111-8111-111111111101', '22222222-2222-4222-8222-222222222201', 'pickup', 18000, 10, now() - interval '1 day' + interval '9 minutes', now() - interval '1 day' + interval '34 minutes', true, now() - interval '1 day'),
  ('33333333-3333-4333-8333-333333333302', 'Sneha Kulkarni', 'Butibori Textiles Unit 2', 'Butibori MIDC', 20.9235, 78.9978, 'M12 proximity sensor PNP NO qty 1 urgent', 'M12-PNP-NO', 'sensor', 1, 'line_down', 'resolved', '11111111-1111-4111-8111-111111111111', '22222222-2222-4222-8222-222222222209', 'simulated_rider', 15000, 25, now() - interval '18 hours' + interval '14 minutes', now() - interval '18 hours' + interval '52 minutes', true, now() - interval '18 hours'),
  ('33333333-3333-4333-8333-333333333303', 'Anil Pawar', 'Kalmeshwar Dal & Oil Mill', 'Kalmeshwar', 21.2314, 78.9182, 'Need A42 V-belt qty 4 for cleaner motor', 'A42', 'belt', 4, 'urgent', 'resolved', '11111111-1111-4111-8111-111111111103', '22222222-2222-4222-8222-222222222206', 'pickup', 12000, 15, now() - interval '8 hours' + interval '11 minutes', now() - interval '8 hours' + interval '48 minutes', true, now() - interval '8 hours')
on conflict (id) do nothing;
