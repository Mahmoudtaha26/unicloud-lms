import { config } from '../config.js';
import { LocalStorageAdapter } from './localStorage.js';
import { S3StorageAdapter } from './s3Storage.js';
import { FirebaseStorageAdapter } from './firebaseStorage.js';

let storageInstance = null;

export async function initStorage() {
  if (storageInstance) return storageInstance;

  if (config.requireCloud && config.storageProvider === 'local') {
    throw new Error(
      'REQUIRE_CLOUD=true: STORAGE_PROVIDER cannot be "local". Configure STORAGE_PROVIDER=s3 or firebase.'
    );
  }

  let instance;
  switch (config.storageProvider) {
    case 's3':
      instance = new S3StorageAdapter();
      break;
    case 'firebase':
      instance = new FirebaseStorageAdapter();
      break;
    case 'local':
    default:
      instance = new LocalStorageAdapter();
      break;
  }

  await instance.init();
  storageInstance = instance;
  return storageInstance;
}

export function getStorage() {
  if (!storageInstance) {
    throw new Error('Storage adapter not initialized. Call initStorage() first.');
  }
  return storageInstance;
}
