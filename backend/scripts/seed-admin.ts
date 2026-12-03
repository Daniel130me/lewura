import crypto from 'node:crypto';
import { prisma } from '../src/lib/prisma.js';
import { hashPassword } from '../src/lib/auth.js';

/**
 * Ensures the demo admin account exists (admin review console at #/admin).
 * Password matches the other demo accounts so it is easy to test.
 */
async function main() {
  const email = 'demo.admin@lewura.test';
  const passwordHash = await hashPassword('LewuraDemo123!');
  await prisma.user.upsert({
    where: { email },
    update: { role: 'admin', emailVerifiedAt: new Date(), passwordHash },
    create: {
      email,
      passwordHash,
      role: 'admin',
      emailVerifiedAt: new Date(),
      firstName: 'Demo',
      lastName: 'Admin',
    },
  });
  // Demo guest — used by the e2e suites and the referral-link journey.
  // Tier 2 (KYC approved) so the demo booking flow works out of the box.
  const guest = await prisma.user.upsert({
    where: { email: 'demo.guest@lewura.test' },
    update: { emailVerifiedAt: new Date(), passwordHash, kycTier: 2, kycStatus: 'VERIFIED' },
    create: {
      email: 'demo.guest@lewura.test',
      passwordHash,
      role: 'user',
      emailVerifiedAt: new Date(),
      firstName: 'Tola',
      lastName: 'Ade',
      kycTier: 2,
      kycStatus: 'VERIFIED',
    },
  });
  const guestNinHash = crypto.createHash('sha256').update('lewura-static-dev-pepper' + '22112211221').digest('hex');
  const guestKyc = await prisma.kycSubmission.findFirst({ where: { userId: guest.id, status: 'APPROVED' }, select: { id: true } });
  if (!guestKyc) {
    await prisma.kycSubmission.create({
      data: {
        userId: guest.id,
        docType: 'NIN',
        docNumberHash: guestNinHash,
        docLast4: '1221',
        legalName: 'Tola Ade',
        status: 'APPROVED',
        apiResult: { provider: 'dev-simulator', match: true, score: 100, checkedAt: new Date().toISOString(), manualFallback: false, details: 'Seeded demo identity' },
        reviewedBy: null,
        reviewedAt: new Date(),
      },
    });
    await prisma.user.update({
      where: { id: guest.id },
      data: { kycDocType: 'NIN', kycDocLast4: '1221', kycLegalName: 'Tola Ade', kycVerifiedAt: new Date() },
    });
  }
  // Make sure the older demo accounts are verified + non-admin.
  await prisma.user.updateMany({
    where: { email: { in: ['demo.host@lewura.test', 'demo.guest@lewura.test'] }, emailVerifiedAt: null },
    data: { emailVerifiedAt: new Date() },
  });
  console.log('Demo admin ready: demo.admin@lewura.test / LewuraDemo123!');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());
