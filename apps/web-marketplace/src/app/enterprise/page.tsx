import type { Metadata } from 'next';
import { EnterpriseLanding } from '@/components/EnterpriseLanding';

export const metadata: Metadata = {
  title: 'White-Label & Enterprise Partners | Trucker OS (trucker-ye.online)',
  description:
    'Deploy white-label freight marketplaces, hybrid dual-role 3PL portals, PostGIS corridor APIs, and US GAAP multi-currency escrow infrastructure for Yemen & GCC.',
  alternates: { canonical: 'https://trucker-ye.online/enterprise' },
  openGraph: {
    title: 'White-Label & Enterprise Partners — Trucker OS',
    description:
      'Multi-tenant TMS, WMS, AI dispatch agents, and US GAAP escrow ledger for 3PLs, ports, and enterprise shippers.',
    url: 'https://trucker-ye.online/enterprise',
  },
};

export default function EnterprisePage() {
  return <EnterpriseLanding />;
}
