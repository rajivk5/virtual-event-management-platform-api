const jwt = require('jsonwebtoken');
const { JWT_SECRET } = require('../config/auth');
const { findEventById } = require('../models/eventModel');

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
    if (req.user.role !== role) return sendError(res, 403, `${role} role required`);
    return next();
  };
}

function requireEventOwner(req, res, next) {
  const event = findEventById(req.params.id);
  if (!event) return sendError(res, 404, 'Event not found');
  if (event.organizerId !== req.user.id) {
    return sendError(res, 403, 'You can only manage your own events');
  }
  req.event = event;
  return next();
}

module.exports = { requireAuth, requireEventOwner, requireRole };
