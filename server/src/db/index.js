import { config } from '../config.js';
import { LocalDbAdapter } from './localAdapter.js';
import { MongoDbAdapter } from './mongoAdapter.js';
import { FirebaseDbAdapter } from './firebaseAdapter.js';

let dbInstance = null;

export async function initDb() {
  if (dbInstance) return dbInstance;

  if (config.requireCloud && config.dbProvider === 'local') {
    throw new Error(
      'REQUIRE_CLOUD=true: DB_PROVIDER cannot be "local". Configure DB_PROVIDER=mongodb or firebase.'
    );
  }

  switch (config.dbProvider) {
    case 'mongodb':
      dbInstance = new MongoDbAdapter();
      break;
    case 'firebase':
      dbInstance = new FirebaseDbAdapter();
      break;
    case 'local':
    default:
      dbInstance = new LocalDbAdapter();
      break;
  }

  await dbInstance.init();
  return dbInstance;
}

export function getDb() {
  if (!dbInstance) {
    throw new Error('Database adapter not initialized. Call initDb() first.');
  }
  return dbInstance;
}
