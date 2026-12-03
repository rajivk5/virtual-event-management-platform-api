const mongoose = require("mongoose");
require("dotenv").config();

const { MONGO_ID, MONGO_PASS } = process.env;

const getMongoURI = () => {
  if (!MONGO_ID || !MONGO_PASS) {
    throw new Error("MongoDB credentials are missing");
  }

  return `mongodb+srv://${encodeURIComponent(MONGO_ID)}:${encodeURIComponent(MONGO_PASS)}@cluster0.hbxy7dt.mongodb.net/test-app`;
};

const connectDatabase = async (uri = getMongoURI()) => {
  try {
    await mongoose.connect(uri);
    console.log("MongoDB connected successfully");
  } catch (error) {
    console.error("MongoDB connection failed:", error.message);
    throw error;
  }
};

const disconnectDatabase = async () => {
  try {
    await mongoose.disconnect();
    console.log("MongoDB disconnected successfully");
  } catch (error) {
    console.error("MongoDB disconnection failed:", error.message);
    throw error;
  }
};

module.exports = {
  connectDatabase,
  disconnectDatabase,
};
