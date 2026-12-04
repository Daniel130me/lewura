/**
 * Platform-only guest↔host chat for paid stay bookings.
 *
 * Product rules enforced here:
 *  - A thread exists ONLY for a PAID booking — created through
 *    POST /api/chat/threads with the booking code, after payment succeeds.
 *  - Host identity and contact details (name, phone, email) are revealed
 *    through thread payloads only, and only to the two participants.
 *    Nothing here exposes contact data publicly.
 *  - Real-time delivery: GET /threads/:id/stream is an SSE feed; the token
 *    is accepted from ?tok= because EventSource cannot set headers.
 */
import { Router, Request, Response } from 'express';
import rateLimit from 'express-rate-limit';
import { prisma } from '../lib/prisma.js';
import { verifySession } from '../lib/auth.js';
import { ApiError } from '../middleware/error.js';

const chatRoutes = Router();

const limiter = (limit: number) =>
  rateLimit({ windowMs: 15 * 60 * 1000, limit, standardHeaders: 'draft-7', legacyHeaders: false });
const writeLimiter = limiter(240);

const VIEW = {
  id: true,
  email: true,
  firstName: true,
  lastName: true,
  phone: true,
  kycVerifiedAt: true,
} as const;

type Contact = { name: string; phone: string | null; email: string; verified: boolean };

type ThreadRow = {
  id: string;
  bookingId: string;
  listingId: string | null;
  hostId: string;
  guestId: string;
};

type BookingRow = { code: string; status: string; checkIn: Date | null; checkOut: Date | null };

type ListingRow = { id: string; title: string; city: string } | null;

type LastRow = { body: string; createdAt: Date } | null;

type ChatUser = {
  id: string;
  email: string;
  firstName: string | null;
  lastName: string | null;
  phone: string | null;
  kycVerifiedAt: Date | null;
};

const displayName = (u: { firstName: string | null; lastName: string | null; email: string }) =>
  [u.firstName, u.lastName].filter(Boolean).join(' ') || u.email;

const contactOf = (u: ChatUser): Contact => ({
  name: displayName(u),
  phone: u.phone,
  email: u.email,
  verified: !!u.kycVerifiedAt,
});

function userIdOf(req: Request): string | null {
  const h = req.headers.authorization;
  const token = (h && h.startsWith('Bearer ') ? h.slice(7) : '') || String(req.query.tok || '');
  if (!token) return null;
  const payload = verifySession(token);
  return payload ? payload.sub : null;
}

async function loadThreadUser(threadId: string, req: Request) {
  const userId = userIdOf(req);
  if (!userId) throw new ApiError(401, 'UNAUTHENTICATED', 'Sign in to continue');
  const thread = await prisma.chatThread.findUnique({
    where: { id: threadId },
    include: {
      booking: { select: { code: true, status: true, checkIn: true, checkOut: true } },
    },
  });
  if (!thread) throw new ApiError(404, 'NOT_FOUND', 'Conversation not found');
  if (thread.guestId !== userId && thread.hostId !== userId) {
    throw new ApiError(403, 'FORBIDDEN', 'This conversation is private to its booking');
  }
  const role = thread.guestId === userId ? ('guest' as const) : ('host' as const);
  const counterpartId = role === 'guest' ? thread.hostId : thread.guestId;
  const counterpart = await prisma.user.findUnique({ where: { id: counterpartId }, select: VIEW });
  if (!counterpart) throw new ApiError(404, 'NOT_FOUND', 'Conversation participant missing');
  return { thread, role, counterpart, userId };
}

const LISTING_SELECT = { id: true, title: true, city: true } as const;

const shapeThread = (
  t: ThreadRow,
  booking: BookingRow,
  listing: ListingRow,
  counterpart: ChatUser,
  role: 'guest' | 'host',
  lastMessage?: LastRow,
) => ({
  id: t.id,
  bookingCode: booking.code,
  bookingStatus: booking.status,
  checkIn: booking.checkIn,
  checkOut: booking.checkOut,
  listing,
  role,
  // Contact details are revealed here — and only here — because the
  // underlying booking is paid. Guests see the host, hosts see the guest.
  contact: contactOf(counterpart),
  counterpartRole: role === 'guest' ? 'host' : 'guest',
  lastMessage: lastMessage ? { body: lastMessage.body, at: lastMessage.createdAt } : null,
});

// Create (or fetch) the chat thread for a paid booking, by booking code.
chatRoutes.post('/api/chat/threads', writeLimiter, async (req: Request, res: Response, next) => {
  try {
    const userId = userIdOf(req);
    if (!userId) throw new ApiError(401, 'UNAUTHENTICATED', 'Sign in to continue');
    const code = String((req.body as { code?: string })?.code || '').trim().toUpperCase();
    if (!/^LWR?-[A-Z0-9]{4,10}$/.test(code)) { // LW- = server bookings; LWR- = legacy local ids
      throw new ApiError(422, 'BAD_CODE', 'A valid booking code is required');
    }
    const booking = await prisma.booking.findUnique({
      where: { code },
      include: { listing: { select: { id: true, hostId: true } } },
    });
    if (!booking) throw new ApiError(404, 'NOT_FOUND', 'Booking not found');
    if (booking.kind !== 'STAY' || !booking.listingId || !booking.listing) {
      throw new ApiError(422, 'NOT_A_STAY', 'Chat is available for stay bookings only');
    }
    // THE gate: host identity, contact details and messaging unlock only
    // after the booking is paid.
    if (booking.status !== 'PAID') {
      throw new ApiError(403, 'BOOKING_NOT_PAID', 'Chat unlocks after your booking is paid');
    }
    if (booking.guestId !== userId && booking.listing.hostId !== userId) {
      throw new ApiError(403, 'FORBIDDEN', 'This booking is not yours');
    }
    const thread = await prisma.chatThread.upsert({
      where: { bookingId: booking.id },
      update: {},
      create: {
        bookingId: booking.id,
        listingId: booking.listingId,
        hostId: booking.listing.hostId,
        guestId: booking.guestId,
      },
    });
    const p = await loadThreadUser(thread.id, req);
    const listing = await prisma.listing.findUnique({
      where: { id: thread.listingId! },
      select: LISTING_SELECT,
    });
    res.status(201).json({
      ok: true,
      thread: shapeThread(thread, p.thread.booking, listing, p.counterpart, p.role),
    });
  } catch (e) {
    next(e);
  }
});

// All of my conversations (guest side and host side).
chatRoutes.get('/api/chat/threads', async (req: Request, res: Response, next) => {
  try {
    const userId = userIdOf(req);
    if (!userId) throw new ApiError(401, 'UNAUTHENTICATED', 'Sign in to continue');
    const threads = await prisma.chatThread.findMany({
      where: { OR: [{ guestId: userId }, { hostId: userId }] },
      include: {
        booking: { select: { code: true, status: true, checkIn: true, checkOut: true } },
        messages: { orderBy: { createdAt: 'desc' }, take: 1 },
      },
      orderBy: { updatedAt: 'desc' },
      take: 100,
    });
    const shaped = await Promise.all(
      threads.map(async (t) => {
        const [counterpart, listing] = await Promise.all([
          prisma.user.findUnique({
            where: { id: t.guestId === userId ? t.hostId : t.guestId },
            select: VIEW,
          }),
          t.listingId
            ? prisma.listing.findUnique({ where: { id: t.listingId }, select: LISTING_SELECT })
            : Promise.resolve(null),
        ]);
        return shapeThread(
          t,
          t.booking,
          listing,
          counterpart as ChatUser,
          t.guestId === userId ? 'guest' : 'host',
          t.messages[0] || null,
        );
      }),
    );
    res.json({ ok: true, threads: shaped });
  } catch (e) {
    next(e);
  }
});

// One conversation: details, counterpart contact, message history.
chatRoutes.get('/api/chat/threads/:id', async (req: Request, res: Response, next) => {
  try {
    const p = await loadThreadUser(String(req.params.id), req);
    const [messages, listing] = await Promise.all([
      prisma.chatMessage.findMany({
        where: { threadId: p.thread.id },
        orderBy: { createdAt: 'asc' },
        take: 200,
      }),
      p.thread.listingId
        ? prisma.listing.findUnique({ where: { id: p.thread.listingId }, select: LISTING_SELECT })
        : Promise.resolve(null),
    ]);
    res.json({
      ok: true,
      thread: shapeThread(p.thread, p.thread.booking, listing, p.counterpart, p.role),
      me: { id: p.userId, role: p.role },
      messages: messages.map((m) => ({
        id: m.id,
        mine: m.senderId === p.userId,
        body: m.body,
        at: m.createdAt,
      })),
    });
  } catch (e) {
    next(e);
  }
});

// Send a message. Only the two participants of a paid booking can post.
chatRoutes.post(
  '/api/chat/threads/:id/messages',
  writeLimiter,
  async (req: Request, res: Response, next) => {
    try {
      const p = await loadThreadUser(String(req.params.id), req);
      const body = String((req.body as { body?: string })?.body || '').trim();
      if (!body) throw new ApiError(422, 'EMPTY_MESSAGE', 'Write a message first');
      if (body.length > 2000) throw new ApiError(422, 'TOO_LONG', 'Keep messages under 2000 characters');
      const m = await prisma.chatMessage.create({
        data: { threadId: p.thread.id, senderId: p.userId, body },
      });
      await prisma.chatThread.update({ where: { id: p.thread.id }, data: { updatedAt: new Date() } });
      res
        .status(201)
        .json({ ok: true, message: { id: m.id, mine: true, body: m.body, at: m.createdAt } });
    } catch (e) {
      next(e);
    }
  },
);

// Real-time feed (Server-Sent Events). Polls the DB for new messages so the
// prototype needs no extra infrastructure; reconnects are native.
chatRoutes.get('/api/chat/threads/:id/stream', async (req: Request, res: Response) => {
  let p: Awaited<ReturnType<typeof loadThreadUser>>;
  try {
    p = await loadThreadUser(String(req.params.id), req);
  } catch (e) {
    const status = e instanceof ApiError ? e.status : 401;
    res.status(status).json({ ok: false, error: 'STREAM_UNAVAILABLE' });
    return;
  }
  res.writeHead(200, {
    'content-type': 'text/event-stream',
    'cache-control': 'no-cache, no-transform',
    connection: 'keep-alive',
    'x-accel-buffering': 'no',
  });
  res.write('retry: 2000\n\n');
  let cursor = new Date(0);
  let closed = false;
  const send = (obj: unknown) => {
    if (!closed) res.write(`data: ${JSON.stringify(obj)}\n\n`);
  };
  req.on('close', () => {
    closed = true;
  });
  send({ ok: true, role: p.role });
  const tick = async () => {
    if (closed) return;
    try {
      const fresh = await prisma.chatMessage.findMany({
        where: { threadId: p.thread.id, createdAt: { gt: cursor } },
        orderBy: { createdAt: 'asc' },
        take: 50,
      });
      for (const m of fresh) {
        cursor = m.createdAt;
        send({
          ok: true,
          message: { id: m.id, mine: m.senderId === p.userId, body: m.body, at: m.createdAt },
        });
      }
    } catch {
      // transient DB error — keep the stream open, next tick retries
    }
    if (!closed) setTimeout(tick, 1500);
  };
  tick();
  const beat = setInterval(() => {
    if (closed) {
      clearInterval(beat);
      return;
    }
    res.write(': ping\n\n');
  }, 15000);
  req.on('close', () => clearInterval(beat));
});

export { chatRoutes };
