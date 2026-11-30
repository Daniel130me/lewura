import { z } from 'zod';
import { AMENITIES, CITIES, LIMITS, PROPERTY_TYPES, UTILITY_BILL_TYPES } from './limits.js';
import { BOOKING_LIMITS } from '../lib/pricing.js';

/**
 * Listing wizard validators. The same schema serves DRAFT saves and final
 * submission; the submit checklist (descriptions ≥ 40 chars, ≥ 5 photos,
 * utility bill present) is enforced separately in the submit endpoint so a
 * host can always save partial work.
 */

const photoRefSchema = z.object({ key: z.string().min(1) }).strict();

export const listingPayloadSchema = z.object({
  city: z.enum(CITIES),
  address: z.string().trim().min(1, 'Enter the street address').max(200),
  propertyType: z.enum(PROPERTY_TYPES),
  title: z.string().trim().min(1, 'Add a title').max(LIMITS.titleMax),
  description: z.string().trim().max(LIMITS.descMax),

  bedrooms: z.coerce.number().int().min(1).max(LIMITS.maxBedrooms),
  beds: z.coerce.number().int().min(1).max(LIMITS.maxBeds),
  bathrooms: z.coerce.number().int().min(1).max(LIMITS.maxBathrooms),
  maxGuests: z.coerce.number().int().min(1).max(LIMITS.maxGuests),
  bedroomLock: z.boolean().default(false),

  amenities: z.array(z.enum(AMENITIES)).max(AMENITIES.length),

  // House rules
  petsAllowed: z.boolean().default(true),
  smokingAllowed: z.boolean().default(false),
  partiesAllowed: z.boolean().default(false),
  kidsAllowed: z.boolean().default(true),
  quietFrom: z.string().regex(/^\d{2}:\d{2}$/).nullish(),
  quietTo: z.string().regex(/^\d{2}:\d{2}$/).nullish(),
  additionalRules: z.string().trim().max(1000).nullish(),

  // Safety disclosures
  safetyCamera: z.boolean().default(false),
  safetyWeapons: z.boolean().default(false),
  safetyNoise: z.boolean().default(false),

  // Uploaded photos (R2 keys) in display order
  photos: z.array(photoRefSchema).max(LIMITS.photosMax),

  // Pricing
  pricePerNight: z.coerce.number().int().min(1, 'Enter a price').max(10_000_000),
  cautionFee: z.coerce.number().int().min(0).max(1_000_000).default(0),
  weekendPrice: z.coerce.number().int().min(1).max(10_000_000).nullish(),
  agentCommissionPct: z.coerce.number().int().min(0).max(50).default(0),
  discount: z.enum(['NONE', 'NEW_LISTING', 'WEEKLY', 'MONTHLY']).default('NONE'),

  // Verification evidence
  utilityBill: z
    .object({
      type: z.enum(UTILITY_BILL_TYPES),
      key: z.string().min(1).nullish(), // R2 key when uploaded
      fileName: z.string().max(255).nullish(),
    })
    .nullish(),
});

export type ListingPayload = z.infer<typeof listingPayloadSchema>;
export { BOOKING_LIMITS };
