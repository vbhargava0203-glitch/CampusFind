import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import newman from 'newman';
import mongoose from 'mongoose';
import { MongoMemoryReplSet } from 'mongodb-memory-server';
import { connectDatabase } from '../src/models.js';
import { createApp } from '../src/app.js';
import { readConfig } from '../src/config.js';

// This command always provisions a unique local test database and never uses MONGODB_URI.
const dbPath = path.resolve('.data/postman-' + crypto.randomBytes(8).toString('hex'));
await fs.mkdir(dbPath, { recursive: true });
const repl = await MongoMemoryReplSet.create({ binary: { version: '7.0.24', downloadDir: path.resolve('.cache/mongodb') }, instanceOpts: [{ dbPath }], replSet: { count: 1, storageEngine: 'wiredTiger' } });
let server;
try {
  const config = readConfig({ production: false, mongoUri: repl.getUri('campusfind_postman_test'), secret: crypto.randomBytes(48).toString('hex'), authLimit: 1000 });
  await connectDatabase(config.mongoUri);
  const app = createApp(config);
  server = await new Promise(resolve => { const s = app.listen(0, '127.0.0.1', () => resolve(s)); });
  const baseUrl = `http://127.0.0.1:${server.address().port}`;
  const collection = JSON.parse(await fs.readFile('postman/CampusFind.postman_collection.json'));
  const summary = await new Promise((resolve, reject) => newman.run({ collection, envVar: [{ key: 'baseUrl', value: baseUrl }], reporters: ['cli'] }, (error, result) => error ? reject(error) : resolve(result)));
  // Save genuine results without session cookies, generated passwords, or private response bodies.
  const result = { executedAt: new Date().toISOString(), environment: 'Dedicated local MongoDB replica set and real Express HTTP server', runner: 'Newman', stats: summary.run.stats, failures: summary.run.failures.map(f => ({ name: f.source?.name, message: f.error?.message })), requests: summary.run.executions.map(e => ({ name: e.item.name, method: e.request.method, status: e.response?.code, responseTimeMs: e.response?.responseTime, assertions: e.assertions.map(a => ({ name: a.assertion, passed: !a.error })) })) };
  await fs.mkdir('evidence', { recursive: true });
  await fs.writeFile('evidence/postman-results.json', JSON.stringify(result, null, 2));
  const rows = result.requests.map((r, i) => `| ${r.name} | ${r.method} | ${r.assertions.find(a => a.name.startsWith('HTTP'))?.name || 'See assertions'} | ${r.status}; ${r.assertions.every(a => a.passed) ? 'PASS' : 'FAIL'} | postman-results.json request ${i + 1} |`);
  await fs.writeFile('evidence/POSTMAN_TEST_CASES.md', '# Postman test cases and actual results\n\nExecuted with Newman against a real local Express server and isolated MongoDB replica set. These are CLI results, not screenshots of the Postman desktop application.\n\n| Scenario | Method | Expected result | Actual result | Evidence reference |\n|---|---|---|---|---|\n' + rows.join('\n') + '\n');
  if (result.failures.length) process.exitCode = 1;
} finally { if (server) await new Promise(resolve => server.close(resolve)); await mongoose.disconnect(); await repl.stop(); }
