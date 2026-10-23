import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import path from 'node:path';
import fs from 'node:fs/promises';
import { fork } from 'node:child_process';
import { once } from 'node:events';
import { setTimeout as delay } from 'node:timers/promises';
import request from 'supertest';
import sharp from 'sharp';
import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import { MongoMemoryReplSet } from 'mongodb-memory-server';
import { connectDatabase, Item, Claim, User, AppSetting } from '../src/models.js';
import { runMutation, runReset } from '../src/maintenance.js';
import { createApp } from '../src/app.js';
import { readConfig } from '../src/config.js';
import { seedDemo } from '../scripts/seed.js';

let repl, app, config, owner, second, third, admin, itemId, claimId, thirdClaim, userId;
const password = 'Integration-only-' + crypto.randomBytes(8).toString('hex');
const itemData = { title: 'Integration blue notebook', category: 'Books & Stationery', description: 'A blue notebook with plain pages for the integration journey.', location: 'Sample Library', type: 'found', relevantDate: '2026-01-01' };
async function client() { const agent = request.agent(app); const me = await agent.get('/api/auth/me').expect(200); return { agent, csrf: me.body.data.csrfToken }; }
async function register(c, name) {
  const response = await c.agent.post('/api/auth/register').set('X-CSRF-Token', c.csrf).send({ name, email: name.replaceAll(' ', '').toLowerCase() + '@example.invalid', password, passwordConfirm: password }).expect(201);
  c.csrf = response.body.data.csrfToken; c.cookie = response.headers['set-cookie'][0].split(';')[0]; c.id = response.body.data.user.id;
  return response;
}
const mutate = (c, method, url, body) => c.agent[method](url).set('X-CSRF-Token', c.csrf).send(body || {});
before(async () => {
  const dbPath = path.resolve('.data/test-' + crypto.randomBytes(8).toString('hex'));
  await fs.mkdir(dbPath, { recursive: true });
  repl = await MongoMemoryReplSet.create({ binary: { version: '7.0.24', downloadDir: path.resolve('.cache/mongodb') }, instanceOpts: [{ dbPath }], replSet: { count: 1, storageEngine: 'wiredTiger' } });
  config = readConfig({ mongoUri: repl.getUri('campusfind_test_' + crypto.randomBytes(5).toString('hex')), secret: crypto.randomBytes(48).toString('hex'), authLimit: 1000, apiLimit: 10000 });
  await connectDatabase(config.mongoUri); app = createApp(config);
  owner = await client(); second = await client(); third = await client(); admin = await client();
}, { timeout: 300000 });
after(async () => { await mongoose.disconnect(); if (repl) await repl.stop(); });

test('01 invalid registration returns field details and never accepts an injected role', async () => {
  const r = await mutate(owner, 'post', '/api/auth/register', { name: 'X', email: 'bad', password: 'weak', passwordConfirm: 'x', role: 'admin' }).expect(400);
  assert.ok(r.body.details.length); assert.equal(await User.countDocuments(), 0);
});
test('02 registration hashes passwords, regenerates session, returns no hash, and sets HttpOnly SameSite cookie', async () => {
  const previous = owner.csrf, response = await register(owner, 'Test Owner'); userId = owner.id;
  assert.notEqual(owner.csrf, previous); assert.equal(response.body.data.user.role, 'user');
  assert.match(response.headers['set-cookie'][0], /HttpOnly/); assert.match(response.headers['set-cookie'][0], /SameSite=Lax/);
  assert.equal(response.body.data.user.passwordHash, undefined);
  const user = await User.findById(userId).select('+passwordHash'); assert.notEqual(user.passwordHash, password); assert.ok(await bcrypt.compare(password, user.passwordHash));
  await register(second, 'Test Second'); await register(third, 'Test Third'); await register(admin, 'Test Admin'); await User.updateOne({ _id: admin.id }, { $set: { role: 'admin' } });
});
test('03 duplicate email rejected; malformed IDs and missing resources handled', async () => {
  await mutate(owner, 'post', '/api/auth/register', { name: 'Duplicate Owner', email: 'TESTOWNER@example.invalid', password, passwordConfirm: password }).expect(409);
  await owner.agent.get('/api/items/nope').expect(400); await owner.agent.get('/api/items/000000000000000000000001').expect(404);
});
test('04 logout destroys access; incorrect login denied; correct login regenerates token', async () => {
  await mutate(owner, 'post', '/api/auth/logout').expect(200); await owner.agent.get('/api/dashboard').expect(401);
  owner.csrf = (await owner.agent.get('/api/auth/me')).body.data.csrfToken;
  await mutate(owner, 'post', '/api/auth/login', { email: 'testowner@example.invalid', password: 'Wrong password' }).expect(401);
  const old = owner.csrf;
  const r = await mutate(owner, 'post', '/api/auth/login', { email: 'testowner@example.invalid', password }).expect(200); owner.csrf = r.body.data.csrfToken; owner.cookie = r.headers['set-cookie'][0].split(';')[0]; assert.notEqual(old, owner.csrf);
});
test('05 CSRF and cross-origin protection reject missing, invalid and Unicode tokens', async () => {
  await owner.agent.post('/api/items').send(itemData).expect(403);
  await owner.agent.post('/api/items').set('X-CSRF-Token', 'é'.repeat(64)).send(itemData).expect(403);
  await owner.agent.post('/api/items').set('X-CSRF-Token', owner.csrf).set('Origin', 'https://other.invalid').send(itemData).expect(403);
});
test('06 anonymous writes require authentication; protected HTML redirects; normal users cannot access admin page or API', async () => {
  const anon = await client(); await mutate(anon, 'post', '/api/items', itemData).expect(401);
  await anon.agent.get('/dashboard').expect(302); await owner.agent.get('/admin').expect(403); await owner.agent.get('/api/admin/stats').expect(403); await owner.agent.get('/api/admin/claims').expect(403);
});
test('07 create a report; reject invalid dates, categories, locations and mass assignment', async () => {
  for (const invalid of [{ relevantDate: '2026-02-30' }, { relevantDate: '2999-01-01' }, { category: 'Unknown' }, { location: 'Invented location' }, { creator: second.id }, { status: 'recovered' }]) await mutate(owner, 'post', '/api/items', { ...itemData, ...invalid }).expect(400);
  const r = await mutate(owner, 'post', '/api/items', itemData).expect(201); itemId = r.body.data.id;
  const detail = await owner.agent.get('/api/items/' + itemId).expect(200); assert.equal(detail.body.data.item.status, 'open'); assert.equal(detail.body.data.item.creator, owner.id); assert.equal(detail.body.data.canManage, true);
});
test('08 combined keyword/category/location/type/date sort and pagination return matching database records', async () => {
  await mutate(owner, 'post', '/api/items', { ...itemData, title: 'Integration blue notebook older', relevantDate: '2025-12-01' }).expect(201);
  const query = new URLSearchParams({ q: 'Integration blue', type: 'found', category: itemData.category, location: itemData.location, sort: 'recent-date', limit: '1' });
  const r = await owner.agent.get('/api/items?' + query).expect(200); assert.equal(r.body.data.total, 2); assert.equal(r.body.data.items[0]._id, itemId); assert.equal(r.body.data.pages, 2);
  const next = await owner.agent.get('/api/items?' + query + '&page=2').expect(200); assert.equal(next.body.data.items[0].relevantDate, '2025-12-01');
  const literal = await owner.agent.get('/api/items?q=%5B.*').expect(200); assert.equal(literal.body.data.total, 0);
  await owner.agent.get('/api/items?q%5B%24ne%5D=x').expect(400); await owner.agent.get('/api/items?page=-1').expect(400);
});
test('09 ownership is enforced for update/delete, safe update works and fields are allowlisted', async () => {
  await mutate(second, 'patch', '/api/items/' + itemId, { title: 'Stolen edit' }).expect(403);
  await mutate(second, 'delete', '/api/items/' + itemId).expect(403);
  await mutate(owner, 'patch', '/api/items/' + itemId, { title: 'Integration blue notebook updated' }).expect(200);
  await mutate(owner, 'patch', '/api/items/' + itemId, { status: 'recovered' }).expect(400);
});
test('10 images are decoded, re-encoded and persisted; SVG, spoofed and oversized files rejected', async () => {
  const file = await sharp({ create: { width: 16, height: 16, channels: 3, background: '#176b66' } }).png().toBuffer();
  let req = owner.agent.post('/api/items').set('X-CSRF-Token', owner.csrf); for (const [key, value] of Object.entries(itemData)) req = req.field(key, value);
  const r = await req.attach('image', file, { filename: 'photo.png', contentType: 'image/png' }).expect(201);
  const img = await owner.agent.get('/api/items/' + r.body.data.id + '/image').expect(200); assert.match(img.headers['content-type'], /image\/jpeg/); assert.equal(img.body[0], 255);
  const listing = await owner.agent.get('/api/items/' + r.body.data.id); assert.equal(listing.body.data.item.image, undefined);
  for (const fileData of [Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"></svg>'), Buffer.from('not an image'), Buffer.alloc(2 * 1024 * 1024 + 1)]) {
    let bad = owner.agent.post('/api/items').set('X-CSRF-Token', owner.csrf); for (const [key, value] of Object.entries(itemData)) bad = bad.field(key, value);
    await bad.attach('image', fileData, { filename: 'fake.png', contentType: 'image/png' }).expect(400);
  }
});
test('11 self-claims and duplicate active claims rejected; another user can submit private evidence', async () => {
  await mutate(owner, 'post', `/api/items/${itemId}/claims`, { evidence: 'My own private evidence.' }).expect(409);
  const r = await mutate(second, 'post', `/api/items/${itemId}/claims`, { evidence: 'Private identifying note: the inside cover has a violet triangle.' }).expect(201); claimId = r.body.data.claim._id;
  await mutate(second, 'post', `/api/items/${itemId}/claims`, { evidence: 'Second active response attempt.' }).expect(409);
  const another = await mutate(third, 'post', `/api/items/${itemId}/claims`, { evidence: 'A competing private response from the third user.' }).expect(201); thirdClaim = another.body.data.claim._id;
});
test('12 evidence limited to claimant, owner and admin; listing edits with claim history prevented', async () => {
  await second.agent.get(`/api/items/${itemId}/claims`).expect(403);
  const received = await owner.agent.get(`/api/items/${itemId}/claims`).expect(200); assert.equal(received.body.data.claims.length, 2); assert.equal(received.body.data.claims[0].claimant.email, undefined);
  const mine = await second.agent.get('/api/claims/mine').expect(200); assert.equal(mine.body.data.claims.length, 1); assert.equal(mine.body.data.claims[0]._id, claimId);
  const detail = await request(app).get('/api/items/' + itemId).expect(200); assert.ok(!JSON.stringify(detail.body).includes('violet triangle'));
  await mutate(owner, 'patch', '/api/items/' + itemId, { description: 'Changed after evidence submitted' }).expect(409);
  await mutate(owner, 'delete', '/api/items/' + itemId).expect(409);
});
test('13 claimant cannot decide response; recovery cannot occur before approval', async () => {
  await mutate(second, 'patch', `/api/claims/${claimId}/status`, { status: 'approved' }).expect(403);
  await mutate(owner, 'post', `/api/items/${itemId}/confirm-recovery`).expect(409);
});
test('14 simultaneous approvals yield exactly one approval and one conflict', async () => {
  const results = await Promise.all([mutate(owner, 'patch', `/api/claims/${claimId}/status`, { status: 'approved', reviewNote: 'Bring the identifying detail to handover.' }), mutate(admin, 'patch', `/api/claims/${thirdClaim}/status`, { status: 'approved' })]);
  assert.deepEqual(results.map(r => r.status).sort(), [200, 409]);
  assert.equal(await Claim.countDocuments({ item: itemId, status: 'approved' }), 1);
  const item = await Item.findById(itemId); assert.equal(item.status, 'reserved'); assert.ok(item.approvedClaim);
});
test('15 reservation blocks new claims and arbitrary reopen; recovery closes competing responses atomically', async () => {
  await mutate(admin, 'post', `/api/items/${itemId}/claims`, { evidence: 'Should not enter a reserved listing.' }).expect(409);
  await mutate(owner, 'patch', `/api/items/${itemId}/status`, { status: 'open' }).expect(409);
  await mutate(second, 'post', `/api/items/${itemId}/confirm-recovery`).expect(403);
  await mutate(owner, 'post', `/api/items/${itemId}/confirm-recovery`).expect(200);
  assert.equal((await Item.findById(itemId)).status, 'recovered'); assert.equal(await Claim.countDocuments({ item: itemId, status: 'pending' }), 0);
  const rejected = await Claim.findOne({ item: itemId, status: 'rejected' }); assert.match(rejected.reviewNote, /physically recovered/);
  await mutate(third, 'post', `/api/items/${itemId}/claims`, { evidence: 'Cannot claim recovered item again.' }).expect(409);
  await mutate(owner, 'post', `/api/items/${itemId}/confirm-recovery`).expect(409);
});
test('16 lost listing receives recovery response; reject frees unique active constraint; close rejects pending and reopen works', async () => {
  const r = await mutate(owner, 'post', '/api/items', { ...itemData, type: 'lost' }).expect(201); const id = r.body.data.id;
  const c = await mutate(second, 'post', `/api/items/${id}/claims`, { evidence: 'I found the described notebook yesterday.' }).expect(201); assert.equal(c.body.data.claim.responseType, 'recovery');
  await mutate(owner, 'patch', `/api/claims/${c.body.data.claim._id}/status`, { status: 'rejected', reviewNote: 'This is a different notebook.' }).expect(200);
  await mutate(second, 'post', `/api/items/${id}/claims`, { evidence: 'I have new identifying information for review.' }).expect(201);
  await mutate(admin, 'patch', `/api/items/${id}/status`, { status: 'closed' }).expect(200); assert.equal(await Claim.countDocuments({ item: id, status: 'pending' }), 0);
  await mutate(owner, 'patch', `/api/items/${id}/status`, { status: 'open' }).expect(200);
});
test('17 deletion removes an unclaimed item; admin statistics match MongoDB', async () => {
  const r = await mutate(owner, 'post', '/api/items', itemData).expect(201); await mutate(owner, 'delete', '/api/items/' + r.body.data.id).expect(200); await owner.agent.get('/api/items/' + r.body.data.id).expect(404);
  const stats = await admin.agent.get('/api/admin/stats').expect(200); assert.equal(stats.body.data.total, await Item.countDocuments()); assert.equal(stats.body.data.recovered, await Item.countDocuments({ status: 'recovered' }));
  await admin.agent.get('/api/admin/items').expect(200); await admin.agent.get('/api/admin/claims').expect(200);
});
test('18 real server process restart retains MongoDB records and authenticated sessions', async () => {
  const port = 3078;
  const env = { ...process.env, NODE_ENV: 'test', MONGODB_URI: config.mongoUri, SESSION_SECRET: config.secret, APP_ORIGIN: `http://localhost:${port}`, PORT: String(port) };
  async function start() {
    const child = fork('src/server.js', [], { env, stdio: ['ignore', 'pipe', 'pipe', 'ipc'], windowsHide: true });
    let output = ''; child.stdout.on('data', b => { output += b.toString(); }); child.stderr.on('data', b => { output += b.toString(); });
    for (let i = 0; i < 100; i++) { if (child.exitCode !== null) throw new Error('Server exited: ' + output); try { if ((await fetch(`http://localhost:${port}/api/health`)).ok) return child; } catch {} await delay(100); }
    child.kill(); throw new Error('Server did not start: ' + output);
  }
  const count = await Item.countDocuments();
  let child = await start();
  try { const r = await fetch(`http://localhost:${port}/api/auth/me`, { headers: { Cookie: owner.cookie } }); assert.equal((await r.json()).data.user.id, userId); }
  finally { child.kill(); await once(child, 'exit'); }
  child = await start();
  try {
    const r = await fetch(`http://localhost:${port}/api/items?limit=1`); assert.equal((await r.json()).data.total, count);
    const me = await fetch(`http://localhost:${port}/api/auth/me`, { headers: { Cookie: owner.cookie } }); assert.equal((await me.json()).data.user.id, userId);
  } finally { child.kill(); await once(child, 'exit'); }
});
test('19 seed is opt-in, idempotent, non-destructive, and forbidden in production', async () => {
  delete process.env.ALLOW_DEMO_SEED; await assert.rejects(seedDemo(config.locations));
  const count = await Item.countDocuments(); process.env.ALLOW_DEMO_SEED = 'true'; await seedDemo(config.locations); await seedDemo(config.locations);
  assert.equal(await Item.countDocuments(), count + 12); assert.equal(await Item.countDocuments({ isSample: true }), 12);
  const original = process.env.NODE_ENV; process.env.NODE_ENV = 'production'; await assert.rejects(seedDemo(config.locations)); process.env.NODE_ENV = original || 'test';
});
test('20 authentication rate limiting and security headers are active', async () => {
  const limited = createApp({ ...config, authLimit: 1 }); const agent = request.agent(limited); const me = await agent.get('/api/auth/me');
  await agent.post('/api/auth/login').set('X-CSRF-Token', me.body.data.csrfToken).send({ email: 'nobody@example.invalid', password: 'bad' }).expect(401);
  await agent.post('/api/auth/login').set('X-CSRF-Token', me.body.data.csrfToken).send({ email: 'nobody@example.invalid', password: 'bad' }).expect(429);
  assert.match(me.headers['content-security-policy'], /script-src 'self'/); assert.equal(me.headers['x-content-type-options'], 'nosniff'); assert.equal(me.headers['cache-control'], 'no-store');
});

test('21 reset requires admin access, CSRF, exact confirmation and the current password; denials preserve data', async () => {
  const body = { password, confirmation: 'RESET ALL DATA' }, count = await Item.countDocuments();
  const anon = await client();
  await mutate(anon, 'post', '/api/admin/reset', body).expect(401);
  await mutate(owner, 'post', '/api/admin/reset', body).expect(403);
  await admin.agent.post('/api/admin/reset').send(body).expect(403);
  await mutate(admin, 'post', '/api/admin/reset', { ...body, confirmation: 'reset' }).expect(400);
  await mutate(admin, 'post', '/api/admin/reset', { ...body, password: 'Wrong password' }).expect(401);
  assert.equal(await Item.countDocuments(), count);
  assert.equal(await AppSetting.findById('demo-seed'), null);
});

test('22 failed reset transaction rolls back all deletions and keeps sessions usable', async () => {
  const counts = [await Item.countDocuments(), await Claim.countDocuments(), await User.countDocuments()];
  const original = User.deleteMany;
  User.deleteMany = () => { throw new Error('Test-only injected failure after item and claim deletions'); };
  try { await mutate(admin, 'post', '/api/admin/reset', { password, confirmation: 'RESET ALL DATA' }).expect(500); }
  finally { User.deleteMany = original; }
  assert.deepEqual([await Item.countDocuments(), await Claim.countDocuments(), await User.countDocuments()], counts);
  assert.equal(await AppSetting.findById('demo-seed'), null);
  await owner.agent.get('/api/dashboard').expect(200);
});

test('23 reset drains active mutations and prevents queued mutations from overtaking it', async () => {
  const order = []; let finishWrite, finishReset;
  const first = runMutation(async () => { order.push('write-start'); await new Promise(resolve => { finishWrite = resolve; }); order.push('write-end'); });
  const reset = runReset(async () => { order.push('reset-start'); await new Promise(resolve => { finishReset = resolve; }); order.push('reset-end'); });
  const later = runMutation(async () => { order.push('later-write'); });
  await assert.rejects(runReset(async () => {}), error => error.status === 409);
  assert.deepEqual(order, ['write-start']); finishWrite(); await first;
  assert.deepEqual(order, ['write-start', 'write-end', 'reset-start']);
  finishReset(); await Promise.all([reset, later]);
  assert.deepEqual(order, ['write-start', 'write-end', 'reset-start', 'reset-end', 'later-write']);
});

test('24 reset atomically deletes reports, images, claims and other accounts, revokes old sessions and retains only the acting admin', async () => {
  const otherAdmin = await client(); await register(otherAdmin, 'Other Admin'); await User.updateOne({ _id: otherAdmin.id }, { $set: { role: 'admin' } });
  const oldAdminSession = await client();
  const login = await mutate(oldAdminSession, 'post', '/api/auth/login', { email: 'testadmin@example.invalid', password }).expect(200);
  oldAdminSession.csrf = login.body.data.csrfToken;
  const imageItem = await Item.findOne({ hasImage: true }); assert.ok(imageItem);
  const counts = { users: await User.countDocuments() - 1, items: await Item.countDocuments(), claims: await Claim.countDocuments() };
  const oldToken = admin.csrf;
  const response = await mutate(admin, 'post', '/api/admin/reset', { password, confirmation: 'RESET ALL DATA' }).expect(200);
  admin.csrf = response.body.data.csrfToken; admin.cookie = response.headers['set-cookie'][0].split(';')[0];
  assert.notEqual(admin.csrf, oldToken); assert.deepEqual(response.body.data.deleted, counts);
  assert.equal(await Item.countDocuments(), 0); assert.equal(await Claim.countDocuments(), 0);
  const users = await User.find().select('+passwordHash'); assert.equal(users.length, 1); assert.equal(String(users[0]._id), admin.id); assert.equal(users[0].role, 'admin'); assert.ok(await bcrypt.compare(password, users[0].passwordHash));
  assert.equal((await AppSetting.findById('demo-seed')).disabled, true);
  await request(app).get(`/api/items/${imageItem._id}/image`).expect(404);
  await owner.agent.get('/api/dashboard').expect(401);
  await otherAdmin.agent.get('/api/admin/stats').expect(401);
  await oldAdminSession.agent.get('/api/admin/stats').expect(401);
  const stats = await admin.agent.get('/api/admin/stats').expect(200); assert.equal(stats.body.data.total, 0); assert.equal(stats.body.data.pendingClaims, 0);
});

test('25 reconnect and sample seeding preserve the empty reset database; the retained admin can create new reports', async () => {
  await mongoose.disconnect(); await connectDatabase(config.mongoUri); app = createApp(config);
  process.env.ALLOW_DEMO_SEED = 'true'; await seedDemo(config.locations);
  assert.equal(await Item.countDocuments(), 0); assert.equal(await User.countDocuments(), 1);
  const me = await request(app).get('/api/auth/me').set('Cookie', admin.cookie).expect(200); assert.equal(me.body.data.user.id, admin.id);
  await request(app).post('/api/items').set('Cookie', admin.cookie).set('X-CSRF-Token', admin.csrf).send(itemData).expect(201);
  assert.equal(await Item.countDocuments(), 1);
});
