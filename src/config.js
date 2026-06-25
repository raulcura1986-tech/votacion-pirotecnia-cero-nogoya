const path = require('node:path');
const dotenv = require('dotenv');

dotenv.config({ path: path.join(process.cwd(), '.env') });

function requiredEnv(name) {
  const value = process.env[name];
  if (!value || !String(value).trim()) {
    throw new Error(`Falta configurar ${name} en el archivo .env`);
  }
  return String(value);
}

function parseBoolean(value) {
  return String(value || '').toLowerCase() === 'true';
}

function resolveProjectPath(value, fallback) {
  const selected = value && String(value).trim() ? value : fallback;
  return path.isAbsolute(selected) ? selected : path.join(process.cwd(), selected);
}

const port = Number.parseInt(process.env.PORT || '3000', 10);
const nodeEnv = process.env.NODE_ENV || 'development';
const isProduction = nodeEnv === 'production';
const baseUrl = (
  process.env.BASE_URL ||
  process.env.RENDER_EXTERNAL_URL ||
  `http://localhost:${port}`
).replace(/\/+$/, '');

module.exports = {
  port,
  nodeEnv,
  isProduction,
  baseUrl,
  adminUser: requiredEnv('ADMIN_USER'),
  adminPassword: requiredEnv('ADMIN_PASSWORD'),
  sessionSecret: requiredEnv('SESSION_SECRET'),
  voteHashSalt: process.env.VOTE_HASH_SALT || requiredEnv('SESSION_SECRET'),
  trustProxy: parseBoolean(process.env.TRUST_PROXY),
  secureCookies: isProduction,
  adminSessionMaxAgeMs: 1000 * 60 * 60 * 8,
  dbPath: resolveProjectPath(process.env.DB_PATH, './data/votacion.sqlite')
};
