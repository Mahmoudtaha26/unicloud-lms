import { config } from './config.js';
import { initDb } from './db/index.js';
import { initStorage } from './storage/index.js';
import { seedDemoData } from './db/seed.js';
import { createApp } from './app.js';

async function start() {
  await initStorage();
  await initDb();
  await seedDemoData();

  const app = createApp();
  app.listen(config.port, '0.0.0.0', () => {
    console.log(
      `[UniCloud LMS] Server listening on http://localhost:${config.port} (DB=${config.dbProvider}, Storage=${config.storageProvider})`
    );
  });
}

start().catch((err) => {
  console.error('[UniCloud LMS] Failed to start server:', err);
  process.exit(1);
});
