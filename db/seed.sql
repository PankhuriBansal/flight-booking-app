-- Sirf sample flights. Users signup se banenge, bookings app se.
INSERT INTO flights (origin, destination, departure_time, price) VALUES
  ('DEL', 'BOM', CURRENT_DATE + 30 + TIME '08:00', 4500),
  ('BLR', 'DEL', CURRENT_DATE + 31 + TIME '10:30', 5400),
  ('BLR', 'BOM', CURRENT_DATE + 32 + TIME '14:15', 5500),
  ('DEL', 'BLR', CURRENT_DATE + 33 + TIME '18:45', 6100);