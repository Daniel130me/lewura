/**
 * Pricing engine — ported from the prototype checkout so amounts match the
 * approved design exactly:
 *
 *   subtotal           = nightly rate × nights
 *                        (Fri/Sat nights use listing.weekendPrice when set)
 *   discount           = listing.discount, applied to the subtotal:
 *                        NEW_LISTING 20% while the guest has < 3 PAID
 *                        bookings on this listing; WEEKLY 8% for ≥ 7 nights;
 *                        MONTHLY 15% for ≥ 28 nights
 *   cleaning fee       = ₦10,000 (non-refundable)
 *   guest service fee  = 5% × (subtotal after discount + cleaning fee)
 *   add-ons            = fixed catalogue (airport transfer, private chef)
 *   add-on service fee = 5% × add-ons subtotal
 *   caution fee        = refundable, stored per listing, held separately
 *   total              = non-refundable total + caution fee
 *
 * NOTE (flagged divergence): the prototype stored discount metadata on the
 * listing but never applied it inside its quote(). Here the advertised
 * discount is actually applied so the stay page and the checkout agree.
 * Everything else is a 1:1 port.
 */

export const FEE = {
  cleaning: 10_000, // ₦, non-refundable
  guestServicePct: 0.05,
  addOnServicePct: 0.05,
} as const;

export const DISCOUNT_RULES = {
  NEW_LISTING: { pct: 0.2, label: 'New Listing Offer', minNights: 1, maxPaidBookings: 3 },
  WEEKLY: { pct: 0.08, label: 'Weekly discount', minNights: 7 },
  MONTHLY: { pct: 0.15, label: 'Monthly discount', minNights: 28 },
} as const;

export const BOOKING_LIMITS = {
  maxNights: 365,
  maxGuests: 20,
  maxPets: 5,
} as const;

export type DiscountKind = 'NONE' | 'NEW_LISTING' | 'WEEKLY' | 'MONTHLY';

export type AddOn = { id: string; name: string; price: number; unit: string; instant: boolean };

// Fixed add-on catalogue (prototype: AD). `instant` add-ons confirm
// immediately; the rest are requests the provider confirms separately.
export const ADDONS: AddOn[] = [
  { id: 'airport-transfer', name: 'Airport transfer', price: 25_000, unit: 'trip', instant: true },
  { id: 'private-chef', name: 'Private chef', price: 75_000, unit: 'meal', instant: false },
];

export type QuoteStayInput = {
  pricePerNight: number;
  weekendPrice: number | null;
  /** Host-set weekend surcharge percent (Fri/Sat/Sun). Used when
   *  weekendPrice is not set — the host chooses a % instead of an amount. */
  weekendPct?: number | null;
  cautionFee: number;
  discount: DiscountKind;
  addOnIds: string[];
  /** Number of PAID bookings this guest already has on this listing. */
  guestPaidBookingsOnListing: number;
};

export type Quote = {
  nights: number;
  rate: number;
  weekendNights: number;
  subtotal: number;
  discountLabel: string | null;
  discountPct: number;
  discountAmount: number;
  cleaningFee: number;
  guestServiceFee: number;
  addOns: AddOn[];
  addOnsSubtotal: number;
  addOnServiceFee: number;
  cautionFee: number;
  nonRefundableTotal: number;
  total: number;
};

const MS_DAY = 86_400_000;

/**
 * Weekend nights are Friday and Saturday (Airbnb convention). Dates are
 * handled as UTC calendar days end to end (the API accepts "YYYY-MM-DD"),
 * so the weekday check runs on the UTC date — a documented simplification.
 */
const isWeekendNight = (nightStart: Date): boolean => {
  const day = nightStart.getUTCDay();
  return day === 5 || day === 6;
};

function resolveDiscount(
  discount: DiscountKind,
  nights: number,
  guestPaidBookingsOnListing: number,
): { pct: number; label: string | null } {
  const pctLabel = (pct: number) => `${Math.round(pct * 100)}%`;

  if (discount === 'NEW_LISTING') {
    const rule = DISCOUNT_RULES.NEW_LISTING;
    if (guestPaidBookingsOnListing < rule.maxPaidBookings) {
      return { pct: rule.pct, label: `${rule.label} (${pctLabel(rule.pct)})` };
    }
    return { pct: 0, label: null };
  }
  if (discount === 'WEEKLY' && nights >= DISCOUNT_RULES.WEEKLY.minNights) {
    const rule = DISCOUNT_RULES.WEEKLY;
    return { pct: rule.pct, label: `${rule.label} (${pctLabel(rule.pct)})` };
  }
  if (discount === 'MONTHLY' && nights >= DISCOUNT_RULES.MONTHLY.minNights) {
    const rule = DISCOUNT_RULES.MONTHLY;
    return { pct: rule.pct, label: `${rule.label} (${pctLabel(rule.pct)})` };
  }
  return { pct: 0, label: null };
}

/**
 * Pure pricing function — no I/O, no Prisma. The booking route walks the
 * real calendar dates (check-in inclusive, check-out exclusive) and passes
 * them in as the list of per-night dates.
 */
export function quoteStay(
  input: QuoteStayInput,
  nightDates: Date[],
): Quote {
  const nights = nightDates.length;
  const { pricePerNight, weekendPrice, weekendPct } = input;
  const pct = weekendPct != null && weekendPct > 0 ? weekendPct : 0;
  // Effective weekend rate: absolute price wins for legacy listings, the
  // percentage surcharge applies otherwise.
  const weekendRate = weekendPrice ?? (pct > 0 ? Math.round((pricePerNight * (100 + pct)) / 100) : null);

  let weekendNights = 0;
  let subtotal = 0;
  for (const night of nightDates) {
    if (weekendRate != null && isWeekendNight(night)) {
      subtotal += weekendRate;
      weekendNights++;
    } else {
      subtotal += pricePerNight;
    }
  }

  const discountInfo = resolveDiscount(input.discount, nights, input.guestPaidBookingsOnListing);
  const discountAmount = Math.round(subtotal * discountInfo.pct);
  const cleaningFee = FEE.cleaning;
  const guestServiceFee = Math.round((subtotal - discountAmount + cleaningFee) * FEE.guestServicePct);

  const addOns = ADDONS.filter((a) => input.addOnIds.includes(a.id));
  const addOnsSubtotal = addOns.reduce((sum, a) => sum + a.price, 0);
  const addOnServiceFee = Math.round(addOnsSubtotal * FEE.addOnServicePct);

  const nonRefundableTotal =
    subtotal - discountAmount + cleaningFee + guestServiceFee + addOnsSubtotal + addOnServiceFee;

  return {
    nights,
    rate: pricePerNight,
    weekendNights,
    subtotal,
    discountLabel: discountInfo.label,
    discountPct: discountInfo.pct,
    discountAmount,
    cleaningFee,
    guestServiceFee,
    addOns,
    addOnsSubtotal,
    addOnServiceFee,
    cautionFee: input.cautionFee,
    nonRefundableTotal,
    total: nonRefundableTotal + input.cautionFee,
  };
}
