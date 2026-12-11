import fs from 'node:fs/promises';
import { createReadStream } from 'node:fs';
import path from 'node:path';
import { v4 as uuidv4 } from 'uuid';
import { config } from '../config.js';

export class LocalStorageAdapter {
  constructor() {
    this.provider = 'local';
    this.baseDir = config.uploadsDir;
  }

  async init() {
    await fs.mkdir(this.baseDir, { recursive: true });
  }

  sanitizeFilename(name) {
    return path.basename(name || 'file').replace(/[^a-zA-Z0-9._-]/g, '_');
  }

  async uploadFile({ buffer, originalName, mimeType, folder = 'general' }) {
    await this.init();
    const safeFolder = folder.replace(/[^a-zA-Z0-9/_-]/g, '');
    const targetDir = path.join(this.baseDir, safeFolder);
    await fs.mkdir(targetDir, { recursive: true });

    const safeName = this.sanitizeFilename(originalName);
    const key = path.posix.join(safeFolder, `${Date.now()}-${uuidv4().slice(0, 8)}-${safeName}`);
    const fullPath = path.join(this.baseDir, key);

    await fs.writeFile(fullPath, buffer);

    return {
      storageKey: key,
      storageProvider: 'local',
      fileName: originalName,
      mimeType: mimeType || 'application/octet-stream',
      size: buffer.length,
    };
  }

  async deleteFile(storageKey) {
    if (!storageKey) return;
    const fullPath = path.resolve(this.baseDir, storageKey);
    if (!fullPath.startsWith(path.resolve(this.baseDir))) return;
    try {
      await fs.unlink(fullPath);
    } catch {
      // ignore missing file
    }
  }

  async sendFileResponse(res, { storageKey, fileName, mimeType, inline = false }) {
    const fullPath = path.resolve(this.baseDir, storageKey);
    if (!fullPath.startsWith(path.resolve(this.baseDir))) {
      return res.status(400).json({ error: 'Invalid storage path' });
    }

    try {
      const stat = await fs.stat(fullPath);
      res.setHeader('Content-Type', mimeType || 'application/octet-stream');
      res.setHeader('Content-Length', stat.size);
      const disposition = inline ? 'inline' : 'attachment';
      res.setHeader(
        'Content-Disposition',
        `${disposition}; filename="${encodeURIComponent(fileName || path.basename(fullPath))}"`
      );
      createReadStream(fullPath).pipe(res);
    } catch {
      return res.status(404).json({ error: 'File not found in storage' });
    }
  }
}
