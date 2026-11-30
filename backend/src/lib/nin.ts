import { env } from '../config/env.js';
import { sha256Hex } from './auth.js';

/**
 * NIN (National Identity Number) handling.
 *
 * SIMULATED IMPLEMENTATION (flagged): no NIMC API is connected. Following
 * the prototype, a NIN is accepted after a format check (11 digits) and
 * marked "verified against NIMC" immediately.
 *
 * Security posture: the raw NIN is NEVER stored. We keep
 *  - a SHA-256 hash mixed with NIN_PEPPER (integrity / duplicate checks), and
 *  - the last 3 digits (support display, e.g. "••• 890").
 * The pepper lives only in the server environment, so a leaked database
 * column alone cannot be reversed to the raw numbers.
 */

export const NIN_LENGTH = 11;

export function isValidNinFormat(nin: string): boolean {
  return new RegExp(`^\\d{${NIN_LENGTH}}$`).test(nin);
}

export function ninHash(nin: string): string {
  return sha256Hex(nin, env.NIN_PEPPER);
}

export function ninLast3(nin: string): string {
  return nin.slice(-3);
}
