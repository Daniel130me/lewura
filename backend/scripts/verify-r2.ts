/* eslint-disable no-console */
import { DeleteObjectCommand, GetObjectCommand, PutObjectCommand } from '@aws-sdk/client-s3';
import { s3, buildObjectKey } from '../src/lib/r2.js';
import { env } from '../src/config/env.js';

/**
 * R2 connectivity check: PUT → GET (assert content) → DELETE.
 * Run with: npm run verify:r2
 */
async function main(): Promise<void> {
  const key = buildObjectKey('LISTING_PHOTO', 'image/png');
  const body = 'lewura-r2-check';

  console.log(`PUT  ${key}`);
  await s3.send(
    new PutObjectCommand({ Bucket: env.R2_BUCKET, Key: key, ContentType: 'image/png', Body: body }),
  );

  console.log('GET');
  const got = await s3.send(new GetObjectCommand({ Bucket: env.R2_BUCKET, Key: key }));
  const content = await got.Body?.transformToString();
  if (content !== body) throw new Error(`Round-trip mismatch: got "${content}"`);

  console.log('DELETE');
  await s3.send(new DeleteObjectCommand({ Bucket: env.R2_BUCKET, Key: key }));

  console.log(`R2 OK — bucket "${env.R2_BUCKET}" is reachable and writable`);
}

main().catch((err) => {
  console.error('R2 verification failed:', err);
  process.exit(1);
});
