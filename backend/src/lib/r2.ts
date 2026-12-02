import { GetObjectCommand, PutObjectCommand, S3Client } from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { env } from '../config/env.js';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

/**
 * Cloudflare R2 (S3-compatible) helpers.
 *
 * Security model:
 * - The browser never talks to R2 with our credentials. It uploads via a
 *   short-lived presigned PUT and reads via short-lived presigned GETs.
 * - Object keys are generated server-side (UUID paths) — the client-supplied
 *   filename is only used to pick a safe extension.
 * - Every presigned PUT is registered in StoredObject first; presigned GETs
 *   are only issued for keys we know exist in the database.
 */

/** True when real Cloudflare R2 credentials are configured. */
export const r2Configured = Boolean(
  env.R2_BUCKET && env.R2_ACCESS_KEY_ID && env.R2_SECRET_ACCESS_KEY && env.R2_S3_ENDPOINT,
);

/** Local disk store used when R2 is not configured (sandbox/dev mode). */
export const LOCAL_STORAGE_DIR = env.LOCAL_STORAGE_DIR || path.resolve(process.cwd(), '.storage');

export const s3 = r2Configured
  ? new S3Client({
      region: 'auto',
      endpoint: env.R2_S3_ENDPOINT as string,
      credentials: {
        accessKeyId: env.R2_ACCESS_KEY_ID as string,
        secretAccessKey: env.R2_SECRET_ACCESS_KEY as string,
      },
    })
  : null;

/** Write an object to the local store (same key layout as R2 keys). */
export function putLocalObject(key: string, contentType: string, body: Buffer): void {
  const file = path.join(LOCAL_STORAGE_DIR, key);
  if (!file.startsWith(LOCAL_STORAGE_DIR)) throw new Error('Bad object key');
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, body);
  fs.writeFileSync(file + '.meta', contentType);
}

/** Read an object from the local store; null when it does not exist. */
export function getLocalObject(key: string): { body: Buffer; contentType: string } | null {
  const file = path.join(LOCAL_STORAGE_DIR, key);
  if (!file.startsWith(LOCAL_STORAGE_DIR)) return null;
  if (!fs.existsSync(file)) return null;
  const meta = fs.existsSync(file + '.meta') ? fs.readFileSync(file + '.meta', 'utf8') : 'application/octet-stream';
  return { body: fs.readFileSync(file), contentType: meta };
}

export type UploadKind = 'LISTING_PHOTO' | 'UTILITY_BILL' | 'ID_DOC';

export const UPLOAD_RULES: Record<UploadKind, { contentTypes: string[]; maxBytes: number; private: boolean }> = {
  LISTING_PHOTO: {
    contentTypes: ['image/jpeg', 'image/png', 'image/webp'],
    maxBytes: 10 * 1024 * 1024,
    private: false,
  },
  UTILITY_BILL: {
    contentTypes: ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'],
    maxBytes: 10 * 1024 * 1024,
    private: true,
  },
  ID_DOC: {
    contentTypes: ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'],
    maxBytes: 10 * 1024 * 1024,
    private: true,
  },
};

const EXT_BY_TYPE: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'application/pdf': 'pdf',
};

/**
 * Server-generated object key: "<kind>/<YYYY-MM>/<uuid>.<ext>".
 * The client filename is never part of the key (no path traversal, no
 * collisions, no user-controlled text in URLs).
 */
export function buildObjectKey(kind: UploadKind, contentType: string): string {
  const ext = EXT_BY_TYPE[contentType] ?? 'bin';
  const now = new Date();
  const month = `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, '0')}`;
  return `${kind}/${month}/${crypto.randomUUID()}.${ext}`;
}

/** Short-lived upload URL (10 minutes — one PUT, then it is gone). */
export async function presignPutUrl(key: string, contentType: string): Promise<string> {
  if (!s3) throw new Error('R2 is not configured (local storage mode)');
  const cmd = new PutObjectCommand({ Bucket: env.R2_BUCKET, Key: key, ContentType: contentType });
  return getSignedUrl(s3, cmd, { expiresIn: 600 });
}

/** Read URL for embedded images (24h keeps card markup cheap to regenerate). */
export async function presignGetUrl(key: string): Promise<string> {
  if (!s3) throw new Error('R2 is not configured (local storage mode)');
  const cmd = new GetObjectCommand({ Bucket: env.R2_BUCKET, Key: key });
  return getSignedUrl(s3, cmd, { expiresIn: 60 * 60 * 24 });
}
