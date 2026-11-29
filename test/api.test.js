const { after, afterEach, before, beforeEach, test } = require('node:test');
const assert = require('node:assert/strict');
const { once } = require('node:events');
const { MongoMemoryServer } = require('mongodb-memory-server');
const { app } = require('../app');
const { connectDatabase, disconnectDatabase } = require('../config/database');
const { Event } = require('../models/eventModel');
const { User } = require('../models/userModel');
const { notificationEvents } = require('../services/notificationService');

let server;
let baseUrl;
let mongoServer;

before(async () => {
  mongoServer = await MongoMemoryServer.create({ instance: { dbName: 'virtual-events-test' } });
  await connectDatabase(mongoServer.getUri());
});

after(async () => {
  await disconnectDatabase();
  await mongoServer.stop();
});

beforeEach(async () => {
  await Promise.all([User.deleteMany({}), Event.deleteMany({})]);
  server = app.listen(0);
  await once(server, 'listening');
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

afterEach(async () => {
  server.close();
  await once(server, 'close');
});

async function request(path, { method = 'GET', token, body } = {}) {
  const response = await fetch(`${baseUrl}${path}`, {
    method,
    headers: {
      ...(body === undefined ? {} : { 'content-type': 'application/json' }),
      ...(token ? { authorization: `Bearer ${token}` } : {}),
    },
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
  const data = response.status === 204 ? undefined : await response.json();
  return { response, data };
}

async function createUser(role, email = `${role}@example.com`) {
  const { response, data } = await request('/register', {
    method: 'POST',
    body: { name: role, email, password: 'valid-password', role },
  });
  assert.equal(response.status, 201);
  return data;
}

async function createEvent(token, overrides = {}) {
  const { response, data } = await request('/events', {
    method: 'POST',
    token,
    body: {
      title: 'Community meetup',
      description: 'A virtual gathering',
      date: '2027-01-15T18:00:00.000Z',
      location: 'Online',
      capacity: 2,
      ...overrides,
    },
  });
  assert.equal(response.status, 201);
  return data;
}

test('registers users, hashes passwords, and authenticates login', async () => {
  const registered = await createUser('attendee');
  assert.equal(registered.user.email, 'attendee@example.com');
  assert.equal(registered.user.role, 'attendee');
  assert.ok(registered.token);
  assert.equal(JSON.stringify(registered).includes('valid-password'), false);

  const login = await request('/login', {
    method: 'POST',
    body: { email: 'ATTENDEE@example.com', password: 'valid-password' },
  });
  assert.equal(login.response.status, 200);
  assert.equal(login.data.user.id, registered.user.id);

  const invalid = await request('/login', {
    method: 'POST',
    body: { email: 'attendee@example.com', password: 'wrong-password' },
  });
  assert.equal(invalid.response.status, 401);
  assert.deepEqual(invalid.data, { error: 'Invalid email or password' });

  const duplicate = await request('/register', {
    method: 'POST',
    body: { name: 'Another attendee', email: 'ATTENDEE@example.com', password: 'valid-password' },
  });
  assert.equal(duplicate.response.status, 409);
});

test('validates input and requires authentication and organizer role for event creation', async () => {
  const attendee = await createUser('attendee');
  const noToken = await request('/events', {
    method: 'POST',
    body: { title: 'No auth' },
  });
  assert.equal(noToken.response.status, 401);

  const forbidden = await request('/events', {
    method: 'POST',
    token: attendee.token,
    body: { title: 'No organizer' },
  });
  assert.equal(forbidden.response.status, 403);

  const badInput = await request('/register', {
    method: 'POST',
    body: { name: 'Missing details', email: 'not-an-email', password: 'short' },
  });
  assert.equal(badInput.response.status, 400);
});

test('organizers can create, list, update, and delete only their own events', async () => {
  const organizer = await createUser('organizer');
  const otherOrganizer = await createUser('organizer', 'other@example.com');
  const created = await createEvent(organizer.token);

  assert.equal((await request('/events')).data.length, 1);
  assert.equal((await request(`/events/${created.id}`)).data.title, 'Community meetup');

  const update = await request(`/events/${created.id}`, {
    method: 'PUT',
    token: organizer.token,
    body: { title: 'Updated meetup', capacity: 3 },
  });
  assert.equal(update.response.status, 200);
  assert.equal(update.data.title, 'Updated meetup');
  assert.equal(update.data.capacity, 3);

  const forbidden = await request(`/events/${created.id}`, {
    method: 'PUT',
    token: otherOrganizer.token,
    body: { title: 'Intrusion' },
  });
  assert.equal(forbidden.response.status, 403);

  const deletedByOther = await request(`/events/${created.id}`, {
    method: 'DELETE',
    token: otherOrganizer.token,
  });
  assert.equal(deletedByOther.response.status, 403);
  const deleted = await request(`/events/${created.id}`, {
    method: 'DELETE',
    token: organizer.token,
  });
  assert.equal(deleted.response.status, 204);
  assert.equal((await request(`/events/${created.id}`)).response.status, 404);
});

test('attendees can register, receive an awaited notification, list, and cancel registrations', async () => {
  const organizer = await createUser('organizer');
  const attendee = await createUser('attendee');
  const event = await createEvent(organizer.token);
  const notificationPromise = once(notificationEvents, 'registration-confirmation');

  const registered = await request(`/events/${event.id}/register`, {
    method: 'POST',
    token: attendee.token,
  });
  const [notification] = await notificationPromise;
  assert.equal(registered.response.status, 201);
  assert.equal(notification.email, 'attendee@example.com');
  assert.equal(notification.eventId, event.id);
  assert.equal((await request('/users/me/registrations', { token: attendee.token })).data.length, 1);

  const duplicate = await request(`/events/${event.id}/register`, {
    method: 'POST',
    token: attendee.token,
  });
  assert.equal(duplicate.response.status, 409);

  const canceled = await request(`/events/${event.id}/register`, {
    method: 'DELETE',
    token: attendee.token,
  });
  assert.equal(canceled.response.status, 204);
  assert.equal((await request('/users/me/registrations', { token: attendee.token })).data.length, 0);
});

test('rejects registrations for full events and prevents reducing capacity below registrations', async () => {
  const organizer = await createUser('organizer');
  const attendeeOne = await createUser('attendee', 'one@example.com');
  const attendeeTwo = await createUser('attendee', 'two@example.com');
  const event = await createEvent(organizer.token, { capacity: 1 });
  await request(`/events/${event.id}/register`, { method: 'POST', token: attendeeOne.token });

  const full = await request(`/events/${event.id}/register`, {
    method: 'POST',
    token: attendeeTwo.token,
  });
  assert.equal(full.response.status, 409);

  const invalidCapacity = await request(`/events/${event.id}`, {
    method: 'PUT',
    token: organizer.token,
    body: { capacity: 0 },
  });
  assert.equal(invalidCapacity.response.status, 400);
});
