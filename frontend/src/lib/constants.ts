/**
 * Static frontend content from the prototype: home category tiles, service
 * categories and the hero. Copy lives here (not inline in components) so
 * designers can edit wording without touching rendering logic.
 */

// Home "what are you booking" tiles (prototype CT).
export const CATEGORY_TILES = [
  { emoji: '🏠', title: 'Stays', sub: 'Apartments, villas & more', href: '/#stays' },
  { emoji: '🚗', title: 'Transport', sub: 'Airport pickup & car hire', href: '/services?cat=0' },
  { emoji: '🛡️', title: 'Security', sub: 'Personal & event security', href: '/services?cat=2' },
  { emoji: '🍽️', title: 'Private Chef', sub: 'Meals & catering', href: '/services?cat=3' },
  { emoji: '✨', title: 'Experiences', sub: 'Tours, events & more', href: '/services' },
  { emoji: '✈️', title: 'Airport Pickup', sub: 'Meet & greet on arrival', href: '/services?cat=0' },
  { emoji: '🔑', title: 'Car Hire', sub: 'With or without driver', href: '/services?cat=1' },
  { emoji: '🏊', title: 'Pool villas', sub: 'Private pool stays', href: '/#stays' },
] as const;

// Service categories (must match the backend SERVICE_CATEGORIES order).
export const SERVICE_CATEGORIES = [
  { name: 'Airport Transfers', emoji: '🚗', tagline: 'Land and get to your stay with less stress.' },
  { name: 'Cars & Drivers', emoji: '🚙', tagline: 'Arrange transport for your time in Lagos.' },
  { name: 'Personal Security', emoji: '🛡️', tagline: 'Vetted providers for your security needs.' },
  { name: 'Private Chefs', emoji: '👨‍🍳', tagline: 'Enjoy a more personal dining experience.' },
] as const;

// Home services band (prototype sv — four highlights linking into /services).
export const SERVICES_BAND = [
  { emoji: '🚗', title: 'Airport pickup', sub: 'Meet & greet on arrival', cat: 0 },
  { emoji: '🚙', title: 'Cars & drivers', sub: 'With or without a driver', cat: 1 },
  { emoji: '🛡️', title: 'Security', sub: 'Vetted protection services', cat: 2 },
  { emoji: '👨‍🍳', title: 'Private chefs', sub: 'In-home dining experiences', cat: 3 },
] as const;

// Amenity → icon mapping for cards and the stay page (prototype D/AMN icons).
export const AMENITY_ICONS: Record<string, string> = {
  'Wi-Fi': 'wifi',
  TV: 'tv',
  'Air conditioning': 'snow',
  Kitchen: 'utensils',
  Parking: 'car',
  'Free Parking': 'car',
  'Power backup': 'zap',
  '24/7 power': 'zap',
  Balcony: 'sun',
  Workspace: 'laptop',
  Pool: 'waves',
  Elevator: 'lift',
  Security: 'shield',
  PS5: 'pad',
  'Washing machine': 'wash',
};

// Prototype hero background (Unsplash) reused for visual parity.
export const HERO_IMAGE =
  'https://images.unsplash.com/photo-1618828665011-0abd973f7bb8?auto=format&fit=crop&w=1600&q=70';

// Area hints for the "Where" field placeholder (prototype search placeholder).
export const WHERE_PLACEHOLDER = 'Lekki, Victoria Island, Ikeja...';
