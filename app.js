const crypto = require('node:crypto');
const EventEmitter = require('node:events');
const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');

const JWT_SECRET = process.env.JWT_SECRET || 'development-only-change-me';
const TOKEN_EXPIRY = '1h';
const users = [];
const events = [];
const notificationEvents = new EventEmitter();

if (process.env.NODE_ENV === 'production' && !process.env.JWT_SECRET) {
  throw new Error('JWT_SECRET must be set in production');
}

function createNotificationService(emitter) {
  return {
    async sendRegistrationConfirmation(notification) {
      await new Promise((resolve) => setImmediate(resolve));
      emitter.emit('registration-confirmation', notification);
      return { queued: true };
    },
  };
}

const notifications = createNotificationService(notificationEvents);

function eventResponse(event) {
  const { registrations, ...publicEvent } = event;
  return { ...publicEvent, attendeeCount: registrations.length };
}

function sendError(res, status, message) {
  return res.status(status).json({ error: message });
}

function requireAuth(req, res, next) {
  const authorization = req.get('authorization');
  if (!authorization || !authorization.startsWith('Bearer ')) {
    return sendError(res, 401, 'Authentication required');
  }

  try {
    req.user = jwt.verify(authorization.slice(7), JWT_SECRET);
    return next();
  } catch {
    return sendError(res, 401, 'Invalid or expired token');
  }
}

function requireRole(role) {
  return (req, res, next) => {
    if (req.user.role !== role) {
      return sendError(res, 403, `${role} role required`);
    }
    return next();
  };
}

function eventOwnedByUser(req, res, next) {
  const event = events.find((item) => item.id === req.params.id);
  if (!event) return sendError(res, 404, 'Event not found');
  if (event.organizerId !== req.user.id) {
    return sendError(res, 403, 'You can only manage your own events');
  }
  req.event = event;
  return next();
}

const app = express();
app.use(express.json({ limit: '100kb' }));

app.post('/register', async (req, res, next) => {
  try {
    const { name, email, password, role = 'attendee' } = req.body || {};
    if (typeof name !== 'string' || name.trim().length < 1) {
      return sendError(res, 400, 'Name is required');
    }
    if (typeof email !== 'string' || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      return sendError(res, 400, 'A valid email is required');
    }
    if (typeof password !== 'string' || password.length < 8) {
      return sendError(res, 400, 'Password must be at least 8 characters');
    }
    if (!['organizer', 'attendee'].includes(role)) {
      return sendError(res, 400, 'Role must be organizer or attendee');
    }

    const normalizedEmail = email.trim().toLowerCase();
    if (users.some((user) => user.email === normalizedEmail)) {
      return sendError(res, 409, 'Email is already registered');
    }

    const passwordHash = await bcrypt.hash(password, 10);
    if (users.some((item) => item.email === normalizedEmail)) {
      return sendError(res, 409, 'Email is already registered');
    }

    const user = {
      id: crypto.randomUUID(),
      name: name.trim(),
      email: normalizedEmail,
      passwordHash,
      role,
    };
    users.push(user);
    const token = jwt.sign({ id: user.id, name: user.name, email: user.email, role: user.role }, JWT_SECRET, {
      expiresIn: TOKEN_EXPIRY,
    });
    return res.status(201).json({
      user: { id: user.id, name: user.name, email: user.email, role: user.role },
      token,
    });
  } catch (error) {
    return next(error);
  }
});

app.post('/login', async (req, res, next) => {
  try {
    const { email, password } = req.body || {};
    if (typeof email !== 'string' || typeof password !== 'string') {
      return sendError(res, 400, 'Email and password are required');
    }
    const user = users.find((item) => item.email === email.trim().toLowerCase());
    if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
      return sendError(res, 401, 'Invalid email or password');
    }

    const token = jwt.sign({ id: user.id, name: user.name, email: user.email, role: user.role }, JWT_SECRET, {
      expiresIn: TOKEN_EXPIRY,
    });
    return res.json({
      user: { id: user.id, name: user.name, email: user.email, role: user.role },
      token,
    });
  } catch (error) {
    return next(error);
  }
});

app.get('/events', (req, res) => {
  return res.json(events.map(eventResponse));
});

app.get('/events/:id', (req, res) => {
  const event = events.find((item) => item.id === req.params.id);
  if (!event) return sendError(res, 404, 'Event not found');
  return res.json(eventResponse(event));
});

app.post('/events', requireAuth, requireRole('organizer'), (req, res) => {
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

  const event = {
    id: crypto.randomUUID(),
    title: title.trim(),
    description: description.trim(),
    date,
    location: location.trim(),
    capacity,
    organizerId: req.user.id,
    registrations: [],
  };
  events.push(event);
  return res.status(201).json(eventResponse(event));
});

app.put('/events/:id', requireAuth, requireRole('organizer'), eventOwnedByUser, (req, res) => {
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
  if (capacity !== undefined && (!Number.isInteger(capacity) || capacity < 1 || capacity < req.event.registrations.length)) {
    return sendError(res, 400, 'Capacity must be a positive integer no lower than current registrations');
  }

  if (title !== undefined) req.event.title = title.trim();
  if (description !== undefined) req.event.description = description.trim();
  if (date !== undefined) req.event.date = date;
  if (location !== undefined) req.event.location = location.trim();
  if (capacity !== undefined) req.event.capacity = capacity;
  return res.json(eventResponse(req.event));
});

app.delete('/events/:id', requireAuth, requireRole('organizer'), eventOwnedByUser, (req, res) => {
  events.splice(events.indexOf(req.event), 1);
  return res.status(204).end();
});

app.post('/events/:id/register', requireAuth, requireRole('attendee'), async (req, res, next) => {
  try {
    const event = events.find((item) => item.id === req.params.id);
    if (!event) return sendError(res, 404, 'Event not found');
    if (event.registrations.some((registration) => registration.userId === req.user.id)) {
      return sendError(res, 409, 'Already registered for this event');
    }
    if (event.registrations.length >= event.capacity) {
      return sendError(res, 409, 'Event is at capacity');
    }

    const registration = { userId: req.user.id, registeredAt: new Date().toISOString() };
    event.registrations.push(registration);
    await notifications.sendRegistrationConfirmation({
      eventId: event.id,
      eventTitle: event.title,
      userId: req.user.id,
      email: req.user.email,
      name: req.user.name,
    });
    return res.status(201).json({
      message: 'Registration successful',
      registration: { eventId: event.id, registeredAt: registration.registeredAt },
    });
  } catch (error) {
    return next(error);
  }
});

app.get('/users/me/registrations', requireAuth, requireRole('attendee'), (req, res) => {
  const registrations = events.flatMap((event) => {
    const registration = event.registrations.find((item) => item.userId === req.user.id);
    return registration ? [{ event: eventResponse(event), registeredAt: registration.registeredAt }] : [];
  });
  return res.json(registrations);
});

app.delete('/events/:id/register', requireAuth, requireRole('attendee'), (req, res) => {
  const event = events.find((item) => item.id === req.params.id);
  if (!event) return sendError(res, 404, 'Event not found');
  const registrationIndex = event.registrations.findIndex((item) => item.userId === req.user.id);
  if (registrationIndex === -1) return sendError(res, 404, 'Registration not found');
  event.registrations.splice(registrationIndex, 1);
  return res.status(204).end();
});

app.use((req, res) => sendError(res, 404, 'Route not found'));
app.use((error, req, res, next) => {
  if (res.headersSent) return next(error);
  if (error instanceof SyntaxError && error.status === 400 && 'body' in error) {
    return sendError(res, 400, 'Invalid JSON body');
  }
  console.error(error.message);
  return sendError(res, 500, 'Internal server error');
});

function resetState() {
  users.length = 0;
  events.length = 0;
}

module.exports = { app, notificationEvents, resetState };
