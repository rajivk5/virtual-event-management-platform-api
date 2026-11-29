const eventModel = require('../models/eventModel');
const { sendRegistrationConfirmation } = require('../services/notificationService');

function sendError(res, status, message) {
  return res.status(status).json({ error: message });
}

function eventResponse(event) {
  return {
    id: event.id,
    title: event.title,
    description: event.description,
    date: event.date,
    location: event.location,
    capacity: event.capacity,
    organizerId: event.organizerId.toString(),
    attendeeCount: event.registrations.length,
  };
}

async function listEvents(req, res) {
  const events = await eventModel.listEvents();
  return res.json(events.map(eventResponse));
}

async function getEvent(req, res) {
  const event = await eventModel.findEventById(req.params.id);
  if (!event) return sendError(res, 404, 'Event not found');
  return res.json(eventResponse(event));
}

async function createEvent(req, res) {
  const { title, description = '', date, location, capacity } = req.body || {};
  if (typeof title !== 'string' || title.trim().length < 1) {
    return sendError(res, 400, 'Title is required');
  }
  if (typeof date !== 'string' || Number.isNaN(Date.parse(date))) {
    return sendError(res, 400, 'A valid event date is required');
  }
  if (typeof location !== 'string' || location.trim().length < 1) {
    return sendError(res, 400, 'Location is required');
  }
  if (!Number.isInteger(capacity) || capacity < 1) {
    return sendError(res, 400, 'Capacity must be a positive integer');
  }
  if (typeof description !== 'string') {
    return sendError(res, 400, 'Description must be a string');
  }

  const event = await eventModel.createEvent({
    title,
    description,
    date,
    location,
    capacity,
    organizerId: req.user.id,
  });
  return res.status(201).json(eventResponse(event));
}

async function updateEvent(req, res) {
  const { title, description, date, location, capacity } = req.body || {};
  if (title !== undefined && (typeof title !== 'string' || title.trim().length < 1)) {
    return sendError(res, 400, 'Title must be a non-empty string');
  }
  if (description !== undefined && typeof description !== 'string') {
    return sendError(res, 400, 'Description must be a string');
  }
  if (date !== undefined && (typeof date !== 'string' || Number.isNaN(Date.parse(date)))) {
    return sendError(res, 400, 'A valid event date is required');
  }
  if (location !== undefined && (typeof location !== 'string' || location.trim().length < 1)) {
    return sendError(res, 400, 'Location must be a non-empty string');
  }
  if (
    capacity !== undefined &&
    (!Number.isInteger(capacity) || capacity < 1 || capacity < req.event.registrations.length)
  ) {
    return sendError(res, 400, 'Capacity must be a positive integer no lower than current registrations');
  }

  const event = await eventModel.updateEvent(req.event, { title, description, date, location, capacity });
  return res.json(eventResponse(event));
}

async function deleteEvent(req, res) {
  await eventModel.deleteEvent(req.event);
  return res.status(204).end();
}

async function registerForEvent(req, res, next) {
  const result = await eventModel.addRegistration(req.params.id, req.user.id);
  if (result.error === 'not-found') return sendError(res, 404, 'Event not found');
  if (result.error === 'duplicate') return sendError(res, 409, 'Already registered for this event');
  if (result.error === 'full') return sendError(res, 409, 'Event is at capacity');

  await sendRegistrationConfirmation({
    eventId: result.event.id,
    eventTitle: result.event.title,
    userId: req.user.id,
    email: req.user.email,
    name: req.user.name,
  });
  return res.status(201).json({
    message: 'Registration successful',
    registration: {
      eventId: result.event.id,
      registeredAt: result.registration.registeredAt,
    },
  });
}

async function cancelRegistration(req, res) {
  const event = await eventModel.findEventById(req.params.id);
  if (!event) return sendError(res, 404, 'Event not found');
  if (!(await eventModel.removeRegistration(event, req.user.id))) {
    return sendError(res, 404, 'Registration not found');
  }
  return res.status(204).end();
}

async function listMyRegistrations(req, res) {
  const registrations = (await eventModel.listUserRegistrations(req.user.id)).map(({ event, registeredAt }) => ({
    event: eventResponse(event),
    registeredAt,
  }));
  return res.json(registrations);
}

module.exports = {
  cancelRegistration,
  createEvent,
  deleteEvent,
  getEvent,
  listEvents,
  listMyRegistrations,
  registerForEvent,
  updateEvent,
};
