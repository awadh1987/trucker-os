import type { Metadata } from 'next';
import { ForTruckersLanding } from '@/components/ForTruckersLanding';

export const metadata: Metadata = {
  title: 'For Truckers & Fleets | Trucker OS (trucker-ye.online)',
  description:
    'Register commercial trucks, broadcast 1-tap availability, bid on escrow-backed loads, and unlock 40% fuel advances + 2.5% QuickPay across Yemen and GCC corridors.',
  alternates: { canonical: 'https://trucker-ye.online/for-truckers' },
  openGraph: {
    title: 'For Truckers & Fleets — Trucker OS',
    description:
      'Keep every axle loaded across Yemen & GCC with escrow protection, 40% fuel advance, and offline ePOD settlement.',
    url: 'https://trucker-ye.online/for-truckers',
  },
};

export default function ForTruckersPage() {
  return <ForTruckersLanding />;
}
