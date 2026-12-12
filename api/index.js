import { createApp } from '../server/src/app.js';
import { initDb } from '../server/src/db/index.js';
import { initStorage } from '../server/src/storage/index.js';
import { seedDemoData } from '../server/src/db/seed.js';

const app = createApp();
let initPromise = null;

async function ensureInitialized() {
  if (!initPromise) {
    initPromise = (async () => {
      await initStorage();
      await initDb();
      await seedDemoData();
    })().catch((err) => {
      initPromise = null;
      throw err;
    });
  }
  return initPromise;
}

export default async function handler(req, res) {
  try {
    await ensureInitialized();
  } catch (err) {
    console.error('[UniCloud LMS] Serverless initialization failed:', err);
    return res.status(500).json({
      error: 'Server initialization failed',
      details: err.message,
    });
  }

  return app(req, res);
}
