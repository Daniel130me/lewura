import type { NextConfig } from 'next';

const API_URL = process.env.API_URL ?? 'http://localhost:4000';

const nextConfig: NextConfig = {
  async rewrites() {
    // Same-origin API proxy: the browser calls /api/* on the Next origin and
    // Next forwards to the Express backend. This keeps the httpOnly session
    // cookie same-origin (no CORS / credentials setup) and hides the API
    // origin from the client bundle. In production, point API_URL at the
    // API deployment (same domain behind a reverse proxy also works).
    return [{ source: '/api/:path*', destination: `${API_URL}/api/:path*` }];
  },
};

export default nextConfig;
