import { prisma } from '/home/z/my-project/backend/src/lib/prisma.js';

/** Removes browser/API test data (test users cascade to their listings,
    bookings, wishlist rows, bank and provider-app records). */
const testUsers = await prisma.user.findMany({
  where: { email: { contains: '@lewura.test' } },
  select: { id: true, email: true },
});
const keep = ['demo.host@lewura.test', 'demo.guest@lewura.test', 'demo.admin@lewura.test'];
const ids = testUsers.filter((u) => !keep.includes(u.email)).map((u) => u.id);
const listings = await prisma.listing.findMany({
  where: { syncedFromProto: true },
  select: { id: true, hostId: true, title: true },
});
const dropL = listings.filter((l) => ids.includes(l.hostId) || /Test|Wizard|JPEG|E2E/i.test(l.title));
for (const l of dropL) await prisma.listing.delete({ where: { id: l.id } });
for (const id of ids) await prisma.user.delete({ where: { id } });
const left = await prisma.listing.count({ where: { syncedFromProto: true } });
console.log(`deleted ${dropL.length} test listings, ${ids.length} test users; synced listings left: ${left}`);
await prisma.$disconnect();
