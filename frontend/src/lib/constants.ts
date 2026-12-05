export const BRAND = {
  name: "Lewura",
  tagline: "Arrive well. Stay beautifully.",
};

export const CITIES = ["Lekki", "Victoria Island", "Ikeja"] as const;

export const PROPERTY_TYPES = [
  "Apartment",
  "Penthouse",
  "Villa",
  "Studio",
  "Townhouse",
  "Loft",
] as const;

export const AMENITIES = [
  "Wi-Fi",
  "TV",
  "Air conditioning",
  "Kitchen",
  "Parking",
  "Power backup",
  "Balcony",
  "Workspace",
  "Pool",
  "Elevator",
  "Security",
  "24/7 power",
  "PS5",
  "Free Parking",
  "Washing machine",
] as const;

export const UTILITY_BILL_TYPES = [
  "NEPA/EKEDC Bill",
  "LAWMA Bill",
  "DSTV Bill",
  "Water Board Bill",
] as const;

export const SERVICE_CATEGORIES = [
  { name: "Airport Transfers", emoji: "🚗", description: "Get from the airport to your stay with less stress." },
  { name: "Cars & Drivers", emoji: "🚙", description: "Arrange transport for your time in Lagos." },
  { name: "Personal Security", emoji: "🛡️", description: "Find providers for your security needs." },
  { name: "Private Chefs", emoji: "👨‍🍳", description: "Enjoy a more personal dining experience." },
] as const;

export const FALLBACK_LISTING_IMAGE =
  "https://images.unsplash.com/photo-1618828665011-0abd973f7bb8?auto=format&fit=crop&w=1200&q=80";
