import React from 'react';
import type { Metadata } from 'next';
import { LiveOperationControlView } from '../../../components/LiveOperationControlView';

interface TrackTokenPageProps {
  params: Promise<{ token: string }>;
}

export async function generateMetadata({ params }: TrackTokenPageProps): Promise<Metadata> {
  const { token } = await params;
  return {
    title: `Live Shipment Tracking ${token} | Trucker OS (trucker-ye.online)`,
    description:
      'Zero-login live Yemen & GCC corridor GPS tracking, 0.5-mile geofence status, ePOD evidence, and ETA.',
  };
}

export default async function TrackTokenPage({ params }: TrackTokenPageProps) {
  const { token } = await params;
  return <LiveOperationControlView identifier={decodeURIComponent(token)} mode="public" />;
}
