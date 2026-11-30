import { z } from 'zod';

/** Auth validators. Messages are user-facing (shown under form fields). */

export const emailSchema = z
  .string()
  .trim()
  .min(1, 'Email is required')
  .max(254)
  .email('Enter a valid email address')
  .transform((v) => v.toLowerCase());

export const verificationCodeSchema = z
  .string()
  .trim()
  .regex(/^\d{4}$/, 'Enter the 4-digit code');

export const passwordSchema = z
  .string()
  .min(8, 'Use at least 8 characters')
  .max(72, 'Password is too long');

/** Must be at least 18 years old (prototype rule on the DOB field). */
export const adultDobSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Enter your date of birth')
  .transform((v) => new Date(`${v}T00:00:00Z`))
  .refine((d) => {
    const now = new Date();
    const age = now.getUTCFullYear() - d.getUTCFullYear();
    const beforeBirthday =
      now.getUTCMonth() < d.getUTCMonth() ||
      (now.getUTCMonth() === d.getUTCMonth() && now.getUTCDate() < d.getUTCDate());
    return age - (beforeBirthday ? 1 : 0) >= 18;
  }, 'You need to be at least 18 years');

export const profileSchema = z.object({
  firstName: z.string().trim().min(1, 'Enter your first name').max(60),
  lastName: z.string().trim().min(1, 'Enter your last name').max(60),
  country: z.string().trim().min(2, 'Select your country').max(60),
  phone: z
    .string()
    .trim()
    .regex(/^\+?[\d\s()-]{7,20}$/, 'Enter a valid phone number'),
  dob: adultDobSchema,
  nin: z.string().trim().regex(/^\d{11}$/, 'Enter your 11-digit NIN'),
});

export type ProfileInput = z.infer<typeof profileSchema>;

/**
 * Partial profile update (profile settings). Every field is optional and
 * only provided fields are written — prevents a settings edit from
 * clobbering NIN verification with placeholder data. `nin` is only
 * recomputed when a new number is actually submitted.
 */
export const profilePatchSchema = z
  .object({
    firstName: z.string().trim().min(1, 'Enter your first name').max(60),
    lastName: z.string().trim().min(1, 'Enter your last name').max(60),
    country: z.string().trim().min(2, 'Select your country').max(60),
    phone: z.string().trim().regex(/^\+?[\d\s()-]{7,20}$/, 'Enter a valid phone number'),
    dob: adultDobSchema,
    nin: z.string().trim().regex(/^\d{11}$/, 'Enter your 11-digit NIN'),
  })
  .partial()
  .strict()
  .refine((v) => Object.keys(v).length > 0, { message: 'Nothing to update' });

/** Request body schemas (objects) built from the field schemas above. */
export const startSignupSchema = z.object({ email: emailSchema }).strict();
export const verifyCodeSchema = z.object({ email: emailSchema, code: verificationCodeSchema }).strict();
export const credentialsSchema = z.object({ email: emailSchema, password: passwordSchema }).strict();
