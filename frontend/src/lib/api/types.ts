export interface ApiUser {
  id: string;
  email: string;
  role?: string;
  first_name?: string | null;
  last_name?: string | null;
  user_metadata?: Record<string, unknown>;
  app_metadata?: Record<string, unknown>;
}

export interface ApiSession {
  access_token: string;
  refresh_token?: string;
  expires_at?: number;
  expires_in?: number;
  user: ApiUser;
}

export interface ListingSummary {
  id: string;
  title: string;
  city: string;
  propertyType: string;
  bedrooms: number;
  beds: number;
  bathrooms: number;
  maxGuests: number;
  petsAllowed: boolean;
  amenities: string[];
  pricePerNight: number;
  cautionFee?: number;
  weekendPrice?: number | null;
  weekendPct?: number | null;
  discount?: string;
  rating: number;
  reviewCount: number;
  featured: boolean;
  cover: string | null;
  host?: { name?: string | null; verified?: boolean };
}

export interface ListingReview {
  id: string;
  guestName: string;
  rating: number;
  comment: string | null;
  createdAt: string;
}

export interface ListingDetail extends ListingSummary {
  type: string;
  description: string;
  areaAddress: string | null;
  bedroomLock: boolean;
  smokingAllowed: boolean;
  partiesAllowed: boolean;
  kidsAllowed: boolean;
  quietFrom: string | null;
  quietTo: string | null;
  additionalRules: string | null;
  safetyCamera: boolean;
  safetyWeapons: boolean;
  safetyNoise: boolean;
}

export interface ListingDetailResponse {
  listing: ListingDetail;
  photos: string[];
  reviews: ListingReview[];
  bookedRanges: Array<{ checkIn: string | null; checkOut: string | null }>;
  viewerHasBooking: boolean;
}

export interface Provider {
  id: string;
  name: string;
  category: number;
  categoryName: string;
  categoryEmoji: string;
  areas: string[];
  price: number | null;
  unit: string;
  autoConfirm: boolean;
  opens: string;
  closes: string;
}

export interface Booking {
  id: string;
  code: string;
  kind: string;
  status: string;
  checkIn: string | null;
  checkOut: string | null;
  nights: number | null;
  adults: number;
  children: number;
  pets: number;
  totalAmount: number;
  createdAt: string;
  listing?: { id: string; title: string; city: string; cover?: string | null } | null;
  provider?: { id: string; name: string; category: number; unit: string } | null;
  payment?: { reference: string; method: string; status: string } | null;
  paymentReference?: string | null;
  escrowState?: string | null;
  guest?: { firstName?: string | null; lastName?: string | null; email?: string };
}

export interface HostOverview {
  listings: { draft: number; pending: number; active: number; rejected: number; suspended: number };
  paidBookings: number;
  earningsTotal: number;
  heldAmount: number;
  paidOutAmount: number;
  upcomingCheckIns: number;
}

export interface HostListing {
  id: string;
  title: string;
  city: string;
  status: string;
  pricePerNight: number;
  discount: string;
  rating: number;
  reviewCount: number;
  cover: string | null;
  photoCount: number;
  idVerified: boolean;
  walkthroughVerified: boolean;
  locationVerified: boolean;
  createdAt: string;
}

export interface ApiErrorPayload {
  error?: string;
  error_code?: string;
  code?: string;
  message?: string;
  msg?: string;
  details?: unknown;
}
