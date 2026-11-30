import type { Metadata } from 'next';
import { Plus_Jakarta_Sans } from 'next/font/google';
import './globals.css';
import { SessionProvider, ToastProvider } from '@/lib/session';
import Header from '@/components/header';
import Footer from '@/components/footer';
import Reveal from '@/components/reveal';

// Same family the prototype loads from Google Fonts (400–800).
const jakarta = Plus_Jakarta_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700', '800'],
  variable: '--font-jakarta',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'Lewura — More than a place to stay',
  description:
    'Discover verified stays and book trusted services for your time in Lagos — all in one place.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={jakarta.variable}>
      <body>
        <SessionProvider>
          <ToastProvider>
            <Reveal />
            <Header />
            <main>{children}</main>
            <Footer />
          </ToastProvider>
        </SessionProvider>
      </body>
    </html>
  );
}
