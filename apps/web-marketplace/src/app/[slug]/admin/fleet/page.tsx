import React from 'react';
import { TruckerAdminConsole } from '../../../../components/TruckerAdminConsole';

export default async function TenantFleetAdminPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  return <TruckerAdminConsole tenantSlug={slug} />;
}
