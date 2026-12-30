const mongoose = require('mongoose');
const app = require('./app');
const config = require('./config/config');
const connectDB = require('./config/db');
const { codeService, packReminderService } = require('./services');

// Longer than the AWS load balancer's idle timeout (240 s, deploy/aws-setup.sh); otherwise it reuses
// connections Node has just closed and users get random 502 errors.
const KEEP_ALIVE_MS = 250 * 1000;

let server;
let stopReminders = () => {};

const start = async () => {
  try {
    await connectDB();
    server = app.listen(config.port, () => {
      console.log(`Server running on http://localhost:${config.port} (${config.env})`);
    });
    stopReminders = packReminderService.startPackReminders(); // "your package ends soon" emails
    // Not awaited: the server is usable meanwhile, and a failure here is retried on the first search.
    codeService
      .warmCodeCache()
      .then((n) => console.log(`Code search ready (${n} codes in memory)`))
      .catch((err) => console.error('Code search preload failed:', err.message));
  } catch (err) {
    console.error('Could not start server:', err.message);
    process.exit(1);
  }
};

const shutdown = async (signal) => {
  console.log(`${signal} received, shutting down`);
  stopReminders();
  if (server) await new Promise((resolve) => server.close(resolve));
  await mongoose.connection.close();
  process.exit(0);
};

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('unhandledRejection', (err) => {
  console.error('Unhandled rejection:', err);
  shutdown('unhandledRejection');
});

start();
