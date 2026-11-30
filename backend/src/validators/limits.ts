/**
 * Shared domain constants — the single place where prototype-derived limits
 * and vocabularies live. Nothing here is guessed: values are taken from the
 * prototype (source of truth) unless marked otherwise.
 */

// Cities served (prototype search + wizard location step)
export const CITIES = ['Lekki', 'Victoria Island', 'Ikeja'] as const;

// Property types (prototype "List a property" form)
export const PROPERTY_TYPES = ['Apartment', 'Penthouse', 'Villa', 'Studio', 'Townhouse', 'Loft'] as const;

// Amenities — union of the prototype amenity form (AMN) and the wizard
// Guest favourites / Essentials tiles (FAV / ESS).
export const AMENITIES = [
  'Wi-Fi',
  'TV',
  'Air conditioning',
  'Kitchen',
  'Parking',
  'Power backup',
  'Balcony',
  'Workspace',
  'Pool',
  'Elevator',
  'Security',
  '24/7 power',
  'PS5',
  'Free Parking',
  'Washing machine',
] as const;

// Wizard limits (prototype: title ≤ 30 chars, description ≤ 500 with a
// "write at least 40 characters" hint, at least 5 photos)
export const LIMITS = {
  titleMax: 30,
  descMin: 40,
  descMax: 500,
  photosMin: 5,
  photosMax: 30,
  maxGuests: 20,
  maxBedrooms: 10,
  maxBeds: 20,
  maxBathrooms: 10,
} as const;

// Utility bill types accepted as ownership evidence (prototype BILLS)
export const UTILITY_BILL_TYPES = ['NEPA/EKEDC Bill', 'LAWMA Bill', 'DSTV Bill', 'Water Board Bill'] as const;

// Service categories (prototype V) — index is the stable public id
export const SERVICE_CATEGORIES = [
  { name: 'Airport Transfers', emoji: '🚗', tagline: 'Land and get to your stay with less stress.' },
  { name: 'Cars & Drivers', emoji: '🚙', tagline: 'Arrange transport for your time in Lagos.' },
  { name: 'Personal Security', emoji: '🛡️', tagline: 'Vetted providers for your security needs.' },
  { name: 'Private Chefs', emoji: '👨‍🍳', tagline: 'Enjoy a more personal dining experience.' },
] as const;

export const SERVICE_UNITS = ['trip', 'day', 'meal', 'quote'] as const;
