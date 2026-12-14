import React from 'react';
import { ShipperAdminConsole } from '../../../../components/ShipperAdminConsole';

export default async function TenantShipperAdminPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  return <ShipperAdminConsole tenantSlug={slug} />;
}
