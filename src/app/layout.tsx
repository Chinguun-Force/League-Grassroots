import type { Metadata, Viewport } from 'next';
import { Manrope } from 'next/font/google';
import './globals.css';
import { RegisterSW } from '@/components/RegisterSW';

const manrope = Manrope({ subsets: ['latin', 'cyrillic'], variable: '--font-manrope', display: 'swap' });

export const metadata: Metadata = {
  title: 'Grassroots League · Статистикч',
  description: 'Тэмцээний оноо, статистик бүртгэх апп',
  applicationName: 'Grassroots League',
  appleWebApp: { capable: true, title: 'League', statusBarStyle: 'black-translucent' },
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
        {children}
        <RegisterSW />
      </body>
    </html>
  );
}
