const express = require('express');
const eventController = require('../controllers/eventController');
const { requireAuth, requireRole } = require('../middleware/auth');

const router = express.Router();

router.get('/me/registrations', requireAuth, requireRole('attendee'), eventController.listMyRegistrations);

module.exports = router;
