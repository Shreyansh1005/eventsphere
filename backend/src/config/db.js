import mongoose from 'mongoose';

let memoryServer = null;

/**
 * Connects to MongoDB.
 * - Normal mode: uses MONGODB_URI (e.g. your Atlas cluster).
 * - Demo mode:   USE_MEMORY_DB=true spins up a throw-away in-memory MongoDB
 *                (needs the optional `mongodb-memory-server` package).
 */
export async function connectDB(uri) {
  mongoose.set('strictQuery', true);

  if (process.env.USE_MEMORY_DB === 'true') {
    const { MongoMemoryServer } = await import('mongodb-memory-server');
    memoryServer = await MongoMemoryServer.create();
    uri = memoryServer.getUri('eventsphere');
    console.log('Using in-memory MongoDB (data resets on restart)');
  }

  if (!uri) {
    throw new Error(
      'MONGODB_URI is missing. Copy backend/.env.example → backend/.env and paste your Atlas connection string, or run `npm run dev:demo`.'
    );
  }

  await mongoose.connect(uri, { serverSelectionTimeoutMS: 10000 });
  console.log(`MongoDB connected: ${mongoose.connection.host}`);
}

export async function disconnectDB() {
  await mongoose.disconnect();
  if (memoryServer) await memoryServer.stop();
}
