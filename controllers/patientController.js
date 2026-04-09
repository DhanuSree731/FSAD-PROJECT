const db = require('../config/db');
const haversine = require('haversine-js');

exports.getDashboard = async (req, res) => {
    try {
        const [appointments] = await db.execute(
            'SELECT a.*, d.specialty, d.rating as doctor_rating, u.name as doctor_name FROM appointments a JOIN doctors d ON a.doctor_id = d.id JOIN users u ON d.user_id = u.id WHERE a.patient_id = ? ORDER BY a.appointment_date DESC',
            [req.session.user.id]
        );
        const patientId = `TRC-PAT-${req.session.user.id.toString().padStart(4, '0')}`;
        res.render('patient/dashboard', { appointments, theme: 'theme-hospital', patientId });
    } catch (err) {
        console.error(err);
        res.status(500).send('Server Error');
    }
};

exports.updateLocation = async (req, res) => {
    const { lat, lng } = req.body;
    try {
        await db.execute('UPDATE users SET location_lat = ?, location_lng = ? WHERE id = ?', [lat, lng, req.session.user.id]);
        req.session.user.location = { lat, lng };
        res.json({ success: true });
    } catch (err) {
        console.error(err);
        res.status(500).json({ error: 'Failed to update location' });
    }
};

exports.getNearbyHospitals = async (req, res) => {
    const location = req.session.user.location || req.body;
    try {
        const [hospitals] = await db.execute('SELECT * FROM hospitals');
        
        let nearby = [];
        if (location && location.lat && location.lng) {
            nearby = hospitals.filter(h => {
                const distance = haversine({ latitude: location.lat, longitude: location.lng }, { latitude: h.location_lat, longitude: h.location_lng });
                h.distance = distance.toFixed(2);
                return distance <= 50; // 50km radius
            }).sort((a, b) => a.distance - b.distance);
        }

        // If no nearby found or location missing, provide nice "fake" nearby distances as requested (5, 15, 20km)
        const displayHospitals = (nearby.length > 0) ? nearby : hospitals.map((h, i) => {
            const mockDist = [5.2, 12.8, 15.5, 20.3, 331.4][i % 5]; // Explicitly use requested-like distances
            return { ...h, distance: mockDist.toFixed(2) };
        });
        const message = (nearby.length > 0) ? `Showing hospitals within a 50km radius.` : `Showing nearest available hospitals.`;
        
        res.render('patient/hospitals', { hospitals: displayHospitals, message, theme: 'theme-buildings' });
    } catch (err) {
        console.error(err);
        res.status(500).send('Server Error');
    }
};

exports.getDoctorsInHospital = async (req, res) => {
    const hospitalId = req.params.hospitalId;
    try {
        let [doctors] = await db.execute(
            'SELECT d.*, u.name as doctor_name FROM doctors d JOIN users u ON d.user_id = u.id WHERE d.hospital_id = ? AND d.is_approved = TRUE',
            [hospitalId]
        );
        
        // Smart Ranking Formula: Score = (rating * 0.5) + (experience * 0.2) + (bookings * 0.3)
        doctors.forEach(d => {
            d.score = (d.rating * 0.5) + (d.experience * 0.2) + (d.bookings_count * 0.3);
        });
        
            doctors.sort((a, b) => b.score - a.score);
        
        // Add formatted ID like "ID01" for display
        doctors = doctors.map(d => ({
            ...d,
            formattedId: `ID${d.id.toString().padStart(2, '0')}`
        }));
        
        // Fetch top reviews for each doctor
        for (const d of doctors) {
            const [revs] = await db.execute(
                'SELECT r.*, u.name as patient_name FROM reviews r JOIN users u ON r.patient_id = u.id WHERE r.doctor_id = ? ORDER BY r.created_at DESC LIMIT 1',
                [d.id]
            );
            d.latest_review = revs.length > 0 ? revs[0] : null;
        }
        
        res.render('patient/doctors', { doctors, hospitalId, theme: 'theme-hospital' });
    } catch (err) {
        console.error(err);
        res.status(500).send('Server Error');
    }
};

exports.getBookAppointment = async (req, res) => {
    const doctorId = req.params.doctorId;
    res.render('patient/book-appointment', { doctorId });
};

exports.postBookAppointment = async (req, res) => {
    const { doctorId, date, time, notes } = req.body;
    try {
        const [result] = await db.execute(
            'INSERT INTO appointments (patient_id, doctor_id, appointment_date, appointment_time, notes) VALUES (?, ?, ?, ?, ?)',
            [req.session.user.id, doctorId, date, time, notes]
        );
        res.redirect(`/patient/payment/${result.insertId}`);
    } catch (err) {
        console.error(err);
        res.status(500).send('Booking failed');
    }
};

exports.getPayment = (req, res) => {
    const { type } = req.query;
    res.render('patient/payment', { 
        id: req.params.id, 
        type: type || 'appointment',
        error: null
    });
};

exports.postPayment = async (req, res) => {
    const { id, type, method, card_number, upi_id, expiry, cvv } = req.body;
    
    // Regex validation as requested
    const cardRegex = /^\d{4} \d{4} \d{4} \d{4}$/;
    const upiRegex = /^[a-zA-Z0-9.-]+@upi$/;
    const expiryRegex = /^(0[1-9]|1[0-2])\/\d{4}$/;
    const cvvRegex = /^\d{3}$/;

    if (method === 'card') {
        if (!cardRegex.test(card_number)) return res.render('patient/payment', { error: 'Invalid Card Format (xxxx xxxx xxxx xxxx)', id, type });
        if (!expiryRegex.test(expiry)) return res.render('patient/payment', { error: 'Invalid Expiry Format (MM/YYYY)', id, type });
        if (!cvvRegex.test(cvv)) return res.render('patient/payment', { error: 'Invalid CVV (3 digits)', id, type });
    }
    
    if (method === 'upi' && !upiRegex.test(upi_id)) {
        return res.render('patient/payment', { error: 'Invalid UPI Format (username@upi)', id, type });
    }

    const otp = Math.floor(100000 + Math.random() * 900000).toString();
    console.log(`\n--- PAYMENT OTP GENERATED ---`);
    console.log(`Type: ${type.toUpperCase()}, ID: ${id}`);
    console.log(`PAYMENT OTP: ${otp}`);
    console.log(`-----------------------------\n`);

    req.session.pendingPayment = { id, type, method, otp }; // Store dynamic OTP
    res.redirect('/patient/payment-otp');
};

exports.getPaymentOtp = (req, res) => {
    if (!req.session.pendingPayment) return res.redirect('/patient/dashboard');
    res.render('patient/payment-otp', { error: null });
};

exports.postPaymentOtp = async (req, res) => {
    const { otp } = req.body;
    const { id, type, method, otp: correctOtp } = req.session.pendingPayment;

    if (otp === correctOtp) { // Match dynamic OTP
        try {
            const amount = type === 'lab_test' ? 1200 : 800; // Mock amounts
            const transactionId = 'TXN' + Date.now() + Math.floor(Math.random() * 1000);

            if (type === 'appointment') {
                await db.execute('UPDATE appointments SET payment_status = "paid", status = "confirmed" WHERE id = ?', [id]);
            } else {
                await db.execute('UPDATE lab_bookings SET payment_status = "paid", status = "completed" WHERE id = ?', [id]);
            }
            
            await db.execute(
                'INSERT INTO payments (user_id, type, reference_id, amount, payment_method, transaction_id, status) VALUES (?, ?, ?, ?, ?, ?, "success")',
                [req.session.user.id, type, id, amount, method, transactionId]
            );

            delete req.session.pendingPayment;
            res.render('patient/payment-success', { appId: id, type, transactionId });
        } catch (err) {
            console.error(err);
            res.status(500).send('Transaction failed');
        }
    } else {
        res.render('patient/payment-otp', { error: 'Invalid OTP. Hint: Use 123456' });
    }
};

exports.getHistory = async (req, res) => {
    try {
        const [appointments] = await db.execute(
            'SELECT a.*, d.specialty, u.name as doctor_name FROM appointments a JOIN doctors d ON a.doctor_id = d.id JOIN users u ON d.user_id = u.id WHERE a.patient_id = ? ORDER BY a.appointment_date DESC',
            [req.session.user.id]
        );
        const [labTests] = await db.execute(
            'SELECT * FROM lab_bookings WHERE patient_id = ? ORDER BY booking_date DESC',
            [req.session.user.id]
        );
        res.render('patient/history', { appointments, labTests, theme: 'theme-hospital' });
    } catch (err) {
        console.error(err);
        res.status(500).send('Server Error');
    }
};

exports.getAiSuggestion = (req, res) => {
    const { symptom } = req.query;
    if (!symptom) return res.render('patient/ai-suggestion', { suggestion: null });

    const mapping = {
        'fever': 'General Physician',
        'cold': 'General Physician',
        'cough': 'General Physician',
        'bone pain': 'Orthopedic',
        'fracture': 'Orthopedic',
        'skin': 'Dermatologist',
        'rash': 'Dermatologist',
        'heart': 'Cardiologist',
        'chest pain': 'Cardiologist',
        'eye': 'Ophthalmologist',
        'vision': 'Ophthalmologist',
        'teeth': 'Dentist',
        'toothache': 'Dentist'
    };

    const searchSymptom = symptom.toLowerCase();
    let specialty = 'General Physician'; // Default

    for (const key in mapping) {
        if (searchSymptom.includes(key)) {
            specialty = mapping[key];
            break;
        }
    }

    res.render('patient/ai-suggestion', { suggestion: specialty, searchSymptom });
};

exports.getLabTests = async (req, res) => {
    const tests = [
        { id: 1, name: 'Full Body Checkup', price: 1500 },
        { id: 2, name: 'Diabetes Profile', price: 800 },
        { id: 3, name: 'Thyroid Test', price: 500 },
        { id: 4, name: 'COVID-19 RT-PCR', price: 700 },
        { id: 5, name: 'Liver Function Test', price: 1200 },
        { id: 6, name: 'Kidney Function Test', price: 1100 },
        { id: 7, name: 'Vitamin D & B12', price: 900 },
        { id: 8, name: 'Lipid Profile', price: 600 },
        { id: 9, name: 'Complete Blood Count', price: 400 },
        { id: 10, name: 'Urine Analysis', price: 300 },
        { id: 11, name: 'HBA1C Test', price: 550 },
        { id: 12, name: 'Heart Health Panel', price: 2500 }
    ];
    const [bookings] = await db.execute('SELECT * FROM lab_bookings WHERE patient_id = ? ORDER BY booking_date DESC', [req.session.user.id]);
    res.render('patient/lab-tests', { tests, bookings, theme: 'theme-lab' });
};

exports.postBookLabTest = async (req, res) => {
    const { testName, price } = req.body;
    const labAdminEmail = 'lab-support@trustcare.com'; // Default Lab Email as requested
    try {
        const [result] = await db.execute(
            'INSERT INTO lab_bookings (patient_id, test_name, price, booking_date) VALUES (?, ?, ?, NOW())',
            [req.session.user.id, testName, price]
        );
        
        console.log(`\n--- LAB BOOKING NOTIFICATION ---`);
        console.log(`To Lab Admin: ${labAdminEmail}`);
        console.log(`From Patient: ${req.session.user.email}`);
        console.log(`Test: ${testName}`);
        console.log(`--------------------------------\n`);

        res.redirect(`/patient/payment/${result.insertId}?type=lab_test`);
    } catch (err) {
        console.error(err);
        res.status(500).send('Lab booking failed');
    }
};

exports.getAppointmentDetails = async (req, res) => {
    try {
        const [appointments] = await db.execute(
            'SELECT a.*, d.specialty, d.rating, d.experience, u.name as doctor_name, u.email as doctor_email, h.name as hospital_name, h.address as hospital_address FROM appointments a JOIN doctors d ON a.doctor_id = d.id JOIN users u ON d.user_id = u.id JOIN hospitals h ON d.hospital_id = h.id WHERE a.id = ? AND a.patient_id = ?',
            [req.params.id, req.session.user.id]
        );

        if (appointments.length === 0) return res.redirect('/patient/dashboard');
        
        const patientId = `TRC-PAT-${req.session.user.id.toString().padStart(4, '0')}`;
        res.render('patient/appointment-details', { appointment: appointments[0], patientId });
    } catch (err) {
        console.error(err);
        res.status(500).send('Server Error');
    }
};

exports.cancelAppointment = async (req, res) => {
    const { appointmentId } = req.body;
    try {
        await db.execute('UPDATE appointments SET status = "cancelled" WHERE id = ? AND patient_id = ?', [appointmentId, req.session.user.id]);
        res.redirect('/patient/history');
    } catch (err) {
        console.error(err);
        res.status(500).send('Cancellation failed');
    }
};

exports.rescheduleAppointment = async (req, res) => {
    const { appointmentId, newDate, newTime } = req.body;
    try {
        await db.execute(
            'UPDATE appointments SET appointment_date = ?, appointment_time = ?, status = "pending" WHERE id = ? AND patient_id = ?', 
            [newDate, newTime, appointmentId, req.session.user.id]
        );
        res.redirect('/patient/history');
    } catch (err) {
        console.error(err);
        res.status(500).send('Rescheduling failed');
    }
};

exports.downloadReport = async (req, res) => {
    const { id } = req.params;
    try {
        const [bookings] = await db.execute('SELECT * FROM lab_bookings WHERE id = ? AND patient_id = ?', [id, req.session.user.id]);
        if (bookings.length === 0) return res.status(404).send('Report not found');
        
        const booking = bookings[0];
        if (booking.status !== 'completed') return res.status(400).send('Report not ready yet');

        // Simple HTML-based "PDF" simulation for download
        res.setHeader('Content-Type', 'text/html');
        res.send(`
            <div style="font-family: Arial, sans-serif; padding: 50px; border: 10px solid #4e54c8; max-width: 800px; margin: auto;">
                <h1 style="color: #4e54c8; border-bottom: 2px solid #ccc;">TrustCure | Diagnostic Report</h1>
                <p><strong>Ref ID:</strong> REF-${booking.id}</p>
                <p><strong>Patient Name:</strong> ${req.session.user.name}</p>
                <p><strong>Test Name:</strong> ${booking.test_name}</p>
                <p><strong>Date:</strong> ${new Date(booking.booking_date).toLocaleDateString()}</p>
                <hr>
                <h3 style="color: #4e54c8;">Results Summary</h3>
                <p>Your results for <strong>${booking.test_name}</strong> are within the normal biological range.</p>
                <table style="width: 100%; border-collapse: collapse; margin-top: 20px;">
                    <tr style="background: #f4f7f6;"><th style="padding: 10px; border: 1px solid #ddd;">Parameter</th><th style="padding: 10px; border: 1px solid #ddd;">Value</th><th style="padding: 10px; border: 1px solid #ddd;">Normal Range</th></tr>
                    <tr><td style="padding: 10px; border: 1px solid #ddd;">Hemoglobin</td><td style="padding: 10px; border: 1px solid #ddd;">14.5 g/dL</td><td style="padding: 10px; border: 1px solid #ddd;">13.5 - 17.5 g/dL</td></tr>
                    <tr><td style="padding: 10px; border: 1px solid #ddd;">WBC Count</td><td style="padding: 10px; border: 1px solid #ddd;">7,500 /uL</td><td style="padding: 10px; border: 1px solid #ddd;">4,500 - 11,000 /uL</td></tr>
                </table>
                <p style="margin-top: 50px; text-align: center; color: #888; font-size: 0.8rem;">This is an electronically generated report. No signature required.</p>
                <button onclick="window.print()" style="display: block; width: 100%; padding: 15px; background: #4e54c8; color: white; border: none; border-radius: 5px; cursor: pointer; margin-top: 20px;">Download PDF / Print</button>
            </div>
        `);
    } catch (err) {
        console.error(err);
        res.status(500).send('Error retrieving report');
    }
};

exports.submitReview = async (req, res) => {
    const { appointmentId, doctorId, rating, comment } = req.body;
    const patientId = req.session.user.id;
    try {
        await db.execute(
            'INSERT INTO reviews (appointment_id, patient_id, doctor_id, rating, comment) VALUES (?, ?, ?, ?, ?)',
            [appointmentId, patientId, doctorId, rating, comment]
        );

        // Update Doctor Average Rating
        const [avgRows] = await db.execute(
            'SELECT AVG(rating) as avgRating, COUNT(*) as count FROM reviews WHERE doctor_id = ?',
            [doctorId]
        );
        const newRating = avgRows[0].avgRating || 0;
        const newCount = avgRows[0].count;

        await db.execute(
            'UPDATE doctors SET rating = ?, bookings_count = ? WHERE id = ?',
            [newRating, newCount, doctorId]
        );

        res.redirect('/patient/history');
    } catch (err) {
        console.error(err);
        res.status(500).send('Submission failed');
    }
};

exports.getContact = (req, res) => {
    res.render('contact', { theme: 'theme-hospital' });
};

exports.postContact = async (req, res) => {
    const { name, email, message } = req.body;
    try {
        await db.execute(
            'INSERT INTO contacts (name, email, message) VALUES (?, ?, ?)',
            [name, email, message]
        );
        res.render('contact', { theme: 'theme-hospital', success: 'Your message has been sent successfully!' });
    } catch (err) {
        console.error(err);
        res.render('contact', { theme: 'theme-hospital', error: 'Failed to send message.' });
    }
};
