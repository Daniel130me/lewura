import type { MetadataRoute } from 'next';
import { siteConfig } from '@/lib/site';

export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: '*', allow: ['/', '/stays/', '/services', '/about'], disallow: ['/api/', '/internal/', '/login', '/signup', '/checkout', '/trips', '/payment-return', '/wishlist', '/inbox', '/profile', '/host', '/agent', '/admin'] },
    sitemap: `${siteConfig.url}/sitemap.xml`,
    host: siteConfig.url,
  };
}
