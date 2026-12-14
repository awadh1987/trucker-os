import type { Metadata } from 'next';
import './globals.css';
import { TruckerProvider } from '../context/TruckerContext';

export const metadata: Metadata = {
  metadataBase: new URL('https://trucker-ye.online'),
  title: {
    default: 'Trucker OS | تراكر أُو إس — منصة الشحن والنقل لليمن والخليج',
    template: '%s | Trucker OS',
  },
  description:
    'منصة الشحن والنقل الذكية لليمن والخليج (صنعاء، عدن، الحديدة، تعز، الوديعة، الرياض، جدة). تتبع حي للشاحنات، ضمان مالي، وتسوية بـ 4 عملات.',
  applicationName: 'Trucker OS',
  openGraph: {
    type: 'website',
    siteName: 'Trucker OS | تراكر أُو إس',
    title: 'Trucker OS | تراكر أُو إس — منصة الشحن والنقل لليمن والخليج',
    description:
      'انقل بضائعك أو سجّل شاحنتك عبر اليمن والخليج بتتبع حي وضمان مالي وتسعير بالدولار والريال السعودي واليمني (عدن وصنعاء).',
    url: 'https://trucker-ye.online',
    locale: 'ar_YE',
    alternateLocale: ['en_US'],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Trucker OS | تراكر أُو إس — Yemen & GCC Freight OS',
    description: 'Live GPS Truck & Load Marketplace across Yemen & the GCC with Milestone Escrow.',
  },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ar" dir="rtl" data-theme="dark">
      <body>
        <TruckerProvider>{children}</TruckerProvider>
      </body>
    </html>
  );
}