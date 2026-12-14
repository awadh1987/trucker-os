import type { Metadata } from 'next';
import { PortalLoginView } from '@/components/PortalLoginView';

export const metadata: Metadata = {
  title: 'Sign In — Shipper, Trucker, Fleet & Admin Portals | Trucker OS',
  description:
    'Sign in to Trucker OS via password or passwordless WhatsApp OTP, track shipments instantly, or access white-label tenant portals.',
  alternates: { canonical: 'https://trucker-ye.online/login' },
};

export default function LoginPage() {
  return <PortalLoginView />;
}