/**
 * Seed (or promote) a platform admin account.
 * Usage: npm run seed:admin   (requires MONGODB_URI in .env)
 */
import 'dotenv/config';
import { connectDB, disconnectDB } from '../config/db.js';
import { User } from '../models/User.js';

const ADMIN_EMAIL = process.env.SEED_ADMIN_EMAIL || 'admin@eventsphere.app';
const ADMIN_PASSWORD = process.env.SEED_ADMIN_PASSWORD || 'Admin@123456';
const ADMIN_NAME = process.env.SEED_ADMIN_NAME || 'EventSphere Admin';

async function seed() {
  await connectDB(process.env.MONGODB_URI);
  const existing = await User.findOne({ email: ADMIN_EMAIL });
  if (existing) {
    existing.role = 'admin';
    existing.status = 'active';
    await existing.save();
    console.log(`Ensured admin role for ${ADMIN_EMAIL}.`);
  } else {
    await User.create({ name: ADMIN_NAME, email: ADMIN_EMAIL, password: ADMIN_PASSWORD, role: 'admin' });
    console.log(`Created admin: ${ADMIN_EMAIL} / ${ADMIN_PASSWORD}`);
  }
  await disconnectDB();
  process.exit(0);
}

seed().catch((err) => {
  console.error(err);
  process.exit(1);
});
