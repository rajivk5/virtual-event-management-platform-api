
const mongoose = require("mongoose");
require("dotenv").config();

const id = process.env.MONGO_ID;
const pass = process.env.MONGO_PASS;

async function connectDatabase() {
  try {
    if (!id || !pass) {
      throw new Error("MongoDB credentials are missing");
    }

    await mongoose.connect(
      `mongodb+srv://${encodeURIComponent(id)}:${encodeURIComponent(pass)}@cluster0.hbxy7dt.mongodb.net/test-app`
    );

    console.log("MongoDB connected successfully");

    return mongoose.connection;

  } catch (error) {
    throw new Error(
      `Failed to connect to MongoDB: ${error.message}`,
      { cause: error }
    );
  }
}

async function disconnectDatabase() {
  await mongoose.disconnect();
  console.log("MongoDB disconnected");
}

module.exports = {
  connectDatabase,
  disconnectDatabase
};
