const db = require('../config/db');

exports.getDashboard = async (req, res) => {
    try {
        const [stats] = await db.execute(`
            SELECT 
                (SELECT COUNT(*) FROM users WHERE role = 'patient') as patient_count,
                (SELECT COUNT(*) FROM doctors) as doctor_count,
                (SELECT COUNT(*) FROM appointments) as appointment_count,
                (SELECT SUM(amount) FROM payments WHERE status = 'success') as total_revenue
        `);

        const [pendingDoctors] = await db.execute(
            'SELECT d.*, u.name, u.email FROM doctors d JOIN users u ON d.user_id = u.id WHERE d.is_approved = FALSE'
        );

        const [recentPayments] = await db.execute(
            'SELECT p.*, u.name as user_name FROM payments p JOIN users u ON p.user_id = u.id ORDER BY p.created_at DESC LIMIT 10'
        );

        res.render('admin/dashboard', { stats: stats[0], pendingDoctors, recentPayments });
    } catch (err) {
        console.error(err);
        res.status(500).send('Server Error');
    }
};

exports.approveDoctor = async (req, res) => {
    const { doctorId } = req.body;
    try {
        await db.execute('UPDATE doctors SET is_approved = TRUE WHERE id = ?', [doctorId]);
        res.redirect('/admin/dashboard');
    } catch (err) {
        console.error(err);
        res.status(500).send('Approval failed');
    }
};

exports.getLabBookings = async (req, res) => {
    try {
        const [bookings] = await db.execute(
            'SELECT b.*, u.name as patient_name FROM lab_bookings b JOIN users u ON b.patient_id = u.id ORDER BY b.booking_date DESC'
        );
        res.render('admin/lab-bookings', { bookings });
    } catch (err) {
        console.error(err);
        res.status(500).send('Server Error');
    }
};

exports.postUploadReport = async (req, res) => {
    const { bookingId } = req.body;
    const reportPath = req.file.filename;

    try {
        await db.execute(
            'UPDATE lab_bookings SET report_path = ?, status = "completed" WHERE id = ?',
            [reportPath, bookingId]
        );
        res.redirect('/admin/lab-bookings');
    } catch (err) {
        console.error(err);
        res.status(500).send('Upload failed');
    }
};
