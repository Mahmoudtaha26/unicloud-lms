import fs from 'node:fs';
import path from 'node:path';
import { v4 as uuidv4 } from 'uuid';
import admin from 'firebase-admin';
import { config } from '../config.js';

export function getFirebaseApp() {
  if (admin.apps.length > 0) {
    return admin.app();
  }

  let credential;
  if (config.firebase.serviceAccountJson) {
    credential = admin.credential.cert(JSON.parse(config.firebase.serviceAccountJson));
  } else if (config.firebase.serviceAccountPath) {
    const raw = fs.readFileSync(path.resolve(config.firebase.serviceAccountPath), 'utf8');
    credential = admin.credential.cert(JSON.parse(raw));
  } else {
    credential = admin.credential.applicationDefault();
  }

  return admin.initializeApp({
    credential,
    projectId: config.firebase.projectId || undefined,
    storageBucket: config.firebase.storageBucket || undefined,
  });
}

export class FirebaseStorageAdapter {
  constructor() {
    this.provider = 'firebase';
    this.bucket = null;
  }

  async init() {
    if (!config.firebase.storageBucket) {
      throw new Error('FIREBASE_STORAGE_BUCKET is required when STORAGE_PROVIDER=firebase');
    }
    const app = getFirebaseApp();
    this.bucket = app.storage().bucket(config.firebase.storageBucket);
  }

  sanitizeFilename(name) {
    return path.basename(name || 'file').replace(/[^a-zA-Z0-9._-]/g, '_');
  }

  async uploadFile({ buffer, originalName, mimeType, folder = 'general' }) {
    const safeFolder = folder.replace(/[^a-zA-Z0-9/_-]/g, '');
    const safeName = this.sanitizeFilename(originalName);
    const key = path.posix.join(safeFolder, `${Date.now()}-${uuidv4().slice(0, 8)}-${safeName}`);
    const file = this.bucket.file(key);

    await file.save(buffer, {
      metadata: {
        contentType: mimeType || 'application/octet-stream',
      },
    });

    return {
      storageKey: key,
      storageProvider: 'firebase',
      fileName: originalName,
      mimeType: mimeType || 'application/octet-stream',
      size: buffer.length,
    };
  }

  async deleteFile(storageKey) {
    if (!storageKey) return;
    try {
      await this.bucket.file(storageKey).delete();
    } catch {
      // ignore missing file
    }
  }

  async sendFileResponse(res, { storageKey, fileName, inline = false }) {
    const file = this.bucket.file(storageKey);
    const [signedUrl] = await file.getSignedUrl({
      action: 'read',
      expires: Date.now() + 5 * 60 * 1000,
      responseDisposition: `${inline ? 'inline' : 'attachment'}; filename="${encodeURIComponent(fileName || 'file')}"`,
    });
    return res.redirect(signedUrl);
  }
}
