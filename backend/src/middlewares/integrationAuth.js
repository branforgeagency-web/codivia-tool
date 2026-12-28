const crypto = require('crypto');
const config = require('../config/config');
const { INTEGRATION } = require('../config/integration');
const ApiError = require('../utils/ApiError');
const httpStatus = require('../utils/httpStatus');

const digest = (value) => crypto.createHash('sha256').update(String(value)).digest();

// Server-to-server calls: x-api-key must match. Off (503) until the key is set.
const keyAuth = (keyOf) => (req, res, next) => {
  const key = keyOf();
  if (!key) throw new ApiError(httpStatus.SERVICE_UNAVAILABLE, 'Integration is not configured');
  const sent = req.headers[INTEGRATION.apiKeyHeader] || '';
  if (!sent || !crypto.timingSafeEqual(digest(sent), digest(key))) {
    throw new ApiError(httpStatus.UNAUTHORIZED, 'Invalid integration key');
  }
  next();
};

module.exports = keyAuth(() => config.integration.apiKey); // partner portal
module.exports.websiteAuth = keyAuth(() => config.home.apiKey); // the Codivia website's server
