const env = require('./env');

const config = {
  env: env.NODE_ENV,
  isProduction: env.NODE_ENV === 'production',
  isTest: env.NODE_ENV === 'test',
  port: env.PORT,
  mongo: { url: env.MONGODB_URL, minPoolSize: env.MONGODB_MIN_POOL, maxPoolSize: Math.max(env.MONGODB_MIN_POOL, env.MONGODB_MAX_POOL) },
  cors: {
    origins: env.CORS_ORIGIN.split(',').map((o) => o.trim().replace(/\/+$/, '')).filter(Boolean),
  },
  jwt: {
    issuer: 'codivia',
    accessSecret: env.JWT_ACCESS_SECRET,
    refreshSecret: env.JWT_REFRESH_SECRET,
    accessExpiresMinutes: env.JWT_ACCESS_EXPIRES_MINUTES,
    refreshExpiresDays: env.JWT_REFRESH_EXPIRES_DAYS,
  },
  bcrypt: { saltRounds: env.BCRYPT_SALT_ROUNDS },
  seedAdmin: { name: env.ADMIN_NAME, email: env.ADMIN_EMAIL, password: env.ADMIN_PASSWORD },
  s3: {
    region: env.AWS_REGION,
    bucket: env.AWS_S3_BUCKET,
    publicUrl: env.AWS_S3_PUBLIC_URL.replace(/\/+$/, ''),
    accessKeyId: env.AWS_ACCESS_KEY_ID || '',
    secretAccessKey: env.AWS_SECRET_ACCESS_KEY || '',
  },
  email: {
    region: env.AWS_SES_REGION,
    accessKeyId: env.SES_ACCESS_KEY_ID || env.AWS_ACCESS_KEY_ID || '',
    secretAccessKey: env.SES_SECRET_ACCESS_KEY || env.AWS_SECRET_ACCESS_KEY || '',
    from: env.SES_FROM_EMAIL || '',
    replyTo: env.SES_REPLY_TO || '',
    appUrl: (env.APP_URL || '').replace(/\/+$/, ''),
  },
  integration: { apiKey: env.INTEGRATION_API_KEY || '' },
  home: { apiUrl: (env.HOME_API_URL || '').replace(/\/+$/, ''), apiKey: env.HOME_API_KEY || '', timeoutMs: env.HOME_API_TIMEOUT_MS },
};

module.exports = Object.freeze(config);
