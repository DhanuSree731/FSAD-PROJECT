const express = require('express');
const router = express.Router();
const adminController = require('../controllers/adminController');
const { isLoggedIn, isRole } = require('../middleware/auth');
const multer = require('multer');
const path = require('path');

// Multer config for report uploads
const storage = multer.diskStorage({
    destination: './public/uploads/',
    filename: function(req, file, cb) {
        cb(null, 'report-' + Date.now() + path.extname(file.originalname));
    }
});
const upload = multer({ storage: storage });

router.use(isLoggedIn);
router.use(isRole('admin'));

router.get('/dashboard', adminController.getDashboard);
router.post('/doctor/approve', adminController.approveDoctor);
router.get('/lab-bookings', adminController.getLabBookings);
router.post('/lab-report/upload', upload.single('report'), adminController.postUploadReport);

module.exports = router;
