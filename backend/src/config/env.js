const path = require('path');
const dotenv = require('dotenv');
const Joi = require('joi');

dotenv.config({ path: path.join(__dirname, '../../.env'), quiet: true });

const envSchema = Joi.object({
  NODE_ENV: Joi.string().valid('development', 'production', 'test').default('development'),
  PORT: Joi.number().port().default(3000),

  MONGODB_URL: Joi.string().uri({ scheme: ['mongodb', 'mongodb+srv'] }).required(),
  // Connections kept open to the database (a remote one costs ~0.5 s per new connection).
  MONGODB_MIN_POOL: Joi.number().integer().min(0).max(50).default(8),
  MONGODB_MAX_POOL: Joi.number().integer().min(1).max(200).default(30),
  CORS_ORIGIN: Joi.string().default('http://localhost:8080').description('Comma separated list of allowed origins'),

  JWT_ACCESS_SECRET: Joi.string().min(32).required(),
  JWT_REFRESH_SECRET: Joi.string()
    .min(32)
    .invalid(Joi.ref('JWT_ACCESS_SECRET'))
    .required()
    .messages({ 'any.invalid': '"JWT_REFRESH_SECRET" must be different from "JWT_ACCESS_SECRET"' }),
  JWT_ACCESS_EXPIRES_MINUTES: Joi.number().integer().min(1).max(60).default(15),
  JWT_REFRESH_EXPIRES_DAYS: Joi.number().integer().min(1).max(90).default(7),

  BCRYPT_SALT_ROUNDS: Joi.number().integer().min(10).max(15).default(12),

  ADMIN_NAME: Joi.string().trim().max(100).default('Admin User'),
  ADMIN_EMAIL: Joi.string().trim().lowercase().email(),
  ADMIN_PASSWORD: Joi.string(),

  // S3 media storage (POST /media-upload). Credentials are optional here so the API still boots
  // without them; uploads then fail with a clear 503.
  AWS_REGION: Joi.string().trim().default('ap-south-1'),
  AWS_S3_BUCKET: Joi.string().trim().default('codivia'),
  AWS_S3_PUBLIC_URL: Joi.string().trim().uri({ scheme: ['https', 'http'] }).default('https://codivia.s3.ap-south-1.amazonaws.com'),
  AWS_ACCESS_KEY_ID: Joi.string().trim().allow(''),
  AWS_SECRET_ACCESS_KEY: Joi.string().trim().allow(''),

  // Student emails (Amazon SES). Empty SES_FROM_EMAIL = emails off. SES keys fall back to the AWS_* ones.
  AWS_SES_REGION: Joi.string().trim().default('ap-south-1'),
  SES_ACCESS_KEY_ID: Joi.string().trim().allow(''),
  SES_SECRET_ACCESS_KEY: Joi.string().trim().allow(''),
  SES_FROM_EMAIL: Joi.string().trim().allow(''),
  SES_REPLY_TO: Joi.string().trim().email().allow(''),
  APP_URL: Joi.string().trim().uri({ scheme: ['https', 'http'] }).allow(''),

  // AI analysis (src/ai/, Google Gemini). Optional: without keys the "Validate using AI" button is off.
  // GOOGLE_SERVICE_ACCOUNT_JSON set → Vertex AI (VERTEX_*); else GEMINI_API_KEY → Gemini API (GEMINI_*).
  GOOGLE_SERVICE_ACCOUNT_JSON: Joi.string().trim().allow(''), // the key file's JSON (one line), or base64 of it
  VERTEX_PROJECT: Joi.string().trim().allow(''), // default: project_id from the key
  VERTEX_LOCATION: Joi.string().trim().default('global'),
  VERTEX_MODEL: Joi.string().trim().default('gemini-3.5-flash'),
  VERTEX_FALLBACK_MODELS: Joi.string().trim().allow('').default(''), // comma separated
  GEMINI_API_KEY: Joi.string().trim().allow(''),
  GEMINI_MODEL: Joi.string().trim().default('gemini-3.5-flash'),
  GEMINI_FALLBACK_MODELS: Joi.string().trim().allow('').default(''),
  // Partner portal (ThoughtFlows) server-to-server key. Empty = /integration routes off.
  INTEGRATION_API_KEY: Joi.string().trim().min(32).allow(''),
  // The Codivia website's API: takes the payments of Buy Charts, and calls us for emails. Empty = Buy Charts off.
  // HOME_API_KEY is shared by the two servers only; never the partner's key (it lets a server buy on behalf of any student).
  HOME_API_URL: Joi.string().trim().uri({ scheme: ['https', 'http'] }).allow(''),
  HOME_API_KEY: Joi.string().trim().min(32).invalid(Joi.ref('INTEGRATION_API_KEY')).allow('').messages({ 'any.invalid': '"HOME_API_KEY" must be different from "INTEGRATION_API_KEY"' }),
  HOME_API_TIMEOUT_MS: Joi.number().integer().min(1000).max(60000).default(20000),
}).unknown();

const { value: env, error } = envSchema
  .prefs({ errors: { label: 'key', wrap: { label: '"' } } })
  .validate(process.env, { abortEarly: false });

if (error) {
  const problems = error.details.map((detail) => `  - ${detail.message}`).join('\n');
  throw new Error(`Invalid environment configuration:\n${problems}`);
}

module.exports = env;
