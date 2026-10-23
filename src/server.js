import mongoose from 'mongoose';
import { readConfig } from './config.js';
import { connectDatabase } from './models.js';
import { createApp } from './app.js';

const config = readConfig();
await connectDatabase(config.mongoUri);
const app = createApp(config);
const server = app.listen(config.port, () => console.log(`CampusFind listening on port ${config.port}`));
async function stop() { server.close(async () => { await mongoose.disconnect(); process.exit(0); }); }
process.on('SIGINT', stop); process.on('SIGTERM', stop);
