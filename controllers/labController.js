const db = require('../config/db');

exports.getDashboard = async (req, res) => {
    try {
        const [bookings] = await db.execute(
            'SELECT l.*, u.name as patient_name, u.email as patient_email FROM lab_bookings l JOIN users u ON l.patient_id = u.id ORDER BY l.booking_date DESC'
        );
        res.render('lab/dashboard', { bookings, theme: 'theme-lab' });
    } catch (err) {
        console.error(err);
        res.status(500).send('Server Error');
    }
};

exports.updateStatus = async (req, res) => {
    const { labId, status } = req.body;
    try {
        await db.execute('UPDATE lab_bookings SET status = ? WHERE id = ?', [status, labId]);
        res.redirect('/lab/dashboard');
    } catch (err) {
        console.error(err);
        res.status(500).send('Update failed');
    }
};
