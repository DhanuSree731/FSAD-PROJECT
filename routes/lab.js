const express = require('express');
const router = express.Router();
const labController = require('../controllers/labController');
const { isLoggedIn, isRole } = require('../middleware/auth');

router.use(isLoggedIn);
router.use(isRole('lab'));

router.get('/dashboard', labController.getDashboard);
router.post('/status/update', labController.updateStatus);

module.exports = router;
