const mongoose = require("mongoose");
const User = require('../models/User');

async function connectDB() {
  await mongoose.connect(process.env.MONGO_URI);
  await createDefaultUser();
}

async function createDefaultUser() {
    const existing = await User.findOne();
    if (!existing) {
        await User.create({
            name: 'Qasim Ali',
            email: 'qasimali24@gmail.com'
        });
    }
}

module.exports = connectDB;
