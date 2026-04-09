const express = require('express');
const router = express.Router();
const doctorController = require('../controllers/doctorController');
const { isLoggedIn, isRole } = require('../middleware/auth');

router.use(isLoggedIn);
router.use(isRole('doctor'));

router.get('/dashboard', doctorController.getDashboard);
router.post('/appointment/update', doctorController.updateAppointmentStatus);
router.post('/lab-status/update', doctorController.updateLabStatus);

module.exports = router;
