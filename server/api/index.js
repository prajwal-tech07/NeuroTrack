// Vercel serverless entry point. The long-running server (src/index.js) is used everywhere else.
import mongoose from 'mongoose';
import env from '../src/config/env.js';
import createApp from '../src/app.js';

const app = createApp();
let connecting = null;

async function ensureDb() {
  if (mongoose.connection.readyState === 1) return;
  if (!connecting) {
    mongoose.set('strictQuery', true);
    connecting = mongoose
      .connect(env.mongoUri, { serverSelectionTimeoutMS: 8000, maxPoolSize: 5, bufferCommands: false })
      .catch((err) => {
        connecting = null;
        throw err;
      });
  }
  await connecting;
}

export default async function handler(req, res) {
  try {
    await ensureDb();
  } catch (err) {
    console.error('[db] connection failed:', err.message);
    res.statusCode = 503;
    res.setHeader('Content-Type', 'application/json');
    res.end(JSON.stringify({ success: false, message: 'Database unavailable' }));
    return;
  }
  return app(req, res);
}
