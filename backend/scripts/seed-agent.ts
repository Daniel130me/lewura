import crypto from 'node:crypto';
import 'dotenv/config';
import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';

/**
 * Demo agent for the preview: demo.agent@lewura.test / LewuraDemo123!
 * Code LW-A-DEMO, promoting the first two live listings.
 */
const prisma = new PrismaClient();

async function main(): Promise<void> {
  const passwordHash = await bcrypt.hash('LewuraDemo123!', 12);
  const user = await prisma.user.upsert({
    where: { email: 'demo.agent@lewura.test' },
    update: {},
    create: {
      email: 'demo.agent@lewura.test',
      firstName: 'Amaka',
      lastName: 'Obi',
      passwordHash,
      role: 'user',
      emailVerifiedAt: new Date(),
    },
  });
  // The demo agent is Tier 2 (KYC approved) so promoting works out of the box.
  await prisma.user.update({
    where: { id: user.id },
    data: { kycTier: 2, kycStatus: 'VERIFIED', kycDocType: 'NIN', kycDocLast4: '8901', kycLegalName: 'Amaka Obi', kycVerifiedAt: new Date() },
  });
  const agentNinHash = crypto.createHash('sha256').update('lewura-static-dev-pepper' + '12345678901').digest('hex');
  const agentKyc = await prisma.kycSubmission.findFirst({ where: { userId: user.id, status: 'APPROVED' }, select: { id: true } });
  if (!agentKyc) {
    await prisma.kycSubmission.create({
      data: {
        userId: user.id,
        docType: 'NIN',
        docNumberHash: agentNinHash,
        docLast4: '8901',
        legalName: 'Amaka Obi',
        status: 'APPROVED',
        apiResult: { provider: 'dev-simulator', match: true, score: 100, checkedAt: new Date().toISOString(), manualFallback: false, details: 'Seeded demo identity' },
        reviewedAt: new Date(),
      },
    });
  }
  const profile = await prisma.agentProfile.upsert({
    where: { userId: user.id },
    update: { code: 'LW-A-DEMO' },
    create: { userId: user.id, code: 'LW-A-DEMO' },
  });
  const listings = await prisma.listing.findMany({
    where: { status: 'ACTIVE' },
    select: { id: true },
    take: 2,
  });
  for (const l of listings) {
    await prisma.agentListing.upsert({
      where: { agentId_listingId: { agentId: profile.id, listingId: l.id } },
      update: {},
      create: { agentId: profile.id, listingId: l.id },
    });
  }
  await prisma.platformSettings.upsert({ where: { id: 'global' }, update: {}, create: { id: 'global' } });
  console.log(`Demo agent ready: demo.agent@lewura.test / LewuraDemo123! (code ${profile.code}, promoting ${listings.length} listings)`);
  await prisma.$disconnect();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
