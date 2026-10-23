import express from 'express';
import session from 'express-session';
import MongoStore from 'connect-mongo';
import helmet from 'helmet';
import { rateLimit } from 'express-rate-limit';
import bcrypt from 'bcryptjs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import mongoose from 'mongoose';
import { categories } from './config.js';
import { User, Item, Claim, AppSetting } from './models.js';
import { HttpError, parse, registration, login, itemInput, claimInput, decisionInput, statusInput, queryInput, resetInput } from './validation.js';
import { newToken, loadUser, sessionUser, requireUser, requireAdmin, requireOwner, validId, csrf, establishSession, userView, owns } from './security.js';
import { runMutation, runReset } from './maintenance.js';
import { upload, imageFields } from './images.js';
import { submitClaim, reviewClaim, confirmRecovery, setItemStatus, lockedItem } from './claims.js';

const publicDir = fileURLToPath(new URL('../public/', import.meta.url));
const ok = (res, data, message = '', status = 200) => res.status(status).json({ ok: true, data, message });
const publicItemFields = 'title category description location type relevantDate creator status hasImage isSample createdAt updatedAt';
const escapeRegex = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const dummyHash = await bcrypt.hash('not-a-valid-login-password', 12);

export function createApp(config) {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', config.trustProxy);
  app.use(helmet({ contentSecurityPolicy: { directives: { 'upgrade-insecure-requests': config.production ? [] : null } }, strictTransportSecurity: config.production ? undefined : false }));
  app.get('/api/health', (req, res) => ok(res, { status: mongoose.connection.readyState === 1 ? 'ready' : 'unavailable' }, '', mongoose.connection.readyState === 1 ? 200 : 503));
  app.use(express.json({ limit: '32kb' }));
  app.use(express.urlencoded({ extended: false, limit: '32kb' }));
  const store = MongoStore.create({ client: mongoose.connection.getClient(), collectionName: 'sessions', ttl: 60 * 60 * 24 * 7 });
  app.locals.sessionStore = store;
  app.use(session({ name: 'campusfind.sid', secret: config.secret, resave: false, saveUninitialized: false, store,
    cookie: { httpOnly: true, sameSite: 'lax', secure: config.production, maxAge: 7 * 24 * 60 * 60 * 1000 } }));
  app.use(loadUser);
  app.use('/api', (req, res, next) => { res.set('Cache-Control', 'no-store'); next(); });
  app.use('/api', csrf(config.origin));
  app.use('/api', rateLimit({ windowMs: 15 * 60 * 1000, limit: config.apiLimit || 1000, standardHeaders: 'draft-7', legacyHeaders: false, handler: (req, res) => res.status(429).json({ ok: false, message: 'Too many requests. Please try again later.' }) }));
  const authLimit = rateLimit({ windowMs: 15 * 60 * 1000, limit: config.authLimit || 30, standardHeaders: 'draft-7', legacyHeaders: false, handler: (req, res) => res.status(429).json({ ok: false, message: 'Too many sign-in attempts. Please wait 15 minutes.' }) });
  function mutateRoute(method, route, ...handlers) {
    const handler = handlers.pop();
    app[method](route, ...handlers, (req, res) => runMutation(async () => {
      // A request queued behind a reset must not use a deleted account or old session.
      if (req.user) {
        req.user = await sessionUser(req);
        if (!req.user) throw new HttpError(401, 'Your session ended. Please sign in again.');
      }
      return handler(req, res);
    }));
  }

  app.get('/api/config', (req, res) => ok(res, { categories, locations: config.locations }));
  app.get('/api/auth/me', (req, res) => {
    req.session.csrf ||= newToken();
    ok(res, { user: userView(req.user), csrfToken: req.session.csrf });
  });
  mutateRoute('post', '/api/auth/register', authLimit, async (req, res) => {
    const input = parse(registration, req.body);
    const user = await User.create({ name: input.name, email: input.email, passwordHash: await bcrypt.hash(input.password, 12), role: 'user' });
    await establishSession(req, user);
    ok(res, { user: userView(user), csrfToken: req.session.csrf }, 'Account created. You are signed in.', 201);
  });
  mutateRoute('post', '/api/auth/login', authLimit, async (req, res) => {
    const input = parse(login, req.body);
    const user = await User.findOne({ email: input.email }).select('+passwordHash');
    const matches = await bcrypt.compare(input.password, user?.passwordHash || dummyHash);
    if (!user || !matches) throw new HttpError(401, 'Email or password is incorrect.');
    await establishSession(req, user);
    ok(res, { user: userView(user), csrfToken: req.session.csrf }, 'You are signed in.');
  });
  mutateRoute('post', '/api/auth/logout', requireUser, async (req, res) => {
    await new Promise((resolve, reject) => req.session.destroy(err => err ? reject(err) : resolve()));
    res.clearCookie('campusfind.sid', { httpOnly: true, sameSite: 'lax', secure: config.production });
    ok(res, null, 'You are signed out.');
  });

  async function listItems(req, res) {
    const input = parse(queryInput(config.locations), req.query);
    const filter = {};
    for (const key of ['category', 'location', 'type', 'status']) if (input[key]) filter[key] = input[key];
    if (input.q) { const expression = new RegExp(escapeRegex(input.q), 'i'); filter.$or = [{ title: expression }, { description: expression }]; }
    const sorts = { newest: { createdAt: -1, _id: -1 }, oldest: { createdAt: 1, _id: 1 }, 'recent-date': { relevantDate: -1, _id: -1 } };
    const [items, total] = await Promise.all([
      Item.find(filter).select(publicItemFields).sort(sorts[input.sort]).skip((input.page - 1) * input.limit).limit(input.limit).lean(),
      Item.countDocuments(filter)
    ]);
    ok(res, { items, total, page: input.page, pages: Math.ceil(total / input.limit) });
  }
  async function statistics() {
    const [counts, pendingClaims] = await Promise.all([
      Item.aggregate([{ $group: { _id: null, total: { $sum: 1 }, lost: { $sum: { $cond: [{ $eq: ['$type', 'lost'] }, 1, 0] } }, found: { $sum: { $cond: [{ $eq: ['$type', 'found'] }, 1, 0] } }, open: { $sum: { $cond: [{ $eq: ['$status', 'open'] }, 1, 0] } }, reserved: { $sum: { $cond: [{ $eq: ['$status', 'reserved'] }, 1, 0] } }, recovered: { $sum: { $cond: [{ $eq: ['$status', 'recovered'] }, 1, 0] } }, closed: { $sum: { $cond: [{ $eq: ['$status', 'closed'] }, 1, 0] } } } }]),
      Claim.countDocuments({ status: 'pending' })
    ]);
    const { _id, ...stats } = counts[0] || { total: 0, lost: 0, found: 0, open: 0, reserved: 0, recovered: 0, closed: 0 };
    return { ...stats, pendingClaims };
  }
  app.get('/api/stats', async (req, res) => { const stats = await statistics(); ok(res, { total: stats.total, open: stats.open, recovered: stats.recovered }); });
  app.get('/api/items', listItems);
  app.param('id', (req, res, next, id) => { validId(id); next(); });
  app.get('/api/items/:id/image', async (req, res) => {
    const item = await Item.findById(req.params.id).select('+image hasImage imageContentType');
    if (!item?.image) throw new HttpError(404, 'Image not found.');
    res.type('image/jpeg').send(item.image);
  });
  app.get('/api/items/:id', async (req, res) => {
    const item = await Item.findById(req.params.id).select(publicItemFields).lean();
    if (!item) throw new HttpError(404, 'Item not found.');
    ok(res, { item, canManage: !!owns(item, req.user) });
  });
  mutateRoute('post', '/api/items', requireUser, upload, async (req, res) => {
    const { removeImage, ...input } = parse(itemInput(config.locations), req.body);
    const image = await imageFields(req.file);
    const item = await Item.create({ ...input, ...image, creator: req.user._id });
    ok(res, { id: item._id }, 'Report published.', 201);
  });
  mutateRoute('patch', '/api/items/:id', requireUser, upload, async (req, res) => {
    const { removeImage, ...input } = parse(itemInput(config.locations, true), req.body);
    const image = await imageFields(req.file);
    if (!Object.keys(input).length && !req.file && removeImage !== 'true') throw new HttpError(400, 'Provide at least one change.');
    await mongoose.connection.transaction(async session => {
      const item = await lockedItem(req.params.id, session);
      requireOwner(item, req.user);
      if (item.status !== 'open') throw new HttpError(409, 'Only open listings can be edited.');
      if (await Claim.exists({ item: item._id }).session(session)) throw new HttpError(409, 'A listing with responses cannot be edited. Review or close it instead.');
      Object.assign(item, input, image);
      if (removeImage === 'true' && !req.file) { item.image = undefined; item.hasImage = false; item.imageBytes = undefined; item.imageContentType = undefined; }
      await item.save({ session });
    });
    ok(res, { id: req.params.id }, 'Report updated.');
  });
  mutateRoute('delete', '/api/items/:id', requireUser, async (req, res) => {
    await mongoose.connection.transaction(async session => {
      const item = await lockedItem(req.params.id, session);
      requireOwner(item, req.user);
      if (item.status === 'reserved' || item.status === 'recovered') throw new HttpError(409, 'Reserved and recovered listings are retained for the recovery record.');
      if (await Claim.exists({ item: item._id }).session(session)) throw new HttpError(409, 'Listings with responses are retained. Close the listing instead.');
      await Item.deleteOne({ _id: item._id }, { session });
    });
    ok(res, null, 'Report deleted.');
  });
  mutateRoute('post', '/api/items/:id/claims', requireUser, async (req, res) => {
    const input = parse(claimInput, req.body);
    const claim = await submitClaim(req.params.id, req.user, input.evidence);
    ok(res, { claim }, 'Your private response has been submitted.', 201);
  });
  app.get('/api/items/:id/claims', requireUser, async (req, res) => {
    const item = await Item.findById(req.params.id);
    if (!item) throw new HttpError(404, 'Item not found.');
    requireOwner(item, req.user);
    ok(res, { claims: await Claim.find({ item: item._id }).populate('claimant', 'name').sort({ createdAt: -1 }).lean() });
  });
  app.get('/api/claims/mine', requireUser, async (req, res) => ok(res, { claims: await Claim.find({ claimant: req.user._id }).populate('item', 'title type status').sort({ createdAt: -1 }).lean() }));
  mutateRoute('patch', '/api/claims/:id/status', requireUser, async (req, res) => {
    const claim = await reviewClaim(req.params.id, req.user, parse(decisionInput, req.body));
    ok(res, { claim }, claim.status === 'approved' ? 'Response approved. Confirm recovery after the handover.' : 'Response rejected.');
  });
  mutateRoute('post', '/api/items/:id/confirm-recovery', requireUser, async (req, res) => {
    await confirmRecovery(req.params.id, req.user);
    ok(res, null, 'Physical recovery confirmed. Other pending responses have been closed.');
  });
  mutateRoute('patch', '/api/items/:id/status', requireUser, async (req, res) => {
    const input = parse(statusInput, req.body);
    await setItemStatus(req.params.id, req.user, input.status);
    ok(res, null, `Listing ${input.status}.`);
  });
  app.get('/api/dashboard', requireUser, async (req, res) => {
    const items = await Item.find({ creator: req.user._id }).select(publicItemFields).sort({ createdAt: -1 }).lean();
    const [submitted, received] = await Promise.all([
      Claim.find({ claimant: req.user._id }).populate('item', 'title status type').sort({ createdAt: -1 }).lean(),
      Claim.find({ item: { $in: items.map(i => i._id) } }).populate('claimant', 'name').populate('item', 'title status type').sort({ createdAt: -1 }).lean()
    ]);
    ok(res, { items, submitted, received });
  });
  app.use('/api/admin', requireUser, requireAdmin);
  const resetLimit = rateLimit({ windowMs: 15 * 60 * 1000, limit: 5, standardHeaders: 'draft-7', legacyHeaders: false, handler: (req, res) => res.status(429).json({ ok: false, message: 'Too many reset attempts. Please wait 15 minutes.' }) });
  app.post('/api/admin/reset', resetLimit, async (req, res) => {
    const input = parse(resetInput, req.body);
    const result = await runReset(async () => {
      const administrator = await User.findById(req.user._id).select('+passwordHash');
      if (!administrator || administrator.role !== 'admin' || (administrator.sessionVersion || 0) !== (req.session.userVersion || 0)) throw new HttpError(401, 'Please sign in again.');
      if (!await bcrypt.compare(input.password, administrator.passwordHash)) throw new HttpError(401, 'Administrator password is incorrect. No data was removed.');
      const deleted = await mongoose.connection.transaction(async dbSession => {
        const claims = await Claim.deleteMany({}, { session: dbSession });
        const items = await Item.deleteMany({}, { session: dbSession });
        const users = await User.deleteMany({ _id: { $ne: administrator._id } }, { session: dbSession });
        await mongoose.connection.db.collection('sessions').deleteMany({}, { session: dbSession });
        await User.updateOne({ _id: administrator._id }, { $inc: { sessionVersion: 1 } }, { session: dbSession });
        await AppSetting.updateOne({ _id: 'demo-seed' }, { $set: { disabled: true } }, { upsert: true, session: dbSession });
        return { users: users.deletedCount, items: items.deletedCount, claims: claims.deletedCount };
      });
      const retainedAdmin = await User.findById(administrator._id);
      await establishSession(req, retainedAdmin);
      return { deleted, user: userView(retainedAdmin), csrfToken: req.session.csrf };
    });
    ok(res, result, 'All reports, images, claims and other accounts were deleted. Your administrator account is retained.');
  });
  app.get('/api/admin/stats', async (req, res) => ok(res, await statistics()));
  app.get('/api/admin/items', listItems);
  app.get('/api/admin/claims', async (req, res) => {
    const page = Number(req.query.page || 1);
    if (!Number.isInteger(page) || page < 1 || page > 10000) throw new HttpError(400, 'Page must be a positive integer.');
    const status = req.query.status;
    if (status && !['pending', 'approved', 'rejected'].includes(status)) throw new HttpError(400, 'Invalid response status.');
    const filter = status ? { status } : {};
    const [claims, total] = await Promise.all([Claim.find(filter).populate('item', 'title status type').populate('claimant', 'name').sort({ createdAt: -1 }).skip((page - 1) * 20).limit(20).lean(), Claim.countDocuments(filter)]);
    ok(res, { claims, total, page, pages: Math.ceil(total / 20) });
  });
  app.use('/api', (req, res) => { throw new HttpError(404, 'API route not found.'); });
  // Protected HTML entry points as well as protected API routes.
  app.use(['/dashboard', '/report', '/edit', '/admin'], (req, res, next) => {
    res.set('Cache-Control', 'no-store');
    if (!req.user) return res.redirect('/login?next=' + encodeURIComponent(req.originalUrl));
    if (req.originalUrl.split('?')[0] === '/admin' && req.user.role !== 'admin') return res.status(403).type('text').send('Administrator access required.');
    next();
  });
  app.use(express.static(publicDir, { index: false }));
  app.get(['/', '/browse', '/item', '/login', '/register', '/dashboard', '/report', '/edit', '/admin'], (req, res) => res.sendFile(path.join(publicDir, 'index.html')));
  app.use((req, res) => res.status(404).type('text').send('Page not found. Return to / to browse CampusFind.'));
  app.use((err, req, res, next) => {
    if (res.headersSent) return next(err);
    let status = err.status || 500, message = err.message;
    if (err.code === 11000) { status = 409; message = 'An account or active response already exists, or another response was just approved.'; }
    if (err.name === 'MulterError') { status = 400; message = 'Use one JPEG, PNG, or WebP image up to 2 MB.'; }
    if (err.name === 'ValidationError' || err.name === 'CastError') { status = 400; message = 'Invalid field value.'; }
    if (status >= 500) { console.error('Request failed:', err.name, err.code || ''); message = 'Something went wrong. Please try again.'; }
    res.status(status).json({ ok: false, message, details: err.details || [] });
  });
  return app;
}
