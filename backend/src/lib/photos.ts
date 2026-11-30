import { z } from 'zod';
import { presignGetUrl } from './r2.js';

/**
 * Photo helpers. Listing.photos is a JSON column holding an array of either
 * {url} (external, e.g. seeded Unsplash images) or {key} (R2 object).
 *
 * R2 keys are resolved to presigned GET URLs. Presigning is a local HMAC
 * operation (no network round trip), so doing it per response is cheap.
 */

const photoRefSchema = z
  .object({
    url: z.string().url().optional(),
    key: z.string().min(1).optional(),
  })
  .strip();

const photosSchema = z.array(photoRefSchema).max(30);

export type PhotoRef = z.infer<typeof photoRefSchema>;

export function parsePhotos(json: unknown): PhotoRef[] {
  const result = photosSchema.safeParse(json);
  return result.success ? result.data : [];
}

export async function toPhotoUrls(json: unknown): Promise<string[]> {
  const refs = parsePhotos(json);
  const urls = await Promise.all(
    refs.map(async (p) => {
      if (p.url) return p.url;
      if (p.key) return presignGetUrl(p.key);
      return '';
    }),
  );
  return urls.filter(Boolean);
}

/** Cover image only (cards) — avoids presigning a whole gallery per row. */
export async function toCoverUrl(json: unknown): Promise<string | null> {
  const refs = parsePhotos(json);
  const first = refs[0];
  if (!first) return null;
  if (first.url) return first.url;
  if (first.key) return presignGetUrl(first.key);
  return null;
}
