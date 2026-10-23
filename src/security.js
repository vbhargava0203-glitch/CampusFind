import crypto from 'node:crypto';
import mongoose from 'mongoose';
import { User } from './models.js';
import { HttpError } from './validation.js';

export const newToken = () => crypto.randomBytes(32).toString('hex');
export async function loadUser(req, res, next) {
  req.user = await sessionUser(req);
  next();
}
export async function sessionUser(req) {
  const user = req.session.userId ? await User.findById(req.session.userId).select('name email role sessionVersion') : null;
  return user && (user.sessionVersion || 0) === (req.session.userVersion || 0) ? user : null;
}
export function requireUser(req, res, next) {
  if (!req.user) throw new HttpError(401, 'Please sign in to continue.');
  next();
}
export function requireAdmin(req, res, next) {
  if (req.user?.role !== 'admin') throw new HttpError(403, 'Administrator access required.');
  next();
}
export function owns(item, user) { return user && (user.role === 'admin' || String(item.creator) === String(user._id)); }
export function requireOwner(item, user) { if (!owns(item, user)) throw new HttpError(403, 'Only the reporter or an administrator can do this.'); }
export function validId(id) {
  if (!mongoose.isObjectIdOrHexString(id)) throw new HttpError(400, 'Invalid resource ID.');
}
export function csrf(origin) {
  return (req, res, next) => {
    if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return next();
    if (req.get('origin') && req.get('origin') !== origin) throw new HttpError(403, 'This request came from a different site.');
    const token = req.get('x-csrf-token');
    const saved = req.session.csrf;
    if (!token || !saved || Buffer.byteLength(token) !== Buffer.byteLength(saved) || !crypto.timingSafeEqual(Buffer.from(token), Buffer.from(saved))) throw new HttpError(403, 'Security token expired. Refresh the page and try again.');
    next();
  };
}
export async function establishSession(req, user) {
  await new Promise((resolve, reject) => req.session.regenerate(err => err ? reject(err) : resolve()));
  req.session.userId = String(user._id);
  req.session.userVersion = user.sessionVersion || 0;
  req.session.csrf = newToken();
  await new Promise((resolve, reject) => req.session.save(err => err ? reject(err) : resolve()));
}
export const userView = user => user ? { id: String(user._id), name: user.name, email: user.email, role: user.role } : null;
