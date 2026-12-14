import type { MetadataRoute } from 'next';
import { getListings } from '@/lib/api';
import { siteConfig } from '@/lib/site';

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const listings = await getListings('?limit=50&sort=newest').then((result) => result.items).catch(() => []);
  const staticPages = ['', '/stays', '/services', '/about', '/terms', '/privacy'];
  return [
    ...staticPages.map((path) => ({ url: `${siteConfig.url}${path}`, lastModified: new Date(), changeFrequency: path === '' ? 'daily' as const : 'weekly' as const, priority: path === '' ? 1 : 0.7 })),
    ...listings.map((listing) => ({ url: `${siteConfig.url}/stays/${listing.id}`, lastModified: new Date(), changeFrequency: 'weekly' as const, priority: 0.8 })),
  ];
}
