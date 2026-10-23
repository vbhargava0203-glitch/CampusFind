import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import { readConfig } from '../src/config.js';
import { connectDatabase, User } from '../src/models.js';
import { parse, registration } from '../src/validation.js';

const input = parse(registration, { name: process.env.ADMIN_NAME, email: process.env.ADMIN_EMAIL, password: process.env.ADMIN_PASSWORD, passwordConfirm: process.env.ADMIN_PASSWORD });
const config = readConfig();
await connectDatabase(config.mongoUri);
try {
  if (await User.exists({ email: input.email })) throw new Error('Account already exists. No existing account was modified.');
  await User.create({ name: input.name, email: input.email, passwordHash: await bcrypt.hash(input.password, 12), role: 'admin' });
  console.log('Administrator created. Remove ADMIN_PASSWORD from your environment now.');
} finally { delete process.env.ADMIN_PASSWORD; await mongoose.disconnect(); }
