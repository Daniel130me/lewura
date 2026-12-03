import crypto from 'node:crypto';
import 'dotenv/config';
import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

/**
 * Demo live listings so the agent programme has a catalogue to promote.
 * Idempotent: listings carry the SEED: address marker and are skipped once present.
 * Run: npx tsx scripts/seed-listings.ts
 */
const prisma = new PrismaClient();

const LISTINGS = [
  {
    title: 'Bright 2-Bed with Lagoon Views',
    city: 'Lekki',
    address: 'SEED: 1 Lagoon View Close, Lekki Phase 1',
    propertyType: 'Apartment',
    bedrooms: 2, beds: 3, bathrooms: 2, maxGuests: 4,
    pricePerNight: 85000, cautionFee: 50000,
    description: 'Sun-drenched two-bedroom apartment overlooking the lagoon, a short drive from Lekki Phase 1 shops and restaurants. Full kitchen, dedicated workspace and 24/7 backup power make it as easy to work as to unwind.',
    amenities: ['Wi-Fi', 'Air conditioning', 'Kitchen', 'Power backup', 'Balcony', 'Security'],
    rating: 4.8, reviewCount: 24, featured: true,
  },
  {
    title: 'Executive Penthouse in the Sky',
    city: 'Victoria Island',
    address: 'SEED: 12 Adeola Odeku Street, Victoria Island',
    propertyType: 'Penthouse',
    bedrooms: 3, beds: 4, bathrooms: 3, maxGuests: 6,
    pricePerNight: 240000, cautionFee: 150000,
    description: 'Top-floor penthouse with skyline views, a private lounge and concierge-style check-in. Ideal for executive stays, with elevator access, secured parking and a chef-ready kitchen.',
    amenities: ['Wi-Fi', 'Air conditioning', 'Kitchen', 'Parking', 'Elevator', 'TV'],
    rating: 4.9, reviewCount: 17, featured: true,
  },
  {
    title: 'Cozy Studio Close to the Airport',
    city: 'Ikeja',
    address: 'SEED: 7 Awolowo Way, Ikeja',
    propertyType: 'Studio',
    bedrooms: 1, beds: 1, bathrooms: 1, maxGuests: 2,
    pricePerNight: 45000, cautionFee: 25000,
    description: 'Compact, quiet studio ten minutes from the airport — perfect for early flights and short layovers. Fast Wi-Fi, power backup and a 24-hour check-in desk downstairs.',
    amenities: ['Wi-Fi', 'Air conditioning', 'Kitchen', 'Power backup', 'TV'],
    rating: 4.6, reviewCount: 31, featured: false,
  },
  {
    title: 'Serene 3-Bed with Pool Access',
    city: 'Ikoyi',
    address: 'SEED: 4 Banana Island Ring Road, Ikoyi',
    propertyType: 'Apartment',
    bedrooms: 3, beds: 4, bathrooms: 3, maxGuests: 6,
    pricePerNight: 150000, cautionFee: 100000,
    description: 'Calm three-bedroom apartment inside a gated estate with shared pool and gym. Tree-lined streets, steady power and generous space for families or two couples travelling together.',
    amenities: ['Wi-Fi', 'Air conditioning', 'Kitchen', 'Pool', 'Security', 'Washing machine'],
    rating: 4.7, reviewCount: 12, featured: false,
  },
  {
    title: 'Smart Loft for Remote Workers',
    city: 'Yaba',
    address: 'SEED: 2 Herbert Macaulay Way, Yaba',
    propertyType: 'Loft',
    bedrooms: 1, beds: 1, bathrooms: 1, maxGuests: 2,
    pricePerNight: 65000, cautionFee: 30000,
    description: 'Converted loft minutes from the Yaba tech cluster, with a proper desk, fibre internet and a coffee station that means business. Weekly discounts for month-long stays.',
    amenities: ['Wi-Fi', 'Air conditioning', 'Kitchen', 'Workspace', 'Power backup'],
    rating: 4.7, reviewCount: 19, featured: false,
  },
  {
    title: 'Family Villa with Garden',
    city: 'Ajah',
    address: 'SEED: 9 Friends Colony, Ajah',
    propertyType: 'Villa',
    bedrooms: 4, beds: 5, bathrooms: 4, maxGuests: 8,
    pricePerNight: 110000, cautionFee: 75000,
    description: 'Four-bedroom villa with a fenced garden, kids-friendly living room and covered parking. A quiet base for families exploring the Lekki-Ajah corridor and its beaches.',
    amenities: ['Wi-Fi', 'Air conditioning', 'Kitchen', 'Parking', 'Security', 'TV'],
    rating: 4.5, reviewCount: 8, featured: false,
  },
  {
    title: 'Seaside Flat at Elegushi',
    city: 'Lekki',
    address: 'SEED: 3 Elegushi Beach Road, Lekki',
    propertyType: 'Apartment',
    bedrooms: 2, beds: 2, bathrooms: 2, maxGuests: 4,
    pricePerNight: 95000, cautionFee: 50000,
    description: 'Walk to Elegushi beach from this breezy second-floor flat. Outdoor shower for after the waves, balcony for sunset, and a kitchen sized for proper group dinners.',
    amenities: ['Wi-Fi', 'Air conditioning', 'Kitchen', 'Balcony', 'PS5', 'TV'],
    rating: 4.6, reviewCount: 22, featured: false,
  },
  {
    title: 'Townhouse Near the Crescents',
    city: 'Victoria Island',
    address: 'SEED: 21 Ozumba Mbadiwe Avenue, Victoria Island',
    propertyType: 'Townhouse',
    bedrooms: 3, beds: 3, bathrooms: 3, maxGuests: 5,
    pricePerNight: 175000, cautionFee: 100000,
    description: 'Three-storey townhouse off Ozumba Mbadiwe with private parking and a rooftop terrace. Business districts, restaurants and the waterfront are all within a five-minute drive.',
    amenities: ['Wi-Fi', 'Air conditioning', 'Kitchen', 'Parking', 'Security', 'Workspace'],
    rating: 4.8, reviewCount: 15, featured: false,
  },
];

async function main(): Promise<void> {
  const passwordHash = await bcrypt.hash('LewuraDemo123!', 12);
  const host = await prisma.user.upsert({
    where: { email: 'demo.host@lewura.test' },
    update: {},
    create: {
      email: 'demo.host@lewura.test',
      firstName: 'Chidi',
      lastName: 'Bello',
      passwordHash,
      role: 'user',
      emailVerifiedAt: new Date(),
      ninVerifiedAt: new Date(),
    },
  });
  // The demo host is Tier 2 with an approved payout account so escrow
  // releases can pay out in the demo.
  await prisma.user.update({
    where: { id: host.id },
    data: { kycTier: 2, kycStatus: 'VERIFIED', kycDocType: 'DRIVERS_LICENSE', kycDocLast4: '7G2K', kycLegalName: 'Chidi Bello', kycVerifiedAt: new Date() },
  });
  const hostKycHash = crypto.createHash('sha256').update('lewura-static-dev-pepper' + 'LAG-88290-11').digest('hex');
  const hostKyc = await prisma.kycSubmission.findFirst({ where: { userId: host.id, status: 'APPROVED' }, select: { id: true } });
  if (!hostKyc) {
    await prisma.kycSubmission.create({
      data: {
        userId: host.id,
        docType: 'DRIVERS_LICENSE',
        docNumberHash: hostKycHash,
        docLast4: '7G2K',
        legalName: 'Chidi Bello',
        status: 'APPROVED',
        apiResult: { provider: 'dev-simulator', match: true, score: 100, checkedAt: new Date().toISOString(), manualFallback: false, details: 'Seeded demo identity' },
        reviewedAt: new Date(),
      },
    });
  }
  const hostBank = await prisma.bankAccount.findFirst({ where: { userId: host.id, status: 'APPROVED', isPublished: true }, select: { id: true } });
  if (!hostBank) {
    await prisma.bankAccount.create({
      data: { userId: host.id, bankName: 'GTBank', accountNumber: '0123456789', accountName: 'Chidi Bello', status: 'APPROVED', isPublished: true, reviewedAt: new Date() },
    });
  }
  // Coordinates for the client map (GEO) — keep in sync with the client.
  const GEO: Record<string, [number, number]> = {
    Lekki: [6.4478, 3.4723],
    'Victoria Island': [6.4281, 3.4219],
    Ikeja: [6.6018, 3.3515],
    Ikoyi: [6.457, 3.4316],
    Yaba: [6.5095, 3.3711],
    Ajah: [6.4667, 3.5667],
  };
  // Proto document so signed-in browsers merge these listings deterministically.
  const protoFor = (l: (typeof LISTINGS)[number]) => ({
    s: [l.title, l.city, l.bedrooms, l.beds, l.maxGuests, l.pricePerNight, 0, 0, Math.abs(l.title.length * 17) % 360, ''],
    x: {
      type: l.propertyType, beds: l.beds, amen: l.amenities.slice(0, 8),
      rules: ['No parties', 'No smoking'], desc: l.description, addr: l.address.replace('SEED: ', ''),
      geo: GEO[l.city] || [6.45, 3.47], pol: 'flex',
      host: { name: 'Chidi Bello', verified: true }, vs: 'verified', reason: '',
      checks: { auth: 1, walk: 1, loc: 1 }, evid: [],
      media: { n: 3, ok: true, names: [] }, owner: 'server', hist: [], blocks: [],
      from: new Date().toISOString().slice(0, 10), wkPct: ['Executive Penthouse in the Sky', 'Seaside Flat at Elegushi'].includes(l.title) ? 15 : 0,
    },
  });
  for (const l of LISTINGS) {
    await prisma.listing.updateMany({ where: { address: l.address }, data: { protoJson: protoFor(l) as object, syncedFromProto: true } });
  }

  // Weekend surcharge on two seeded listings (host-set percentage).
  await prisma.listing.updateMany({
    where: { title: { in: ['Executive Penthouse in the Sky', 'Seaside Flat at Elegushi'] } },
    data: { weekendPct: 15 },
  });
  const marker = await prisma.listing.count({ where: { address: { startsWith: 'SEED:' } } });
  if (marker >= LISTINGS.length) {
    console.log(`Demo listings already present: ${marker}`);
    await prisma.$disconnect();
    return;
  }
  for (const l of LISTINGS) {
    const dupe = await prisma.listing.findFirst({ where: { address: l.address }, select: { id: true } });
    if (dupe) continue;
    await prisma.listing.create({
      data: {
        ...l,
        hostId: host.id,
        type: 'STAY',
        status: 'ACTIVE',
        petsAllowed: false,
        smokingAllowed: false,
        partiesAllowed: false,
        photos: [],
        protoJson: protoFor(l) as object,
        syncedFromProto: true,
        policyKind: 'flex',
        idVerified: true,
        walkthroughVerified: true,
        locationVerified: true,
        verifiedAt: new Date(),
      },
    });
  }
  const total = await prisma.listing.count({ where: { status: 'ACTIVE' } });
  console.log(`Demo live listings ready: ${total} (${LISTINGS.length} seeded)`);
  await prisma.$disconnect();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
