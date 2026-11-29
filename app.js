const express = require('express');
const authRoutes = require('./routes/authRoutes');
const eventRoutes = require('./routes/eventRoutes');
const userRoutes = require('./routes/userRoutes');
const { resetEvents } = require('./models/eventModel');
const { resetUsers } = require('./models/userModel');
const { notificationEvents } = require('./services/notificationService');

const app = express();

app.use(express.json({ limit: '100kb' }));
app.use(authRoutes);
app.use('/events', eventRoutes);
app.use('/users', userRoutes);

app.use((req, res) => res.status(404).json({ error: 'Route not found' }));
app.use((error, req, res, next) => {
  if (res.headersSent) return next(error);
  if (error instanceof SyntaxError && error.status === 400 && 'body' in error) {
    return res.status(400).json({ error: 'Invalid JSON body' });
  }
  console.error(error.message);
  return res.status(500).json({ error: 'Internal server error' });
});

function resetState() {
  resetUsers();
  resetEvents();
}

module.exports = { app, notificationEvents, resetState };
