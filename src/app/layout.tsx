import type { Metadata, Viewport } from 'next';
import { Kode_Mono, Martian_Mono } from 'next/font/google';
import { SiteHeader } from '@/components/SiteHeader';
import './globals.css';

/* Kode Mono: wordmark, titles, numbers. Martian Mono: labels and data. Self-hosted by next/font. */
const kode = Kode_Mono({ subsets: ['latin'], variable: '--font-kode', display: 'swap' });
const martian = Martian_Mono({ subsets: ['latin'], variable: '--font-martian', display: 'swap' });

export const metadata: Metadata = {
  title: 'yearbit — your 2026 on GitHub, printed',
  description: 'Type a GitHub username and get a dithered poster of your 2026 in code. Download it as a PNG.',
};

export const viewport: Viewport = {
  themeColor: '#0F1310',
};

export default function RootLayout({ children }: LayoutProps<'/'>) {
  return (
    <html lang="en" className={`${kode.variable} ${martian.variable}`}>
      <body>
        <SiteHeader />
        {children}
      </body>
    </html>
  );
}
