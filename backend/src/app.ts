import cookieParser from 'cookie-parser';
import cors from 'cors';
import express from 'express';
import rateLimit from 'express-rate-limit';
import helmet from 'helmet';
import { env } from './config/env.js';
import { attachUser } from './middleware/auth.js';
import { errorHandler, notFound } from './middleware/error.js';
import { authRoutes } from './routes/auth.routes.js';
import { bookingsRoutes } from './routes/bookings.routes.js';
import { chatRoutes } from './routes/chat.routes.js';
import { healthRoutes } from './routes/health.routes.js';
import { hostRoutes } from './routes/host.routes.js';
import { listingsRoutes } from './routes/listings.routes.js';
import { providersRoutes } from './routes/providers.routes.js';
import { uploadsRoutes } from './routes/uploads.routes.js';
import { wishlistRoutes } from './routes/wishlist.routes.js';
import { webhookRoutes } from './routes/webhooks.routes.js';
import { agentsRoutes } from './routes/agents.routes.js';
import { adminRoutes } from './routes/admin.routes.js';
import { kycRoutes } from './routes/kyc.routes.js';
import { filesRoutes, onboardRoutes, protoAuthRoutes, syncRoutes } from './routes/proto-sync.routes.js';

/**
 * Express app assembly. Kept separate from server.ts (bootstrap) so tests
 * can import the app without opening a port.
 */
export function createApp(): express.Express {
  const app = express();

  app.set('trust proxy', 1); // correct client IPs behind one proxy hop
  app.use(helmet());
  app.use(cors({ origin: env.FRONTEND_ORIGIN, credentials: true }));
  app.use(express.json({ limit: '3mb' })); // sync payloads carry shrunk dataURL photos
  app.use(cookieParser());

  // Global burst protection; auth endpoints have their own stricter limits.
  app.use(
    rateLimit({
      windowMs: 15 * 60 * 1000,
      // production budget; development/test get headroom for e2e suites
      limit: env.NODE_ENV === 'production' ? 300 : 3000,
      standardHeaders: 'draft-7',
      legacyHeaders: false,
    }),
  );

  // Resolve the session cookie (if any) for every request.
  app.use(attachUser);

  app.use(healthRoutes);
  app.use(authRoutes);
  // Prototype client routers must mount BEFORE the legacy routers below:
  // those apply router-level requireAuth (cookie session) which would
  // otherwise swallow these Bearer-authenticated paths.
  app.use(webhookRoutes);
  app.use(protoAuthRoutes);
  app.use(onboardRoutes);
  app.use(syncRoutes);
  // Agent programme + admin console: mount before the legacy cookie-gated
  // routers — those apply router-level requireAuth to every path that
  // reaches them, which would 401 the public agent endpoints.
  app.use(agentsRoutes);
  app.use(adminRoutes);
  app.use(kycRoutes);
  app.use(filesRoutes);
  app.use(listingsRoutes);
  app.use(providersRoutes);
  app.use(bookingsRoutes);
  app.use(chatRoutes);
  app.use(hostRoutes);
  app.use(uploadsRoutes);
  app.use(wishlistRoutes);

  app.use(notFound);
  app.use(errorHandler);
  return app;
}
