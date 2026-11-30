/* eslint-disable no-console */
import { prisma } from '../src/lib/prisma.js';

/** Inspect current bookings/listings state (diagnostic). */
async function main() {
  const bookings = await prisma.booking.findMany({
    select: {
      code: true, kind: true, status: true, checkIn: true, checkOut: true,
      totalAmount: true, guest: { select: { email: true } },
      listing: { select: { title: true } }, provider: { select: { name: true } },
    },
    orderBy: { createdAt: 'desc' },
    take: 20,
  });
  console.log('bookings:', bookings.length);
  for (const b of bookings) {
    console.log(
      ` ${b.code} ${b.kind} ${b.status} ${b.checkIn?.toISOString().slice(0, 10)}→${b.checkOut?.toISOString().slice(0, 10)} ` +
      `₦${b.totalAmount} guest=${b.guest.email} stay=${b.listing?.title ?? '-'} prov=${b.provider?.name ?? '-'}`,
    );
  }
  const paidCount = await prisma.booking.count({ where: { status: 'PAID' } });
  console.log('PAID count:', paidCount);

  // --clean: remove leftover smoke/debug test users (cascades bookings).
  if (process.argv.includes('--clean')) {
    const gone = await prisma.user.deleteMany({
      where: { OR: [{ email: { startsWith: 'smoke-' } }, { email: { startsWith: 'dbg-' } }] },
    });
    console.log('removed test users:', gone.count);
  }
  await prisma.$disconnect();
}
main().catch((e) => { console.error(e); process.exit(1); });
