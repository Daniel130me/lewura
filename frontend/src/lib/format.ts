/**
 * Formatting helpers, ported from the prototype (mon/fd/nts) so displayed
 * amounts and dates match the approved design exactly.
 */

/** ₦12,345 — whole-naira amounts, rounded like the prototype. */
export const mon = (n: number): string => `₦${Math.round(n).toLocaleString()}`;

export const isoToday = (): string => new Date().toISOString().slice(0, 10);

export const addDaysIso = (iso: string, days: number): string => {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
};

/** Nights between two ISO dates (check-in inclusive, check-out exclusive). */
export const nightsBetween = (checkIn: string, checkOut: string): number => {
  const a = new Date(`${checkIn}T00:00:00Z`).getTime();
  const b = new Date(`${checkOut}T00:00:00Z`).getTime();
  return Math.round((b - a) / 86_400_000);
};

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** "14 Dec 2026" — prototype date style. */
export const fd = (iso: string | null | undefined): string => {
  if (!iso) return '';
  const d = new Date(`${iso.slice(0, 10)}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) return '';
  return `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
};

/** "d@gmail.com" -> "d***@gmail.com" — prototype mask for the code step. */
export const mask = (email: string): string => {
  const [local = '', domain = ''] = email.split('@');
  return `${local.slice(0, 1)}***@${domain}`;
};

export const firstNameOf = (user: { firstName?: string | null; email?: string | null }): string =>
  (user.firstName?.trim() || user.email?.split('@')[0] || 'there');

/** Human text for discount kinds (mirrors the backend rules). */
export const DISCOUNT_LABEL: Record<string, string> = {
  NEW_LISTING: '20% New Listing Offer',
  WEEKLY: '8% weekly discount',
  MONTHLY: '15% monthly discount',
};
