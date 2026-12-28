import 'dotenv/config';
import { connectDB } from './config/db.js';
import { createApp } from './app.js';
import { startReminderJob } from './services/reminders.js';

const PORT = process.env.PORT || 5000;

async function start() {
  try {
    await connectDB(process.env.MONGODB_URI);
    if (process.env.SEED_DEMO === 'true') {
      const { seedDemo } = await import('./scripts/seedDemo.js');
      await seedDemo({ onlyIfEmpty: true });
    }
    const app = createApp();
    app.listen(PORT, () => {
      console.log(`EventSphere API listening on http://localhost:${PORT}`);
      console.log(`CORS origin(s): ${process.env.CLIENT_ORIGIN || 'http://localhost:5173'}`);
    });
    startReminderJob();
  } catch (err) {
    console.error('Failed to start server:', err.message);
    process.exit(1);
  }
}

start();
