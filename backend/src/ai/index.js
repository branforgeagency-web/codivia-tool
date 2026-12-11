// AI integration (Google Gemini). Everything AI-specific lives in this folder; features call it through
// services (e.g. services/aiReview.service.js). Keys: .env (see config/env.js), wording: config/aiReview.js.
const { aiSetup, parseServiceAccount } = require('./credentials');
const { generate } = require('./gemini');
const { buildChartInput, codingOf } = require('./chartInput');
const { parseOutput } = require('./parseOutput');

// True when .env has Vertex or Gemini credentials (an invalid key counts as not set up, and is logged once).
let warned = false;
const aiConfigured = () => {
  try {
    return Boolean(aiSetup());
  } catch (e) {
    if (!warned) console.error('[ai] ' + e.message);
    warned = true;
    return false;
  }
};

module.exports = { aiConfigured, aiSetup, parseServiceAccount, generate, buildChartInput, codingOf, parseOutput };
