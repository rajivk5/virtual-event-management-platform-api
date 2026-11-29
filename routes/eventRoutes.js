const express = require('express');
const eventController = require('../controllers/eventController');
const { requireAuth, requireEventOwner, requireRole } = require('../middleware/auth');

const router = express.Router();

router.get('/', eventController.listEvents);
router.get('/:id', eventController.getEvent);
router.post('/', requireAuth, requireRole('organizer'), eventController.createEvent);
router.put('/:id', requireAuth, requireRole('organizer'), requireEventOwner, eventController.updateEvent);
router.delete('/:id', requireAuth, requireRole('organizer'), requireEventOwner, eventController.deleteEvent);
router.post('/:id/register', requireAuth, requireRole('attendee'), eventController.registerForEvent);
router.delete('/:id/register', requireAuth, requireRole('attendee'), eventController.cancelRegistration);

module.exports = router;
