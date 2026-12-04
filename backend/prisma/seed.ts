/* eslint-disable no-console */
import 'dotenv/config';
import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';
import { SERVICE_CATEGORIES } from '../src/validators/limits.js';

/**
 * Seed: demo host + guest, the 10 prototype stays (same titles, cities,
 * capacities, prices, ratings and photo pool), sample reviews and the 7
 * prototype service providers.
 *
 * All seeded content is illustrative sample data (prices, ratings, reviews),
 * matching the prototype's own "sample listings" disclaimer.
 */

const prisma = new PrismaClient();

// Photo pool from the prototype (SP) — 10 Unsplash images cycled 12 per stay.
const PHOTO_POOL = [
  '1682184805271-11671b7ecf4c',
  '1694057545160-e4b0deffe34a',
  '1692736933760-8a8a9b8c1b6f',
  '1638454668466-e8dbd5462f20',
  '1741764014072-68953e93cd48',
  '1587500892601-9d1ebfaa05be',
  '1738168246881-40f35f8aba0a',
  '1757924461488-ef9ad0670978',
  '1651376589881-0e5a7eb15ae4',
  '1628592102751-ba83b0314276',
];

const photoUrl = (id: string): string =>
  `https://images.unsplash.com/photo-${id}?auto=format&fit=crop&w=1200&q=70`;

const stayPhotos = (stayIndex: number): { url: string }[] =>
  Array.from({ length: 12 }, (_, k) => ({
    url: photoUrl(PHOTO_POOL[(stayIndex + k * 3) % PHOTO_POOL.length]!),
  }));

type StaySeed = {
  title: string;
  city: 'Lekki' | 'Victoria Island' | 'Ikeja';
  propertyType: string;
  bedrooms: number;
  beds: number;
  bathrooms: number;
  maxGuests: number;
  pricePerNight: number;
  rating: number;
  reviewCount: number;
  cautionFee: number;
  weekendPrice: number | null;
  discount: 'NONE' | 'NEW_LISTING' | 'WEEKLY' | 'MONTHLY';
  amenities: string[];
  petsAllowed: boolean;
  address: string;
  description: string;
};

// Prototype S array + derived fields (property type from the title, sample
// addresses/descriptions, caution fees on indices 1/5/9 like the prototype).
const STAYS: StaySeed[] = [
  {
    title: 'Luxury 3-Bedroom Apartment', city: 'Lekki', propertyType: 'Apartment',
    bedrooms: 3, beds: 3, bathrooms: 3, maxGuests: 6, pricePerNight: 85_000,
    rating: 4.9, reviewCount: 127, cautionFee: 0, weekendPrice: 95_000, discount: 'NONE',
    amenities: ['Wi-Fi', 'TV', 'Air conditioning', 'Kitchen', 'Power backup', 'Free Parking', 'Elevator', 'Security'],
    petsAllowed: false,
    address: '12B Admiralty Way, Lekki Phase 1',
    description: 'A bright, fully serviced 3-bedroom apartment in the heart of Lekki Phase 1. Full-power backup, fast Wi-Fi and secure parking, minutes from the leisure spots and restaurants the area is known for.',
  },
  {
    title: 'Modern Penthouse with City View', city: 'Victoria Island', propertyType: 'Penthouse',
    bedrooms: 3, beds: 3, bathrooms: 3, maxGuests: 6, pricePerNight: 120_000,
    rating: 4.8, reviewCount: 96, cautionFee: 50_000, weekendPrice: null, discount: 'WEEKLY',
    amenities: ['Wi-Fi', 'TV', 'Air conditioning', 'Kitchen', 'Pool', 'Workspace', 'Elevator', 'Security'],
    petsAllowed: false,
    address: '8 Adeola Odeku Street, Victoria Island',
    description: 'Top-floor penthouse overlooking the Victoria Island skyline. Floor-to-ceiling windows, a dedicated workspace and concierge security — ideal for business trips that need a bit of breathing room.',
  },
  {
    title: 'Luxury Villa with Private Pool', city: 'Lekki', propertyType: 'Villa',
    bedrooms: 4, beds: 4, bathrooms: 4, maxGuests: 8, pricePerNight: 180_000,
    rating: 4.9, reviewCount: 73, cautionFee: 0, weekendPrice: 200_000, discount: 'MONTHLY',
    amenities: ['Wi-Fi', 'TV', 'Air conditioning', 'Kitchen', 'Pool', 'Free Parking', 'Security', 'Power backup'],
    petsAllowed: true,
    address: '3B Pinnock Beach Estate, Jakande, Lekki',
    description: 'A private pool villa in a gated Lekki estate with four en-suite bedrooms and an open-plan living area. Perfect for families or groups who want space, privacy and a quiet weekend.',
  },
  {
    title: 'Stylish Studio Apartment', city: 'Ikeja', propertyType: 'Studio',
    bedrooms: 1, beds: 1, bathrooms: 1, maxGuests: 2, pricePerNight: 45_000,
    rating: 4.7, reviewCount: 64, cautionFee: 0, weekendPrice: null, discount: 'NEW_LISTING',
    amenities: ['Wi-Fi', 'TV', 'Air conditioning', 'Kitchen', 'Workspace'],
    petsAllowed: false,
    address: '22 Allen Avenue, Ikeja',
    description: 'A compact, well-designed studio on Allen Avenue with everything a solo traveller or couple needs: reliable power, fast Wi-Fi and easy access to Ikeja business and event venues.',
  },
  {
    title: 'Serviced 2-Bedroom Flat', city: 'Lekki', propertyType: 'Apartment',
    bedrooms: 2, beds: 2, bathrooms: 2, maxGuests: 4, pricePerNight: 65_000,
    rating: 4.8, reviewCount: 58, cautionFee: 0, weekendPrice: null, discount: 'NONE',
    amenities: ['Wi-Fi', 'TV', 'Air conditioning', 'Kitchen', 'Washing machine', 'Power backup', 'Security', 'Parking'],
    petsAllowed: true,
    address: '5 Chevron Drive, Lekki',
    description: 'Serviced 2-bedroom flat with daily housekeeping, 24/7 power and a secure estate. Chevron Alternative Route location keeps you close to both Lekki work hubs and the beach side.',
  },
  {
    title: 'Ocean View Apartment', city: 'Victoria Island', propertyType: 'Apartment',
    bedrooms: 2, beds: 2, bathrooms: 2, maxGuests: 4, pricePerNight: 95_000,
    rating: 4.9, reviewCount: 41, cautionFee: 50_000, weekendPrice: 110_000, discount: 'WEEKLY',
    amenities: ['Wi-Fi', 'TV', 'Air conditioning', 'Kitchen', 'Balcony', 'Pool', 'Elevator', 'Security'],
    petsAllowed: false,
    address: '1A Ozumba Mbadiwe Avenue, Victoria Island',
    description: 'Wake up to water views from this 2-bedroom apartment on Ozumba Mbadiwe. Balcony mornings, a pool downstairs and the best of Victoria Island dining a short walk away.',
  },
  {
    title: 'Cosy 1-Bedroom Retreat', city: 'Lekki', propertyType: 'Apartment',
    bedrooms: 1, beds: 1, bathrooms: 1, maxGuests: 2, pricePerNight: 50_000,
    rating: 4.6, reviewCount: 33, cautionFee: 0, weekendPrice: null, discount: 'MONTHLY',
    amenities: ['Wi-Fi', 'TV', 'Air conditioning', 'Kitchen', 'Workspace', 'Washing machine'],
    petsAllowed: true,
    address: '17b Lekki Epe Expressway, Lekki',
    description: 'A calm, plant-filled retreat just off the expressway — thought through for longer visits, with a proper workspace, washing machine and monthly discount already built in.',
  },
  {
    title: 'Executive 2-Bedroom Suite', city: 'Ikeja', propertyType: 'Apartment',
    bedrooms: 2, beds: 2, bathrooms: 2, maxGuests: 4, pricePerNight: 70_000,
    rating: 4.7, reviewCount: 52, cautionFee: 0, weekendPrice: null, discount: 'NONE',
    amenities: ['Wi-Fi', 'TV', 'Air conditioning', 'Kitchen', 'Workspace', 'Free Parking', 'Power backup'],
    petsAllowed: false,
    address: '9 Opebi Road, Ikeja',
    description: 'Executive suite suited to work trips: dedicated desks in both bedrooms, standby inverter and generator, and off-street parking in a secured Opebi building.',
  },
  {
    title: 'Family Townhouse', city: 'Lekki', propertyType: 'Townhouse',
    bedrooms: 4, beds: 3, bathrooms: 3, maxGuests: 8, pricePerNight: 140_000,
    rating: 4.8, reviewCount: 29, cautionFee: 0, weekendPrice: null, discount: 'WEEKLY',
    amenities: ['Wi-Fi', 'TV', 'Air conditioning', 'Kitchen', 'Free Parking', 'Security', 'Balcony', 'Power backup'],
    petsAllowed: true,
    address: '4F Osapa London Layout, Lekki',
    description: 'A four-bedroom townhouse made for families: three beds across two floors, a secure compound for the car, and space for the whole group to eat and relax together.',
  },
  {
    title: 'Skyline Loft', city: 'Victoria Island', propertyType: 'Loft',
    bedrooms: 1, beds: 1, bathrooms: 1, maxGuests: 3, pricePerNight: 78_000,
    rating: 4.8, reviewCount: 37, cautionFee: 50_000, weekendPrice: null, discount: 'NEW_LISTING',
    amenities: ['Wi-Fi', 'TV', 'Air conditioning', 'Kitchen', 'Workspace', 'Elevator', 'Pool', 'Security'],
    petsAllowed: false,
    address: '14 Eko Atlantic Drive, Victoria Island',
    description: 'A dramatic loft with double-height windows over the Eko Atlantic skyline. Great for a design-minded couple or a small group of three who want something memorable.',
  },
];

const REVIEW_POOL = [
  { guestName: 'Amaka O.', rating: 5, comment: 'Exactly as pictured — spotless, and check-in was seamless. Would absolutely book again.' },
  { guestName: 'Tunde A.', rating: 5, comment: 'Great location and the host responded within minutes. Power and Wi-Fi never dipped once.' },
  { guestName: 'Ngozi E.', rating: 4, comment: 'Lovely space overall. A few kitchen utensils were missing but the stay itself was very comfortable.' },
  { guestName: 'Emeka U.', rating: 5, comment: 'Quiet, secure and beautifully finished. The area guide from the host was a nice touch.' },
];

// Prototype PRV providers.
const PROVIDERS = [
  { name: 'Lagos Airport Rides', category: 0, areas: ['Lekki', 'Victoria Island', 'Ikeja'], price: 25_000, unit: 'trip', autoConfirm: true, opens: '05:00', closes: '23:59', days: [0, 1, 2, 3, 4, 5, 6] },
  { name: 'Eko Transfers', category: 0, areas: ['Victoria Island', 'Ikeja'], price: 32_000, unit: 'trip', autoConfirm: false, opens: '06:00', closes: '22:00', days: [1, 2, 3, 4, 5, 6] },
  { name: 'Island Drivers', category: 1, areas: ['Lekki', 'Victoria Island'], price: 30_000, unit: 'day', autoConfirm: false, opens: '07:00', closes: '20:00', days: [0, 1, 2, 3, 4, 5] },
  { name: 'Mainland Car Hire', category: 1, areas: ['Ikeja'], price: 45_000, unit: 'day', autoConfirm: false, opens: '08:00', closes: '19:00', days: [1, 2, 3, 4, 5] },
  { name: 'Lekki Home Chefs', category: 3, areas: ['Lekki'], price: 75_000, unit: 'meal', autoConfirm: false, opens: '10:00', closes: '21:00', days: [0, 1, 2, 3, 4, 5, 6] },
  { name: 'VI Private Dining', category: 3, areas: ['Victoria Island', 'Ikeja'], price: 95_000, unit: 'meal', autoConfirm: false, opens: '11:00', closes: '22:00', days: [2, 3, 4, 5, 6] },
  { name: 'Shield Protection Services', category: 2, areas: ['Lekki', 'Victoria Island', 'Ikeja'], price: null, unit: 'quote', autoConfirm: false, opens: '00:00', closes: '23:59', days: [0, 1, 2, 3, 4, 5, 6] },
];

async function main(): Promise<void> {
  console.log('Seeding demo data…');

  // Idempotent re-seed: wipe demo content (demo users cascade to their
  // listings/bookings), leave real accounts alone.
  await prisma.user.deleteMany({
    where: { email: { in: ['demo.host@lewura.test', 'demo.guest@lewura.test'] } },
  });
  await prisma.provider.deleteMany({});

  const passwordHash = await bcrypt.hash('LewuraDemo123!', 12);

  const host = await prisma.user.create({
    data: {
      email: 'demo.host@lewura.test',
      passwordHash,
      emailVerifiedAt: new Date(),
      firstName: 'Daniel',
      lastName: 'Kosoko',
      country: 'Nigeria',
      phone: '+234 809 000 0000',
      dob: new Date('1995-04-12'),
      ninVerifiedAt: new Date(),
      ninLast3: '890',
    },
  });

  await prisma.user.create({
    data: {
      email: 'demo.guest@lewura.test',
      passwordHash,
      emailVerifiedAt: new Date(),
      firstName: 'Demo',
      lastName: 'Guest',
      country: 'Nigeria',
      phone: '+234 810 000 0000',
      dob: new Date('1998-09-01'),
      // Demo guests arrive pre-verified (Tier 2) so the paid-booking demo
      // works end to end; real guests must pass identity verification.
      ninVerifiedAt: new Date(),
      kycTier: 2,
      kycStatus: 'VERIFIED',
      kycDocType: 'NIN',
      kycDocLast4: '890',
      kycLegalName: 'Demo Guest',
      kycVerifiedAt: new Date(),
    },
  });

  for (let i = 0; i < STAYS.length; i++) {
    const s = STAYS[i]!;
    const listing = await prisma.listing.create({
      data: {
        hostId: host.id,
        type: 'STAY',
        status: 'ACTIVE',
        title: s.title,
        description: s.description,
        city: s.city,
        address: s.address,
        propertyType: s.propertyType,
        bedrooms: s.bedrooms,
        beds: s.beds,
        bathrooms: s.bathrooms,
        maxGuests: s.maxGuests,
        bedroomLock: s.bedrooms > 2,
        amenities: s.amenities,
        petsAllowed: s.petsAllowed,
        smokingAllowed: false,
        partiesAllowed: false,
        kidsAllowed: true,
        additionalRules: 'Check-in from 2:00 pm. Check-out by 11:00 am. Please keep noise down after 10 pm.',
        safetyCamera: false,
        safetyWeapons: false,
        safetyNoise: false,
        photos: stayPhotos(i),
        pricePerNight: s.pricePerNight,
        cautionFee: s.cautionFee,
        weekendPrice: s.weekendPrice,
        discount: s.discount,
        idVerified: true,
        walkthroughVerified: true,
        locationVerified: true,
        verifiedAt: new Date(),
        featured: i < 5, // prototype home shows five featured stays
        rating: s.rating,
        reviewCount: s.reviewCount,
      },
    });

    // A few sample reviews per stay; totals stay the prototype's counts.
    for (const review of REVIEW_POOL) {
      await prisma.review.create({
        data: { listingId: listing.id, ...review },
      });
    }
  }

  for (const p of PROVIDERS) {
    await prisma.provider.create({ data: p });
  }

  console.log(`Seeded ${STAYS.length} stays, ${REVIEW_POOL.length * STAYS.length} reviews, ${PROVIDERS.length} providers.`);
  console.log(`Demo host: demo.host@lewura.test / LewuraDemo123!`);
  console.log(`Demo guest: demo.guest@lewura.test / LewuraDemo123!`);
  console.log(`Service categories registered: ${SERVICE_CATEGORIES.map((c) => c.name).join(', ')}`);
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
