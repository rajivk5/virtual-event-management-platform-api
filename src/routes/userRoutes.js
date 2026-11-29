const express = require('express');
const eventController = require('../controllers/eventController');
const { requireAuth, requireRole } = require('../middleware/auth');
const asyncHandler = require('../middleware/asyncHandler');

const router = express.Router();

router.get('/me/registrations', requireAuth, requireRole('attendee'), asyncHandler(eventController.listMyRegistrations));

module.exports = router;
