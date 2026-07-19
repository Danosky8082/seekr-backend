const express = require('express');
const router = express.Router();
const authMiddleware = require('../middleware/authMiddleware');
const {
  addContact,
  getContacts,
  deleteContact,
  getMyInvites,
  respondToInvite,
} = require('../controllers/contactController');

router.use(authMiddleware);

router.post('/', addContact);
router.get('/', getContacts);
router.delete('/:id', deleteContact);
router.get('/invites', getMyInvites);
router.patch('/invites/:id', respondToInvite);

module.exports = router;