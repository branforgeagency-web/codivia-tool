const mongoose = require('mongoose');
const { toJSON } = require('./plugins');

const { ObjectId } = mongoose.Schema.Types;

// One-click sign-in from a partner portal: a single-use ticket, only its sha256 hash is stored.
const ssoTicketSchema = new mongoose.Schema(
  {
    ticketHash: { type: String, required: true, unique: true, private: true },
    user: { type: ObjectId, ref: 'User', required: true },
    expiresAt: { type: Date, required: true },
    usedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

ssoTicketSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 3600 });
ssoTicketSchema.plugin(toJSON);

module.exports = mongoose.model('SsoTicket', ssoTicketSchema);
