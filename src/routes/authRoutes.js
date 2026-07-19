const express = require('express');
const router = express.Router();
const authMiddleware = require('../middleware/authMiddleware');
const { register, login, savePushToken, setPins, verifyPin, getPinStatus } = require('../controllers/authController');

router.post('/register', register);
router.post('/login', login);
router.post('/push-token', authMiddleware, savePushToken);
router.post('/pins', authMiddleware, setPins);
router.post('/verify-pin', authMiddleware, verifyPin);
router.get('/pin-status', authMiddleware, getPinStatus);

module.exports = router;