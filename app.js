const express = require('express');
const authRoutes = require('./routes/authRoutes');
const eventRoutes = require('./routes/eventRoutes');
const userRoutes = require('./routes/userRoutes');
const mongoose = require('mongoose');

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
  if (error instanceof mongoose.Error.ValidationError || error instanceof mongoose.Error.CastError) {
    return res.status(400).json({ error: 'Invalid request data' });
  }
  if (error.code === 11000) {
    return res.status(409).json({ error: 'A record with that value already exists' });
  }
  console.error(error.message);
  return res.status(500).json({ error: 'Internal server error' });
});

module.exports = { app };
