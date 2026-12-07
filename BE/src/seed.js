// Creates the admin account from ADMIN_EMAIL / ADMIN_PASSWORD in .env and the store
// settings document. The store starts empty: categories, products and home banners
// are added by the admin in the dashboard. Safe to run any time.
//   npm run seed
const mongoose = require('mongoose');
const env = require('./config/env');
const connectDB = require('./config/db');
const User = require('./models/User');
const Product = require('./models/Product');
const { getSettings } = require('./models/Setting');

const run = async () => {
  await connectDB();

  if (env.ADMIN_EMAIL && env.ADMIN_PASSWORD) {
    const email = env.ADMIN_EMAIL.toLowerCase();
    const admin = await User.findOne({ email });
    if (!admin) {
      await User.create({ name: env.ADMIN_NAME, email, password: env.ADMIN_PASSWORD, role: 'admin' });
      console.log(`Admin account created: ${email}`);
    } else if (admin.role !== 'admin') {
      admin.role = 'admin';
      await admin.save();
      console.log(`Existing account ${email} is now an admin`);
    } else {
      console.log(`Admin account already exists: ${email}`);
    }
  } else {
    console.log('ADMIN_EMAIL / ADMIN_PASSWORD not set in .env, so no admin account was created');
  }

  await getSettings();
  await Product.syncIndexes();
  console.log('Done. Sign in as the admin and add your categories, products and banners from the dashboard.');
  await mongoose.disconnect();
};

run().catch(async (err) => {
  console.error('Seed failed:', err.message);
  await mongoose.disconnect();
  process.exit(1);
});
