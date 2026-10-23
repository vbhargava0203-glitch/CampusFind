import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import mongoose from 'mongoose';
import { pathToFileURL } from 'node:url';
import { readConfig } from '../src/config.js';
import { connectDatabase, User, Item, AppSetting } from '../src/models.js';

export async function seedDemo(locations) {
  if (process.env.NODE_ENV === 'production' || process.env.ALLOW_DEMO_SEED !== 'true') throw new Error('Seeding requires ALLOW_DEMO_SEED=true and a non-production environment.');
  if ((await AppSetting.findById('demo-seed'))?.disabled) {
    console.log('Sample seeding skipped: an administrator reset has disabled it for this database.');
    return;
  }
  let user = await User.findOne({ email: 'sample.reporter@example.invalid' });
  if (!user) user = await User.create({ name: 'Sample Reporter', email: 'sample.reporter@example.invalid', passwordHash: await bcrypt.hash(crypto.randomBytes(32).toString('hex'), 12), sampleKey: 'reporter' });
  const titles = ['Navy water bottle', 'Wireless headphones', 'Calculus notebook', 'Canvas tote bag', 'Silver key ring', 'Grey sweatshirt', 'USB drive', 'Reading glasses', 'Blue umbrella', 'Sketchbook', 'Black lunch box', 'Green pencil case'];
  const sampleCategories = ['Other', 'Electronics', 'Books & Stationery', 'Bags & Accessories', 'Keys & Cards', 'Clothing', 'Electronics', 'Bags & Accessories', 'Other', 'Books & Stationery', 'Other', 'Books & Stationery'];
  for (let i = 0; i < titles.length; i++) {
    const date = new Date(); date.setUTCDate(date.getUTCDate() - i - 1);
    await Item.updateOne({ sampleKey: `demo-${i}` }, { $setOnInsert: {
      sampleKey: `demo-${i}`, title: titles[i], category: sampleCategories[i], description: 'Sample item for demonstration. This record does not describe an actual lost belonging.',
      location: locations[i % locations.length], type: i % 2 ? 'lost' : 'found', relevantDate: date.toISOString().slice(0, 10),
      creator: user._id, status: i === 10 ? 'recovered' : i === 11 ? 'closed' : 'open', isSample: true,
      createdAt: date, updatedAt: date
    } }, { upsert: true, timestamps: false });
  }
  console.log('12 sample items ensured; existing records preserved. Sample account has a random, unavailable password.');
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const config = readConfig();
  await connectDatabase(config.mongoUri);
  try { await seedDemo(config.locations); } finally { await mongoose.disconnect(); }
}
