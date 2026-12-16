import 'dotenv/config';
import { z } from 'zod';

/**
 * Single, validated source of environment configuration.
 * The process fails fast at boot when a required variable is missing or
 * malformed — better than a runtime crash on the first request.
 */
const EnvSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(4000),

  // Neon Postgres: pooled URL for runtime, direct URL for migrations/seed
  DATABASE_URL: z.string().min(1),
  DATABASE_DIRECT_URL: z.string().min(1),

  // Cloudflare R2 (S3-compatible). Optional: when unset, uploads fall back to
  // local disk storage served by /api/files (dev/sandbox mode — see lib/r2.ts).
  R2_BUCKET: z.string().min(1).optional().or(z.literal('')),
  R2_ACCESS_KEY_ID: z.string().min(1).optional().or(z.literal('')),
  R2_SECRET_ACCESS_KEY: z.string().min(1).optional().or(z.literal('')),
  R2_S3_ENDPOINT: z.string().url().optional().or(z.literal('')),
  // Local storage dir for the no-R2 fallback mode.
  LOCAL_STORAGE_DIR: z.string().min(1).optional(),

  FRONTEND_ORIGIN: z.string().url().default('http://localhost:3000'),
  SESSION_SECRET: z.string().min(32, 'SESSION_SECRET must be at least 32 chars'),
  NIN_PEPPER: z.string().min(16, 'NIN_PEPPER must be at least 16 chars'),

  // Temporary launch fallback. Keep disabled unless the team has explicitly
  // accepted that verification codes will be visible to the browser.
  ALLOW_INSECURE_VERIFICATION_CODE_DISPLAY: z
    .enum(['true', 'false'])
    .default('false')
    .transform((value) => value === 'true'),
});

const parsed = EnvSchema.safeParse(process.env);
if (!parsed.success) {
  console.error('Invalid environment configuration:', parsed.error.flatten().fieldErrors);
  process.exit(1);
}

export const env = parsed.data;
export const isProd = env.NODE_ENV === 'production';
