const mongoose = require('mongoose');

const registrationSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    registeredAt: { type: Date, default: Date.now, required: true },
  },
  { _id: false },
);

const eventSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true },
    description: { type: String, default: '', trim: true },
    date: { type: Date, required: true },
    location: { type: String, required: true, trim: true },
    capacity: { type: Number, required: true, min: 1 },
    organizerId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    registrations: { type: [registrationSchema], default: [] },
  },
  { timestamps: true },
);

eventSchema.index({
  'registrations.userId': 1,
  _id: 1
});


const Event = mongoose.models.Event || mongoose.model('Event', eventSchema);

function isValidId(id) {
  return mongoose.isValidObjectId(id);
}

function createEvent(eventData) {
  return Event.create(eventData);
}

function listEvents() {
  return Event.find().sort({ _id: 1 }).exec();
}

function findEventById(id) {
  if (!isValidId(id)) return null;
  return Event.findById(id).exec();
}

async function updateEvent(event, updates) {
  for (const [field, value] of Object.entries(updates)) {
    if (value !== undefined) event[field] = value;
  }
  return event.save();
}

function deleteEvent(event) {
  return event.deleteOne();
}

async function addRegistration(eventId, userId) {
  if (!isValidId(eventId)) return { error: 'not-found' };
  const updatedEvent = await Event.findOneAndUpdate(
    {
      _id: eventId,
      'registrations.userId': { $ne: userId },
      $expr: { $lt: [{ $size: '$registrations' }, '$capacity'] },
    },
    { $push: { registrations: { userId, registeredAt: new Date() } } },
    { new: true, runValidators: true },
  ).exec();

  if (updatedEvent) {
    const registration = updatedEvent.registrations.find((item) => item.userId.toString() === userId);
    return { event: updatedEvent, registration };
  }

  const event = await findEventById(eventId);
  if (!event) return { error: 'not-found' };
  if (event.registrations.some((item) => item.userId.toString() === userId)) {
    return { error: 'duplicate' };
  }
  return { error: 'full' };
}

async function removeRegistration(event, userId) {
  const updatedEvent = await Event.findOneAndUpdate(
    { _id: event._id, 'registrations.userId': userId },
    { $pull: { registrations: { userId } } },
    { new: true },
  ).exec();
  return Boolean(updatedEvent);
}

async function listUserRegistrations(userId) {
  const userEvents = await Event.find({ 'registrations.userId': userId }).sort({ _id: 1 }).exec();
  return userEvents.flatMap((event) => {
    const registration = event.registrations.find((item) => item.userId.toString() === userId);
    return registration ? [{ event, registeredAt: registration.registeredAt }] : [];
  });
}

module.exports = {
  Event,
  addRegistration,
  createEvent,
  deleteEvent,
  findEventById,
  listEvents,
  listUserRegistrations,
  removeRegistration,
  updateEvent,
};
