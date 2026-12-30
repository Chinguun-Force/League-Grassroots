import type { Metadata, Viewport } from 'next';
import { Manrope } from 'next/font/google';
import './globals.css';
import { Suspense } from 'react';
import { RegisterSW } from '@/components/RegisterSW';
import { ActivityBeacon } from '@/components/ActivityBeacon';
import { NavProgress } from '@/components/NavProgress';

const manrope = Manrope({ subsets: ['latin', 'cyrillic'], variable: '--font-manrope', display: 'swap' });

export const metadata: Metadata = {
  title: 'Grassroots League · Статистикч',
  description: 'Тэмцээний оноо, статистик бүртгэх апп',
  applicationName: 'Grassroots League',
  appleWebApp: { capable: true, title: 'League', statusBarStyle: 'black-translucent' },
  icons: {
    icon: [
      { url: '/favicon.ico', sizes: 'any' },
      { url: '/favicon-32x32.png', sizes: '32x32', type: 'image/png' },
      { url: '/favicon-16x16.png', sizes: '16x16', type: 'image/png' },
    ],
    apple: { url: '/apple-touch-icon.png', sizes: '180x180' },
  },
};

export const viewport: Viewport = {
  themeColor: '#10294A',
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="mn" className={manrope.variable}>
      <body>
        <Suspense fallback={null}><NavProgress /><ActivityBeacon /></Suspense>
        {children}
        <RegisterSW />
      </body>
    </html>
  );
}
