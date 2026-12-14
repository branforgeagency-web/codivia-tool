const crypto = require('crypto');
const config = require('../config/config');
const { INTEGRATION } = require('../config/integration');
const ApiError = require('../utils/ApiError');
const httpStatus = require('../utils/httpStatus');

const digest = (value) => crypto.createHash('sha256').update(String(value)).digest();

// Server-to-server calls from a partner app. Off (503) until INTEGRATION_API_KEY is set.
const integrationAuth = (req, res, next) => {
  if (!config.integration.apiKey) throw new ApiError(httpStatus.SERVICE_UNAVAILABLE, 'Integration is not configured');
  const sent = req.headers[INTEGRATION.apiKeyHeader] || '';
  if (!sent || !crypto.timingSafeEqual(digest(sent), digest(config.integration.apiKey))) {
    throw new ApiError(httpStatus.UNAUTHORIZED, 'Invalid integration key');
  }
  next();
};

module.exports = integrationAuth;
