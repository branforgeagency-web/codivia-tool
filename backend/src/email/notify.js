const { User } = require('../models');
const config = require('../config/config');
const { sendEmail, emailEnabled } = require('./sender');

// Reusable: email one user by id. `build(user)` returns { subject, html, text } (or null to skip).
// Call without await from controllers, after the save: never throws, only logs.
const sendToUser = async (userId, build) => {
  if (!emailEnabled()) return { skipped: 'off' };
  try {
    const user = await User.findById(userId).select('name email').lean();
    if (!user || !user.email) return { skipped: 'no address' };
    const mail = await build(user);
    return mail ? await sendEmail({ to: user.email, ...mail }) : { skipped: 'nothing to send' };
  } catch (e) {
    console.warn(`[email] user ${userId}: ${e.message}`);
    return { failed: e.message };
  }
};

// Full link into the app, or '' when APP_URL is not set (the email then has no button).
const appLink = (path) => (config.email.appUrl ? config.email.appUrl + path : '');

module.exports = { sendToUser, appLink };
