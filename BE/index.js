const env = require('./src/config/env');
const connectDB = require('./src/config/db');
const { getSettings } = require('./src/models/Setting');
const app = require('./src/app');
const { expireUnpaidOrders } = require('./src/routes/orders');

const start = async () => {
  await connectDB();
  await getSettings(); // creates the store settings on a new database

  const server = app.listen(env.PORT, () => {
    console.log(`${env.STORE_NAME} API running on http://localhost:${env.PORT} (${env.isProd ? 'production' : 'development'})`);
  });

  // free the stock of online orders that were never paid
  const sweep = () => expireUnpaidOrders().catch((err) => console.error('Expire job failed:', err.message));
  const timer = setInterval(sweep, 5 * 60 * 1000);
  sweep();

  const shutdown = (signal) => {
    console.log(`${signal} received, shutting down`);
    clearInterval(timer);
    server.close(() => process.exit(0));
    setTimeout(() => process.exit(1), 10000).unref();
  };
  process.on('SIGTERM', shutdown);
  process.on('SIGINT', shutdown);
};

start().catch((err) => {
  console.error('Failed to start:', err.message);
  process.exit(1);
});
