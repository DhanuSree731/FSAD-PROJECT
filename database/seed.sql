USE trustcare_db;

-- Inserting Hospitals
INSERT INTO hospitals (name, address, location_lat, location_lng, rating) VALUES
('City General Hospital', '123 Health St, Downtown', 12.9716, 77.5946, 4.5),
('Sunshine Medical Center', '456 Wellness Rd, Suburbia', 12.9352, 77.6245, 4.2),
('Metro Heart Institute', '789 Cardio Blvd, Uptown', 13.0827, 80.2707, 4.8);

-- Inserting a few users for doctors
INSERT INTO users (name, email, password, role) VALUES
('Dr. Smith', 'smith@trustcare.com', '$2b$10$K7b... (placeholder)', 'doctor'),
('Dr. Jane Doe', 'jane@trustcare.com', '$2b$10$K7b... (placeholder)', 'doctor'),
('Admin', 'admin@trustcare.com', '$2b$10$K7b... (placeholder)', 'admin');

-- Inserting Doctors
-- Assuming IDs 1, 2 for users and 1, 2 for hospitals
INSERT INTO doctors (user_id, hospital_id, specialty, experience, rating, bookings_count, is_approved) VALUES
(1, 1, 'General Physician', 10, 4.5, 50, TRUE),
(2, 2, 'Cardiologist', 15, 4.9, 120, TRUE);
