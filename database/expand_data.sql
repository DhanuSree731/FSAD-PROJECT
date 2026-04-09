USE trustcare_db;

-- 1. Reset existing data to avoid conflicts with automation
SET FOREIGN_KEY_CHECKS = 0;
TRUNCATE TABLE payments;
TRUNCATE TABLE reviews;
TRUNCATE TABLE appointments;
TRUNCATE TABLE lab_bookings;
TRUNCATE TABLE doctors;
TRUNCATE TABLE hospitals;
DELETE FROM users WHERE role = 'doctor';
SET FOREIGN_KEY_CHECKS = 1;

-- 2. Insert 5 Hospitals
INSERT INTO hospitals (id, name, address, location_lat, location_lng, rating) VALUES
(1, 'City General Hospital', '123 Health St, Bangalore Central', 12.9716, 77.5946, 4.5),
(2, 'Sunshine Medical Center', '456 Wellness Rd, HSR Layout', 12.9121, 77.6446, 4.2),
(3, 'Metro Heart Institute', '789 Cardio Blvd, Chennai Uptown', 13.0827, 80.2707, 4.8),
(4, 'Unity Multispeciality', '321 Care Lane, Indiranagar', 12.9719, 77.6412, 4.6),
(5, 'Care & Cure Clinic', '654 Wellness Way, Koramangala', 12.9352, 77.6245, 4.3);

-- 3. Stored Procedure to generate 30 doctors per hospital
DELIMITER //

CREATE PROCEDURE GenerateDoctors()
BEGIN
    DECLARE h_id INT DEFAULT 1;
    DECLARE d_count INT DEFAULT 1;
    DECLARE user_id INT;
    DECLARE spec VARCHAR(50);
    
    WHILE h_id <= 5 DO
        SET d_count = 1;
        WHILE d_count <= 30 DO
            -- Create a user for each doctor
            INSERT INTO users (name, email, password, role) 
            VALUES (CONCAT('Dr. ', CHAR(64 + h_id), ' ', d_count), 
                    CONCAT('doc', h_id, '_', d_count, '@trustcare.com'), 
                    '$2b$10$K7b...', 'doctor');
            
            SET user_id = LAST_INSERT_ID();
            
            -- Determine specialty (at least 2 per specialty)
            SET spec = CASE 
                WHEN d_count <= 2 THEN 'Cardiologist'
                WHEN d_count <= 4 THEN 'Orthopedic'
                WHEN d_count <= 6 THEN 'Dermatologist'
                WHEN d_count <= 8 THEN 'Ophthalmologist'
                WHEN d_count <= 10 THEN 'Dentist'
                WHEN d_count <= 12 THEN 'Neurologist'
                WHEN d_count <= 14 THEN 'Pediatrician'
                WHEN d_count <= 16 THEN 'General Physician'
                WHEN d_count <= 18 THEN 'Psychiatrist'
                WHEN d_count <= 20 THEN 'ENT Specialist'
                WHEN d_count <= 22 THEN 'Gastroenterologist'
                WHEN d_count <= 24 THEN 'Oncologist'
                WHEN d_count <= 26 THEN 'Urologist'
                WHEN d_count <= 28 THEN 'Gynecologist'
                ELSE 'General Physician'
            END;

            INSERT INTO doctors (user_id, hospital_id, specialty, experience, rating, bookings_count, is_approved)
            VALUES (user_id, h_id, spec, 5 + (d_count % 15), 4.0 + (d_count % 10) / 10.0, d_count * 5, TRUE);
            
            SET d_count = d_count + 1;
        END WHILE;
        SET h_id = h_id + 1;
    END WHILE;
END //

DELIMITER ;

CALL GenerateDoctors();

DROP PROCEDURE GenerateDoctors;
