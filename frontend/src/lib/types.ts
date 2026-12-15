export type ListingSummary = {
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
  cautionFee: number;
  weekendPrice: number | null;
  weekendPct?: number | null;
  discount: "NONE" | "NEW_LISTING" | "WEEKLY" | "MONTHLY";
  rating: number | null;
  reviewCount: number;
  featured: boolean;
  cover: string | null;
  host: { name: string | null; verified: boolean };
};

export type ListingDetail = ListingSummary & {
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
};

export type Review = {
  id: string;
  guestName: string;
  rating: number;
  comment: string | null;
  createdAt: string;
};

export type ListingResponse = {
  listing: ListingDetail;
  photos: string[];
  reviews: Review[];
  bookedRanges: Array<{ checkIn: string; checkOut: string }>;
  viewerHasBooking: boolean;
};

export type Provider = {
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
};

export type User = {
  id: string;
  email: string;
  firstName: string | null;
  lastName: string | null;
  country: string | null;
  phone: string | null;
  dob: string | null;
  ninLast3: string | null;
  ninVerified: boolean;
  emailVerified: boolean;
  hasPassword: boolean;
  createdAt: string;
};

export type BookingSummary = {
  id: string;
  code: string;
  kind: "STAY" | "SERVICE";
  status: string;
  checkIn: string | null;
  checkOut: string | null;
  scheduledDate: string | null;
  scheduledTime: string | null;
  totalAmount: number;
  createdAt: string;
  listing: {
    id: string;
    title: string;
    city: string;
    propertyType: string;
    cover: string | null;
  } | null;
  provider: { id: string; name: string; category: number; unit: string } | null;
};

export type HostOverview = {
  listings: Record<
    "draft" | "pending" | "active" | "rejected" | "suspended",
    number
  >;
  paidBookings: number;
  earningsTotal: number;
  heldAmount: number;
  paidOutAmount: number;
  upcomingCheckIns: number;
};

export type ApiErrorBody = {
  error?: string;
  message?: string;
  details?: string[];
};
