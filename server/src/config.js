import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..', '..');
const isVercel = Boolean(process.env.VERCEL);
const writableBaseDir = isVercel
  ? path.join('/tmp', 'unicloud-lms')
  : path.join(rootDir, 'server');

// Load .env from repo root first, then server/.env if present
dotenv.config({ path: path.join(rootDir, '.env') });
dotenv.config({ path: path.join(rootDir, 'server', '.env') });

export const config = {
  port: Number(process.env.PORT || 5000),
  nodeEnv: process.env.NODE_ENV || 'development',
  isVercel,
  jwtSecret: process.env.JWT_SECRET || 'unicloud-lms-dev-secret-change-me',
  corsOrigin: process.env.CORS_ORIGIN || '*',
  dbProvider: (process.env.DB_PROVIDER || 'local').toLowerCase(),
  storageProvider: (process.env.STORAGE_PROVIDER || 'local').toLowerCase(),
  requireCloud: process.env.REQUIRE_CLOUD === 'true',
  rootDir,
  serverDir: path.join(rootDir, 'server'),
  dataDir: path.join(writableBaseDir, 'data'),
  uploadsDir: path.join(writableBaseDir, 'uploads'),
  mongodbUri: process.env.MONGODB_URI || '',
  aws: {
    region: process.env.AWS_REGION || 'us-east-1',
    accessKeyId: process.env.AWS_ACCESS_KEY_ID || '',
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY || '',
    bucket: process.env.AWS_S3_BUCKET || '',
    endpoint: process.env.AWS_S3_ENDPOINT || '',
    forcePathStyle: process.env.AWS_S3_FORCE_PATH_STYLE === 'true',
  },
  firebase: {
    projectId: process.env.FIREBASE_PROJECT_ID || '',
    storageBucket: process.env.FIREBASE_STORAGE_BUCKET || '',
    serviceAccountPath: process.env.FIREBASE_SERVICE_ACCOUNT_PATH || '',
    serviceAccountJson: process.env.FIREBASE_SERVICE_ACCOUNT_JSON || '',
  },
};
