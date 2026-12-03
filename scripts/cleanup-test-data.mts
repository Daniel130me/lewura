import { prisma } from '/home/z/my-project/backend/src/lib/prisma.js';

/** Removes browser/API test data (test users cascade to their listings,
    bookings, wishlist rows, bank and provider-app records). */
const testUsers = await prisma.user.findMany({
  where: { email: { contains: '@lewura.test' } },
  select: { id: true, email: true },
});
const keep = ['demo.host@lewura.test', 'demo.guest@lewura.test', 'demo.admin@lewura.test', 'demo.agent@lewura.test'];
const ids = testUsers.filter((u) => !keep.includes(u.email)).map((u) => u.id);
const listings = await prisma.listing.findMany({
  where: { syncedFromProto: true },
  select: { id: true, hostId: true, title: true },
});
const dropL = listings.filter((l) => ids.includes(l.hostId) || /Test|Wizard|JPEG|E2E/i.test(l.title));
for (const l of dropL) await prisma.listing.delete({ where: { id: l.id } });
for (const id of ids) await prisma.user.delete({ where: { id } });
// demo-account test bookings: paid stays recorded by e2e flows (agent-tagged
// or orphaned by the listing deletions above)
const demoIds = (await prisma.user.findMany({
  where: { email: { in: keep } },
  select: { id: true },
})).map((u) => u.id);
const droppedListings = dropL.map((l) => l.id);
const stale = await prisma.booking.findMany({
  where: {
    guestId: { in: demoIds },
    kind: 'STAY',
    OR: [{ listingId: { in: droppedListings } }, { listingId: null, agentCode: { not: null } }],
  },
  select: { id: true },
});
for (const b of stale) await prisma.booking.delete({ where: { id: b.id } });
console.log(`removed ${stale.length} stale demo bookings`);
const left = await prisma.listing.count({ where: { syncedFromProto: true } });
console.log(`deleted ${dropL.length} test listings, ${ids.length} test users; synced listings left: ${left}`);;
  // Purge demo.guest accumulated e2e bookings so journeys stay repeatable.
  const demoGuest = await prisma.user.findUnique({ where: { email: 'demo.guest@lewura.test' }, select: { id: true } });
  if (demoGuest) {
    const gb = await prisma.booking.deleteMany({ where: { guestId: demoGuest.id } });
    const gp = await prisma.protoBooking.deleteMany({ where: { userId: demoGuest.id } });
    console.log('Purged demo.guest bookings: ' + gb.count + ' real, ' + gp.count + ' proto');
  }
await prisma.$disconnect();
