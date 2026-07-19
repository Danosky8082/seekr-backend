const express = require('express');
const router = express.Router();
const authMiddleware = require('../middleware/authMiddleware');
const { createAlert, addLocationPing, cancelAlert } = require('../controllers/alertController');

router.use(authMiddleware);

router.post('/', createAlert);
router.post('/ping', addLocationPing);
router.patch('/:id/cancel', cancelAlert);

module.exports = router;