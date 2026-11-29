const crypto = require('node:crypto');

const events = [];

function createEvent({ title, description, date, location, capacity, organizerId }) {
  const event = {
    id: crypto.randomUUID(),
    title: title.trim(),
    description: description.trim(),
    date,
    location: location.trim(),
    capacity,
    organizerId,
    registrations: [],
  };
  events.push(event);
  return event;
}

function listEvents() {
  return events;
}

function findEventById(id) {
  return events.find((event) => event.id === id) || null;
}

function updateEvent(event, updates) {
  if (updates.title !== undefined) event.title = updates.title.trim();
  if (updates.description !== undefined) event.description = updates.description.trim();
  if (updates.date !== undefined) event.date = updates.date;
  if (updates.location !== undefined) event.location = updates.location.trim();
  if (updates.capacity !== undefined) event.capacity = updates.capacity;
  return event;
}

function deleteEvent(event) {
  const index = events.indexOf(event);
  if (index !== -1) events.splice(index, 1);
}

function addRegistration(event, userId) {
  if (event.registrations.some((registration) => registration.userId === userId)) {
    return { error: 'duplicate' };
  }
  if (event.registrations.length >= event.capacity) return { error: 'full' };

  const registration = { userId, registeredAt: new Date().toISOString() };
  event.registrations.push(registration);
  return { registration };
}

function findRegistration(event, userId) {
  return event.registrations.find((registration) => registration.userId === userId) || null;
}

function removeRegistration(event, userId) {
  const index = event.registrations.findIndex((registration) => registration.userId === userId);
  if (index === -1) return false;
  event.registrations.splice(index, 1);
  return true;
}

function listUserRegistrations(userId) {
  return events.flatMap((event) => {
    const registration = findRegistration(event, userId);
    return registration ? [{ event, registeredAt: registration.registeredAt }] : [];
  });
}

function resetEvents() {
  events.length = 0;
}

module.exports = {
  addRegistration,
  createEvent,
  deleteEvent,
  findEventById,
  findRegistration,
  listEvents,
  listUserRegistrations,
  removeRegistration,
  resetEvents,
  updateEvent,
};
