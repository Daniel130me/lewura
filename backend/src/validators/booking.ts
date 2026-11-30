import { z } from 'zod';
import { ADDONS, BOOKING_LIMITS } from '../lib/pricing.js';

/**
 * Booking validators. Dates are "YYYY-MM-DD" (UTC calendar days, check-in
 * inclusive / check-out exclusive) and times are "HH:mm" local to Lagos.
 */

const dateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Use the YYYY-MM-DD date format');

const timeSchema = z.string().regex(/^\d{2}:\d{2}$/, 'Use the HH:mm time format');

export const createStayBookingSchema = z
  .object({
    listingId: z.string().cuid(),
    checkIn: dateSchema,
    checkOut: dateSchema,
    adults: z.coerce.number().int().min(1).max(BOOKING_LIMITS.maxGuests).default(1),
    children: z.coerce.number().int().min(0).max(BOOKING_LIMITS.maxGuests).default(0),
    pets: z.coerce.number().int().min(0).max(BOOKING_LIMITS.maxPets).default(0),
    addOnIds: z
      .array(z.enum(ADDONS.map((a) => a.id) as [string, ...string[]]))
      .max(ADDONS.length)
      .default([]),
  })
  .strict();

export const createServiceBookingSchema = z
  .object({
    providerId: z.string().cuid(),
    date: dateSchema,
    time: timeSchema,
  })
  .strict();

export const payBookingSchema = z
  .object({
    method: z.enum(['CARD', 'BANK_TRANSFER']),
  })
  .strict();

export type CreateStayBookingInput = z.infer<typeof createStayBookingSchema>;
export type CreateServiceBookingInput = z.infer<typeof createServiceBookingSchema>;
