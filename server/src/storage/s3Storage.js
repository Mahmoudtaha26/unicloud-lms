import path from 'node:path';
import { v4 as uuidv4 } from 'uuid';
import {
  S3Client,
  PutObjectCommand,
  DeleteObjectCommand,
  GetObjectCommand,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { config } from '../config.js';

export class S3StorageAdapter {
  constructor() {
    this.provider = 's3';
    this.bucket = config.aws.bucket;
    this.client = null;
  }

  async init() {
    if (!this.bucket) {
      throw new Error('AWS_S3_BUCKET is required when STORAGE_PROVIDER=s3');
    }
    const clientConfig = { region: config.aws.region };
    if (config.aws.endpoint) {
      clientConfig.endpoint = config.aws.endpoint;
      clientConfig.forcePathStyle = config.aws.forcePathStyle || true;
    }
    if (config.aws.accessKeyId && config.aws.secretAccessKey) {
      clientConfig.credentials = {
        accessKeyId: config.aws.accessKeyId,
        secretAccessKey: config.aws.secretAccessKey,
      };
    }
    this.client = new S3Client(clientConfig);
  }

  sanitizeFilename(name) {
    return path.basename(name || 'file').replace(/[^a-zA-Z0-9._-]/g, '_');
  }

  async uploadFile({ buffer, originalName, mimeType, folder = 'general' }) {
    const safeFolder = folder.replace(/[^a-zA-Z0-9/_-]/g, '');
    const safeName = this.sanitizeFilename(originalName);
    const key = path.posix.join(safeFolder, `${Date.now()}-${uuidv4().slice(0, 8)}-${safeName}`);

    await this.client.send(
      new PutObjectCommand({
        Bucket: this.bucket,
        Key: key,
        Body: buffer,
        ContentType: mimeType || 'application/octet-stream',
      })
    );

    return {
      storageKey: key,
      storageProvider: 's3',
      fileName: originalName,
      mimeType: mimeType || 'application/octet-stream',
      size: buffer.length,
    };
  }

  async deleteFile(storageKey) {
    if (!storageKey) return;
    await this.client.send(
      new DeleteObjectCommand({
        Bucket: this.bucket,
        Key: storageKey,
      })
    );
  }

  async sendFileResponse(res, { storageKey, fileName, mimeType, inline = false }) {
    const disposition = inline ? 'inline' : 'attachment';
    const command = new GetObjectCommand({
      Bucket: this.bucket,
      Key: storageKey,
      ResponseContentType: mimeType || 'application/octet-stream',
      ResponseContentDisposition: `${disposition}; filename="${encodeURIComponent(fileName || 'file')}"`,
    });
    const signedUrl = await getSignedUrl(this.client, command, { expiresIn: 300 });
    return res.redirect(signedUrl);
  }
}
