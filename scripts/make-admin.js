/* Upsert the demo admin the e2e suite bootstraps KYC with.
 * Run: node /home/z/my-project/scripts/make-admin.js  (from backend/ for deps)
 */
const { PrismaClient } = require('/home/z/my-project/backend/node_modules/@prisma/client');
const bcrypt = require('/home/z/my-project/backend/node_modules/bcryptjs');
const prisma = new PrismaClient();

(async () => {
  const email = 'demo.admin@lewura.test';
  const passwordHash = await bcrypt.hash('LewuraDemo123!', 10);
  const admin = await prisma.user.upsert({
    where: { email },
    update: { role: 'admin', kycTier: 2 },
    create: { email, passwordHash, role: 'admin', kycTier: 2, emailVerifiedAt: new Date() },
  });
  console.log('admin ready:', admin.id);

  // The e2e suite logs in as this agent and expects the LW-A-DEMO profile.
  const agentEmail = 'demo.agent@lewura.test';
  const agentUser = await prisma.user.upsert({
    where: { email: agentEmail },
    update: { kycTier: 2 },
    create: { email: agentEmail, passwordHash: await bcrypt.hash('LewuraDemo123!', 10), kycTier: 2, emailVerifiedAt: new Date() },
  });
  const profile = await prisma.agentProfile.upsert({
    where: { userId: agentUser.id },
    update: { code: 'LW-A-DEMO', status: 'ACTIVE' },
    create: { userId: agentUser.id, code: 'LW-A-DEMO', status: 'ACTIVE' },
  });
  console.log('agent ready:', profile.code);

  await prisma.$disconnect();
})().catch((e) => { console.error(e.message); process.exit(1); });
