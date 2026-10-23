import 'dotenv/config';

export const categories = ['Electronics', 'Books & Stationery', 'Bags & Accessories', 'Clothing', 'Keys & Cards', 'Other'];
export function readConfig(overrides = {}) {
  const config = {
    production: process.env.NODE_ENV === 'production',
    mongoUri: process.env.MONGODB_URI,
    secret: process.env.SESSION_SECRET,
    origin: process.env.APP_ORIGIN || 'http://localhost:3000',
    port: Number(process.env.PORT || 3000),
    trustProxy: Number(process.env.TRUST_PROXY || 0),
    locations: (process.env.CAMPUS_LOCATIONS || 'Sample Library,Sample Cafeteria,Sample Study Hall,Sample Sports Area').split(',').map(x => x.trim()).filter(Boolean),
    ...overrides
  };
  if (!config.mongoUri) throw new Error('Set MONGODB_URI to a MongoDB replica set connection string.');
  if (!config.secret || config.secret.length < 32 || config.secret.startsWith('REPLACE_')) throw new Error('Set SESSION_SECRET to at least 32 random characters.');
  if (config.production && !config.origin.startsWith('https://')) throw new Error('APP_ORIGIN must use HTTPS in production.');
  return config;
}
