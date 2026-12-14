/**
 * Trucker OS (trucker-ye.online) — Role-Scoped Portal Visibility Guard
 *
 * Ensures `/platform-admin` and `/super-admin` are NEVER surfaced in public navigation,
 * footers, portal switchers, or command palettes for unauthenticated visitors or
 * non-admin roles (SHIPPER, CARRIER, DRIVER, BROKER, HYBRID).
 */

import type { UserSession } from '@trucker-os/shared-contracts';

export function isSuperAdminUser(user: UserSession | null | undefined): boolean {
  return Boolean(user && user.role === 'SUPER_ADMIN');
}

export function isPlatformAdminUser(user: UserSession | null | undefined): boolean {
  return Boolean(user && (user.role === 'PLATFORM_OPS' || user.role === 'SUPER_ADMIN'));
}

export function isShipperOrgAdmin(user: UserSession | null | undefined): boolean {
  if (!user) return false;
  if (isPlatformAdminUser(user)) return true;
  if (user.role === 'SHIPPER_ADMIN' || user.role === 'BROKER_AGENT') return true;
  return Boolean(
    user.tenant_type === 'HYBRID' &&
      (user.role === 'CARRIER_ADMIN' || user.available_roles?.includes('SHIPPER'))
  );
}

export function isTruckOrgAdmin(user: UserSession | null | undefined): boolean {
  if (!user) return false;
  if (isPlatformAdminUser(user)) return true;
  if (user.role === 'CARRIER_ADMIN') return true;
  return Boolean(
    user.tenant_type === 'HYBRID' &&
      (user.role === 'SHIPPER_ADMIN' || user.available_roles?.includes('CARRIER'))
  );
}

export function canSeePortalPath(path: string, user: UserSession | null | undefined): boolean {
  if (path === '/super-admin') return isSuperAdminUser(user);
  if (path === '/platform-admin') return isPlatformAdminUser(user);
  if (path === '/shipper-admin') return isShipperOrgAdmin(user);
  if (path === '/truck-admin') return isTruckOrgAdmin(user);
  return true;
}
