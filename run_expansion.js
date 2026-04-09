const db = require('./config/db');

async function runExpansion() {
    try {
        console.log('Cleaning existing data...');
        await db.execute('SET FOREIGN_KEY_CHECKS = 0');
        await db.execute('TRUNCATE TABLE payments');
        await db.execute('TRUNCATE TABLE reviews');
        await db.execute('TRUNCATE TABLE appointments');
        await db.execute('TRUNCATE TABLE lab_bookings');
        await db.execute('TRUNCATE TABLE doctors');
        await db.execute('TRUNCATE TABLE hospitals');
        await db.execute('DELETE FROM users WHERE role = "doctor"');
        await db.execute('SET FOREIGN_KEY_CHECKS = 1');

        console.log('Inserting 5 Hospitals with accurate coordinates...');
        const hospitals = [
            [1, 'City General Hospital', '123 Health St, Bangalore Central', 12.9716, 77.5946, 4.5],
            [2, 'Sunshine Medical Center', '456 Wellness Rd, HSR Layout', 12.9121, 77.6446, 4.2],
            [3, 'Metro Heart Institute', '789 Cardio Blvd, Chennai Uptown', 13.0827, 80.2707, 4.8],
            [4, 'Unity Multispeciality', '321 Care Lane, Indiranagar', 12.9719, 77.6412, 4.6],
            [5, 'Care & Cure Clinic', '654 Wellness Way, Koramangala', 12.9352, 77.6245, 4.3]
        ];
        for (const h of hospitals) {
            await db.execute('INSERT INTO hospitals (id, name, address, location_lat, location_lng, rating) VALUES (?, ?, ?, ?, ?, ?)', h);
        }

        console.log('Generating 150 Doctors with docXX@gmail.com format...');
        const specialties = [
            'Cardiologist', 'Orthopedic', 'Dermatologist', 'Ophthalmologist', 
            'Dentist', 'Neurologist', 'Pediatrician', 'General Physician', 
            'Psychiatrist', 'ENT Specialist', 'Gastroenterologist', 
            'Oncologist', 'Urologist', 'Gynecologist'
        ];

        let docTotal = 0;
        for (let h_id = 1; h_id <= 5; h_id++) {
            for (let d_count = 1; d_count <= 30; d_count++) {
                docTotal++;
                const formattedNum = docTotal.toString().padStart(2, '0');
                const name = `Dr. ${String.fromCharCode(64 + h_id)} ${d_count}`;
                const email = `doc${formattedNum}@gmail.com`;
                const pass = '$2b$10$K7b. (placeholder)'; 
                
                const [userRes] = await db.execute('INSERT INTO users (name, email, password, role) VALUES (?, ?, ?, ?)', [name, email, pass, 'doctor']);
                const user_id = userRes.insertId;
                
                const specIndex = Math.floor((d_count - 1) / 2);
                const spec = specialties[specIndex % specialties.length];

                await db.execute(
                    'INSERT INTO doctors (id, user_id, hospital_id, specialty, experience, rating, bookings_count, is_approved) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
                    [docTotal, user_id, h_id, spec, 5 + (d_count % 15), 4.0 + (d_count % 10) / 10.0, d_count * 5, true]
                );
            }
        }

        console.log('Success! 150 Doctors created with sequential emails (doc01@gmail.com, etc.)');
        process.exit(0);
    } catch (err) {
        console.error('Expansion Failed:', err);
        process.exit(1);
    }
}

runExpansion();
