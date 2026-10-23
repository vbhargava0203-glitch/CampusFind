import { z } from 'zod';
import { categories } from './config.js';
export class HttpError extends Error {
  constructor(status, message, details) { super(message); this.status = status; this.details = details; }
}
const text = (min, max) => z.string().trim().min(min).max(max);
export const email = z.email().max(254).transform(x => x.toLowerCase());
export const password = z.string().min(12, 'Use at least 12 characters.').max(72).refine(x => Buffer.byteLength(x) <= 72, 'Password must be at most 72 UTF-8 bytes.');
export const registration = z.object({ name: text(2, 80), email, password, passwordConfirm: z.string() }).strict()
  .refine(x => x.password === x.passwordConfirm, { path: ['passwordConfirm'], message: 'Passwords must match.' });
export const login = z.object({ email, password: z.string().min(1).max(72) }).strict();
const date = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD.').refine(v => {
  const d = new Date(v + 'T00:00:00Z');
  const today = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date());
  return Number.isFinite(d.getTime()) && d.toISOString().slice(0, 10) === v && v >= '2000-01-01' && v <= today;
}, 'Choose a valid date from 2000 through today (India time).');
export function itemInput(locations, partial = false) {
  let schema = z.object({ title: text(3, 100), category: z.enum(categories), description: text(10, 2000), location: z.enum(locations), type: z.enum(['lost', 'found']), relevantDate: date, removeImage: z.enum(['true', 'false']).optional() }).strict();
  return partial ? schema.partial() : schema;
}
export function parse(schema, value) {
  const result = schema.safeParse(value);
  if (!result.success) throw new HttpError(400, 'Please check the highlighted fields.', result.error.issues.map(i => ({ field: i.path.join('.'), message: i.message })));
  return result.data;
}
export const claimInput = z.object({ evidence: text(10, 2000) }).strict();
export const decisionInput = z.object({ status: z.enum(['approved', 'rejected']), reviewNote: text(0, 500).default('') }).strict();
export const statusInput = z.object({ status: z.enum(['open', 'closed']) }).strict();
export const resetInput = z.object({ password: z.string().min(1).max(72), confirmation: z.literal('RESET ALL DATA', { error: 'Type RESET ALL DATA exactly.' }) }).strict();
export const queryInput = locations => z.object({
  q: text(0, 100).optional(), category: z.enum(categories).optional(), location: z.enum(locations).optional(),
  type: z.enum(['lost', 'found']).optional(), status: z.enum(['open', 'reserved', 'recovered', 'closed']).optional(),
  sort: z.enum(['newest', 'oldest', 'recent-date']).default('newest'),
  page: z.coerce.number().int().min(1).max(10000).default(1),
  limit: z.coerce.number().int().min(1).max(24).default(9)
}).strict();
