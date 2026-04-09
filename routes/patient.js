const express = require('express');
const router = express.Router();
const patientController = require('../controllers/patientController');
const { isLoggedIn, isRole } = require('../middleware/auth');

router.use(isLoggedIn);
router.use(isRole('patient'));

router.get('/dashboard', patientController.getDashboard);
router.post('/location', patientController.updateLocation);
router.get('/hospitals', patientController.getNearbyHospitals);
router.get('/hospitals/:hospitalId/doctors', patientController.getDoctorsInHospital);
router.get('/book/:doctorId', patientController.getBookAppointment);
router.post('/book', patientController.postBookAppointment);
router.get('/appointment/:id', patientController.getAppointmentDetails);
router.get('/payment/:id', patientController.getPayment);
router.post('/payment', patientController.postPayment);
router.get('/payment-otp', patientController.getPaymentOtp);
router.post('/payment-otp', patientController.postPaymentOtp);
router.get('/history', patientController.getHistory);
router.post('/appointment/cancel', patientController.cancelAppointment);
router.post('/appointment/reschedule', patientController.rescheduleAppointment);
router.get('/lab-report/:id', patientController.downloadReport);
router.get('/ai-suggestion', patientController.getAiSuggestion);
router.get('/lab-tests', patientController.getLabTests);
router.post('/lab-tests/book', patientController.postBookLabTest);

// Review & Contact Actions
router.post('/review/submit', patientController.submitReview);
router.get('/contact', patientController.getContact);
router.post('/contact', patientController.postContact);

module.exports = router;
