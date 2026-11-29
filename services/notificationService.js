const EventEmitter = require('node:events');

const notificationEvents = new EventEmitter();

async function sendRegistrationConfirmation(notification) {
  await new Promise((resolve) => setImmediate(resolve));
  notificationEvents.emit('registration-confirmation', notification);
  return { queued: true };
}

module.exports = { notificationEvents, sendRegistrationConfirmation };
