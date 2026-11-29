const bcrypt = require('bcryptjs');
const mongoose = require('mongoose');

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true, select: false },
    role: { type: String, enum: ['organizer', 'attendee'], default: 'attendee' },
  },
  { timestamps: true },
);

const User = mongoose.models.User || mongoose.model('User', userSchema);

async function createUser({ name, email, password, role }) {
  const passwordHash = await bcrypt.hash(password, 10);
  try {
    return await User.create({ name, email: email.trim().toLowerCase(), passwordHash, role });
  } catch (error) {
    if (error.code === 11000) return null;
    throw error;
  }
}

function findUserByEmail(email) {
  return User.findOne({ email: email.trim().toLowerCase() }).select('+passwordHash').exec();
}

function verifyPassword(user, password) {
  return bcrypt.compare(password, user.passwordHash);
}

module.exports = { User, createUser, findUserByEmail, verifyPassword };
