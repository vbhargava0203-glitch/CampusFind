import mongoose from 'mongoose';
import { categories } from './config.js';
const { Schema } = mongoose;
const ref = (model, required = true) => ({ type: Schema.Types.ObjectId, ref: model, required });

const userSchema = new Schema({
  name: { type: String, required: true, maxlength: 80 },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  passwordHash: { type: String, required: true, select: false },
  role: { type: String, enum: ['user', 'admin'], default: 'user' },
  sessionVersion: { type: Number, default: 0 },
  sampleKey: { type: String, select: false }
}, { timestamps: true });

const itemSchema = new Schema({
  title: { type: String, required: true, maxlength: 100 },
  category: { type: String, enum: categories, required: true },
  description: { type: String, required: true, maxlength: 2000 },
  location: { type: String, required: true, maxlength: 100 },
  type: { type: String, enum: ['lost', 'found'], required: true },
  relevantDate: { type: String, required: true }, // YYYY-MM-DD: date-only, no timezone shift
  creator: ref('User'),
  status: { type: String, enum: ['open', 'reserved', 'recovered', 'closed'], default: 'open' },
  approvedClaim: ref('Claim', false),
  revision: { type: Number, default: 0 }, // Every claim mutation writes this document to serialize races.
  image: { type: Buffer, select: false },
  hasImage: { type: Boolean, default: false },
  imageContentType: String,
  imageBytes: Number,
  isSample: { type: Boolean, default: false },
  sampleKey: String
}, { timestamps: true });
itemSchema.index({ type: 1, category: 1, location: 1, createdAt: -1 });
itemSchema.index({ creator: 1, createdAt: -1 });
itemSchema.index({ relevantDate: -1, _id: -1 });
itemSchema.index({ sampleKey: 1 }, { unique: true, sparse: true });

const claimSchema = new Schema({
  item: ref('Item'), claimant: ref('User'),
  responseType: { type: String, enum: ['ownership', 'recovery'], required: true },
  evidence: { type: String, required: true, maxlength: 2000 },
  status: { type: String, enum: ['pending', 'approved', 'rejected'], default: 'pending' },
  active: { type: Boolean, default: true },
  reviewer: ref('User', false),
  reviewNote: { type: String, maxlength: 500, default: '' },
  reviewedAt: Date
}, { timestamps: true });
claimSchema.index({ item: 1, claimant: 1 }, { unique: true, partialFilterExpression: { active: true } });
claimSchema.index({ item: 1 }, { unique: true, partialFilterExpression: { status: 'approved' } });
claimSchema.index({ claimant: 1, createdAt: -1 });
export const User = mongoose.model('User', userSchema);
export const Item = mongoose.model('Item', itemSchema);
export const Claim = mongoose.model('Claim', claimSchema);
export const AppSetting = mongoose.model('AppSetting', new Schema({ _id: String, disabled: Boolean }));

export async function connectDatabase(uri) {
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 10000 });
  const hello = await mongoose.connection.db.admin().command({ hello: 1 });
  if (!hello.setName && hello.msg !== 'isdbgrid') throw new Error('MongoDB must be a replica set for transactional claim consistency. Use Atlas or npm run demo.');
  await Promise.all([User.init(), Item.init(), Claim.init(), AppSetting.init()]);
}
