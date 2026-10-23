import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import { MongoMemoryReplSet } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import { readConfig } from '../src/config.js';
import { connectDatabase, AppSetting } from '../src/models.js';
import { createApp } from '../src/app.js';
import { seedDemo } from './seed.js';

if (process.env.NODE_ENV === 'production') throw new Error('This local demo launcher must not run in production.');
const root = path.resolve('.data');
await fs.mkdir(path.join(root, 'mongo'), { recursive: true });
let secret;
try { secret = await fs.readFile(path.join(root, 'session-secret'), 'utf8'); }
catch { secret = crypto.randomBytes(48).toString('hex'); await fs.writeFile(path.join(root, 'session-secret'), secret, { mode: 0o600 }); }
process.env.MONGOMS_DOWNLOAD_DIR ||= path.resolve('.cache/mongodb');
const repl = await MongoMemoryReplSet.create({ binary: { version: '7.0.24', downloadDir: process.env.MONGOMS_DOWNLOAD_DIR }, instanceOpts: [{ port: 27018, dbPath: path.join(root, 'mongo') }], replSet: { count: 1, name: 'campusfind-rs', storageEngine: 'wiredTiger' } });
const config = readConfig({ mongoUri: repl.getUri('campusfind_demo'), secret, origin: `http://localhost:${process.env.PORT || 3000}` });
await connectDatabase(config.mongoUri);
process.env.ALLOW_DEMO_SEED = 'true';
if (!(await AppSetting.findById('demo-seed'))?.disabled) await seedDemo(config.locations);
else console.log('Automatic sample seeding is disabled after an administrator reset.');
const app = createApp(config);
const server = app.listen(config.port, () => console.log(`CampusFind demo: http://localhost:${config.port}\nMongoDB replica set: port 27018, database campusfind_demo\nPersistent data: ${root}\nRegister your own account. No shared demo/admin password exists.`));
let stopping = false;
async function stop() {
  if (stopping) return; stopping = true;
  server.close(async () => { await mongoose.disconnect(); await repl.stop({ doCleanup: false, force: false }); process.exit(0); });
}
process.on('SIGINT', stop); process.on('SIGTERM', stop);
