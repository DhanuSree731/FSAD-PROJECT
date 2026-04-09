const db = require('../config/db');

exports.getDashboard = async (req, res) => {
    try {
        const [doctor] = await db.execute('SELECT d.*, u.name FROM doctors d JOIN users u ON d.user_id = u.id WHERE d.user_id = ?', [req.session.user.id]);
        if (doctor.length === 0) return res.redirect('/');

        const doctorInfo = doctor[0];
        doctorInfo.formattedId = `ID${doctorInfo.id.toString().padStart(2, '0')}`;

        const [appointments] = await db.execute(
            'SELECT a.*, u.name as patient_name FROM appointments a JOIN users u ON a.patient_id = u.id WHERE a.doctor_id = ? ORDER BY a.appointment_date ASC',
            [doctorInfo.id]
        );

        const [reviews] = await db.execute(
            'SELECT r.*, u.name as patient_name FROM reviews r JOIN users u ON r.patient_id = u.id WHERE r.doctor_id = ?',
            [doctorInfo.id]
        );

        const [labTests] = await db.execute(
            'SELECT l.*, u.name as patient_name FROM lab_bookings l JOIN users u ON l.patient_id = u.id WHERE l.status != "completed" AND l.status != "cancelled" ORDER BY l.booking_date DESC'
        );

        res.render('doctor/dashboard', { appointments, reviews, doctorInfo, labTests, theme: 'theme-doctor' });
    } catch (err) {
        console.error(err);
        res.status(500).send('Server Error');
    }
};

exports.updateAppointmentStatus = async (req, res) => {
    const { appointmentId, status, prescription } = req.body;
    try {
        await db.execute(
            'UPDATE appointments SET status = ?, prescription = ? WHERE id = ?',
            [status, prescription || null, appointmentId]
        );
        res.redirect('/doctor/dashboard');
    } catch (err) {
        console.error(err);
        res.status(500).send('Update failed');
    }
};

exports.updateLabStatus = async (req, res) => {
    const { labId, status } = req.body;
    try {
        await db.execute('UPDATE lab_bookings SET status = ? WHERE id = ?', [status, labId]);
        res.redirect('/doctor/dashboard');
    } catch (err) {
        console.error(err);
        res.status(500).send('Lab status update failed');
    }
};
