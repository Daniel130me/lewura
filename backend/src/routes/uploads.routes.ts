import { Router } from 'express';
import { prisma } from '../lib/prisma.js';
import { ApiError } from '../middleware/error.js';
import { requireAuth } from '../middleware/auth.js';
import { UPLOAD_RULES, buildObjectKey, presignPutUrl, presignGetUrl, type UploadKind } from '../lib/r2.js';
import { presignRequestSchema } from '../validators/upload.js';

/**
 * Upload routes (R2 direct-from-browser via presigned URLs).
 *
 * POST /presign — registers the object (StoredObject) and returns a
 *                 10-minute presigned PUT; the browser uploads straight to R2.
 * GET  /:key/view — 302s to a presigned GET. Private kinds (utility bills,
 *                 ID docs) are only viewable by the uploader.
 *
 * FLAG: R2 presigned PUTs cannot enforce a maximum size server-side; the
 * size cap lives in UPLOAD_RULES and must also be enforced client-side
 * before upload. A production setup would verify size via HeadObject after
 * upload or use a queue-based upload service.
 */

export const uploadsRoutes = Router();
uploadsRoutes.use(requireAuth);

uploadsRoutes.post('/api/uploads/presign', async (req, res) => {
  const { kind, contentType } = presignRequestSchema.parse(req.body);
  const rule = UPLOAD_RULES[kind as UploadKind];

  if (!rule.contentTypes.includes(contentType)) {
    throw new ApiError(415, 'UNSUPPORTED_MEDIA_TYPE', `Files of type ${contentType} are not allowed here`);
  }

  const key = buildObjectKey(kind as UploadKind, contentType);
  await prisma.storedObject.create({
    data: { key, kind, contentType, uploaderId: req.user!.id },
  });

  const uploadUrl = await presignPutUrl(key, contentType);
  res.json({ key, uploadUrl, private: rule.private, maxBytes: rule.maxBytes });
});

uploadsRoutes.get('/api/uploads/:key/view', async (req, res) => {
  const key = decodeURIComponent(req.params.key);

  const stored = await prisma.storedObject.findUnique({ where: { key } });
  if (!stored) throw new ApiError(404, 'NOT_FOUND', 'Unknown object');

  const rule = UPLOAD_RULES[stored.kind as UploadKind];
  if (rule?.private && stored.uploaderId !== req.user!.id) {
    throw new ApiError(403, 'FORBIDDEN', 'This document is private');
  }

  res.redirect(302, await presignGetUrl(key));
});
