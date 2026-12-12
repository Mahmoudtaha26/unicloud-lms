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

  let instance;
  switch (config.dbProvider) {
    case 'mongodb':
      instance = new MongoDbAdapter();
      break;
    case 'firebase':
      instance = new FirebaseDbAdapter();
      break;
    case 'local':
    default:
      instance = new LocalDbAdapter();
      break;
  }

  await instance.init();
  dbInstance = instance;
  return dbInstance;
}

export function getDb() {
  if (!dbInstance) {
    throw new Error('Database adapter not initialized. Call initDb() first.');
  }
  return dbInstance;
}
