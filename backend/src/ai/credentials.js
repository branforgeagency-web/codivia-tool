// Which Gemini backend .env sets up: Vertex AI (service account) or the Gemini API (API key).
// Read once; never logged or sent to the browser.
const env = require('../config/env');

const list = (s) =>
  String(s || '')
    .split(',')
    .map((x) => x.trim())
    .filter(Boolean);

// The service-account key as JSON text or base64 of it. dotenv can't hold a multi-line value
// unquoted, so the key usually comes as one line; private_key's "\n" may arrive escaped.
const parseServiceAccount = (raw) => {
  const text = String(raw || '').trim();
  if (!text) return null;
  const json = text.startsWith('{') ? text : Buffer.from(text, 'base64').toString('utf8');
  let key;
  try {
    key = JSON.parse(json);
  } catch {
    throw new Error('GOOGLE_SERVICE_ACCOUNT_JSON is not valid JSON (put the key file on one line, in single quotes, or base64 it)');
  }
  if (!key.client_email || !key.private_key) throw new Error('GOOGLE_SERVICE_ACCOUNT_JSON needs client_email and private_key');
  return { ...key, private_key: String(key.private_key).replace(/\\n/g, '\n') };
};

let cached;
// { provider: 'vertex' | 'gemini', models: [main, ...fallbacks], clientOptions } or null when not set up.
const aiSetup = (source = env) => {
  if (cached !== undefined && source === env) return cached;
  let setup = null;
  const account = parseServiceAccount(source.GOOGLE_SERVICE_ACCOUNT_JSON);
  if (account) {
    setup = {
      provider: 'vertex',
      models: [source.VERTEX_MODEL || 'gemini-3.5-flash', ...list(source.VERTEX_FALLBACK_MODELS)],
      clientOptions: {
        vertexai: true,
        project: source.VERTEX_PROJECT || account.project_id,
        location: source.VERTEX_LOCATION || 'global',
        googleAuthOptions: { credentials: { client_email: account.client_email, private_key: account.private_key }, scopes: ['https://www.googleapis.com/auth/cloud-platform'] },
      },
    };
  } else if (source.GEMINI_API_KEY) {
    setup = {
      provider: 'gemini',
      models: [source.GEMINI_MODEL || 'gemini-3.5-flash', ...list(source.GEMINI_FALLBACK_MODELS)],
      clientOptions: { apiKey: source.GEMINI_API_KEY },
    };
  }
  if (setup) setup.models = [...new Set(setup.models)];
  if (source === env) cached = setup;
  return setup;
};

module.exports = { aiSetup, parseServiceAccount };
