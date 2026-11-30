import { z } from 'zod';

/**
 * Upload validators — kind + content type must be in the allow-lists.
 * The allow-list itself lives in lib/r2.ts next to the key builder.
 */

export const presignRequestSchema = z
  .object({
    kind: z.enum(['LISTING_PHOTO', 'UTILITY_BILL', 'ID_DOC']),
    contentType: z.string().min(1).max(100),
  })
  .strict();
