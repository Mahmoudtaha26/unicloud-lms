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

  switch (config.storageProvider) {
    case 's3':
      storageInstance = new S3StorageAdapter();
      break;
    case 'firebase':
      storageInstance = new FirebaseStorageAdapter();
      break;
    case 'local':
    default:
      storageInstance = new LocalStorageAdapter();
      break;
  }

  await storageInstance.init();
  return storageInstance;
}

export function getStorage() {
  if (!storageInstance) {
    throw new Error('Storage adapter not initialized. Call initStorage() first.');
  }
  return storageInstance;
}
