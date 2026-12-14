import type { Metadata } from 'next';
import { RegistrationWizard } from '@/components/RegistrationWizard';

export const metadata: Metadata = {
  title: 'Register Account — Trucker, Fleet, Shipper & Hybrid 3PL | Trucker OS',
  description:
    'Create a bilingual Trucker OS account as an Owner-Operator, Fleet Carrier, Shipper/Trader, or Dual-Role HYBRID 3PL Partner across Yemen & GCC.',
  alternates: { canonical: 'https://trucker-ye.online/register' },
};

export default function RegisterPage() {
  return <RegistrationWizard />;
}
