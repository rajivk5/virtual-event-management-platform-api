const express = require('express');
const eventController = require('../controllers/eventController');
const { requireAuth, requireEventOwner, requireRole } = require('../middleware/auth');
const asyncHandler = require('../middleware/asyncHandler');

const router = express.Router();

router.get('/', asyncHandler(eventController.listEvents));
router.get('/:id', asyncHandler(eventController.getEvent));
router.post('/', requireAuth, requireRole('organizer'), asyncHandler(eventController.createEvent));
router.put('/:id', requireAuth, requireRole('organizer'), requireEventOwner, asyncHandler(eventController.updateEvent));
router.delete('/:id', requireAuth, requireRole('organizer'), requireEventOwner, asyncHandler(eventController.deleteEvent));
router.post('/:id/register', requireAuth, requireRole('attendee'), asyncHandler(eventController.registerForEvent));
router.delete('/:id/register', requireAuth, requireRole('attendee'), asyncHandler(eventController.cancelRegistration));

module.exports = router;
