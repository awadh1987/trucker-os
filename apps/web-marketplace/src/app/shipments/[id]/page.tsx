import React from 'react';
import type { Metadata } from 'next';
import { LiveOperationControlView } from '../../../components/LiveOperationControlView';

interface ShipmentDetailPageProps {
  params: Promise<{ id: string }>;
}

export async function generateMetadata({ params }: ShipmentDetailPageProps): Promise<Metadata> {
  const { id } = await params;
  return {
    title: `Operation Control ${id} | Trucker OS (trucker-ye.online)`,
    description:
      'Unified freight operation console with live GPS telemetry, geofence detention timer, eBOL/ePOD studio, and balanced US GAAP ledger.',
  };
}

export default async function ShipmentOperationPage({ params }: ShipmentDetailPageProps) {
  const { id } = await params;
  return <LiveOperationControlView identifier={decodeURIComponent(id)} mode="operation" />;
}
