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
