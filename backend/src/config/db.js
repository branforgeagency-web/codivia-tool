const mongoose = require('mongoose');
const config = require('./config');

// Every new connection to a remote database (Atlas) costs a DNS + TLS + login round trip
// (~0.3–0.6 s). minPoolSize keeps that many open and ready from start-up (the driver reopens
// dropped ones), so a page with several parallel queries never waits for new connections.
const connectDB = async () => {
  await mongoose.connect(config.mongo.url, { minPoolSize: config.mongo.minPoolSize, maxPoolSize: config.mongo.maxPoolSize });
  console.log(`MongoDB connected: ${mongoose.connection.host}/${mongoose.connection.name} (pool ${config.mongo.minPoolSize}–${config.mongo.maxPoolSize})`);
};

mongoose.connection.on('disconnected', () => console.warn('MongoDB disconnected'));
mongoose.connection.on('error', (err) => console.error('MongoDB error:', err.message));

module.exports = connectDB;
