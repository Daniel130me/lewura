import type { Metadata, Viewport } from 'next';
import { Geist, Newsreader } from 'next/font/google';
import { Footer } from '@/components/footer';
import { Header } from '@/components/header';
import { StructuredData } from '@/components/structured-data';
import { siteConfig } from '@/lib/site';
import './globals.css';

const geist = Geist({ subsets: ['latin'], variable: '--font-geist-sans', display: 'swap' });
const newsreader = Newsreader({ subsets: ['latin'], variable: '--font-newsreader', display: 'swap' });

export const viewport: Viewport = { themeColor: '#6848e8', colorScheme: 'light' };

export const metadata: Metadata = {
  metadataBase: new URL(siteConfig.url),
  title: { default: `${siteConfig.name} — ${siteConfig.tagline}`, template: `%s | ${siteConfig.name}` },
  description: siteConfig.description,
  applicationName: siteConfig.name,
  authors: [{ name: siteConfig.name }],
  creator: siteConfig.name,
  publisher: siteConfig.name,
  alternates: { canonical: '/' },
  openGraph: {
    type: 'website',
    locale: 'en_NG',
    url: '/',
    siteName: siteConfig.name,
    title: `${siteConfig.name} — ${siteConfig.tagline}`,
    description: siteConfig.description,
    images: [{ url: 'https://images.unsplash.com/photo-1618828665011-0abd973f7bb8?auto=format&fit=crop&w=1200&h=630&q=85', width: 1200, height: 630, alt: 'A refined Lewura stay in Lagos' }],
  },
  twitter: { card: 'summary_large_image', title: siteConfig.name, description: siteConfig.description, images: ['https://images.unsplash.com/photo-1618828665011-0abd973f7bb8?auto=format&fit=crop&w=1200&h=630&q=85'] },
  icons: { icon: '/favicon.ico', apple: '/apple-touch-icon.png' },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html className={`${geist.variable} ${newsreader.variable}`} lang="en">
      <body className="min-h-dvh font-sans antialiased">
        <a className="fixed left-4 top-4 z-50 -translate-y-24 rounded-lg bg-ink px-4 py-2 text-sm font-semibold text-white focus:translate-y-0" href="#main-content">Skip to content</a>
        <Header />
        <main id="main-content">{children}</main>
        <Footer />
        <StructuredData value={{ '@context': 'https://schema.org', '@type': 'Organization', name: siteConfig.name, url: siteConfig.url, email: siteConfig.email }} />
      </body>
    </html>
  );
}
