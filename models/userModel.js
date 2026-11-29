const crypto = require('node:crypto');
const bcrypt = require('bcryptjs');

const users = [];

async function createUser({ name, email, password, role }) {
  const normalizedEmail = email.trim().toLowerCase();
  if (users.some((user) => user.email === normalizedEmail)) return null;

  const user = {
    id: crypto.randomUUID(),
    name: name.trim(),
    email: normalizedEmail,
    passwordHash: await bcrypt.hash(password, 10),
    role,
  };
  users.push(user);
  return user;
}

function findUserByEmail(email) {
  return users.find((user) => user.email === email.trim().toLowerCase()) || null;
}

async function verifyPassword(user, password) {
  return bcrypt.compare(password, user.passwordHash);
}

function resetUsers() {
  users.length = 0;
}

module.exports = { createUser, findUserByEmail, resetUsers, verifyPassword };
