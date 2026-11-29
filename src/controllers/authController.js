const jwt = require('jsonwebtoken');
const { JWT_SECRET, TOKEN_EXPIRY } = require('../config/auth');
const { createUser, findUserByEmail, verifyPassword } = require('../models/userModel');

function sendError(res, status, message) {
  return res.status(status).json({ error: message });
}

function publicUser(user) {
  return { id: user.id, name: user.name, email: user.email, role: user.role };
}

function createToken(user) {
  return jwt.sign(publicUser(user), JWT_SECRET, { expiresIn: TOKEN_EXPIRY });
}

async function register(req, res, next) {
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
    if (await findUserByEmail(email)) return sendError(res, 409, 'Email is already registered');

    const user = await createUser({ name, email, password, role });
    if (!user) return sendError(res, 409, 'Email is already registered');
    return res.status(201).json({ user: publicUser(user), token: createToken(user) });
  } catch (error) {
    return next(error);
  }
}

async function login(req, res, next) {
  try {
    const { email, password } = req.body || {};
    if (typeof email !== 'string' || typeof password !== 'string') {
      return sendError(res, 400, 'Email and password are required');
    }
    const user = await findUserByEmail(email);
    if (!user || !(await verifyPassword(user, password))) {
      return sendError(res, 401, 'Invalid email or password');
    }
    return res.json({ user: publicUser(user), token: createToken(user) });
  } catch (error) {
    return next(error);
  }
}

module.exports = { login, register };
