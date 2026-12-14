import {
  MASTER_GEO_HUBS,
  estimateCorridorRoadKm as sharedEstimateCorridorRoadKm,
  findHubByCode,
  findHubBySlugOrCode,
  type LogisticsHub,
} from '@trucker-os/shared-contracts';

/**
 * Pure client-safe re-export of the unified 104-hub Yemen (all 22 governorates)
 * & 6-country GCC master geo-registry from `@trucker-os/shared-contracts`.
 */
export const YEMEN_GCC_HUBS: readonly LogisticsHub[] = MASTER_GEO_HUBS;

export function findClientHub(code?: string): LogisticsHub | undefined {
  return findHubByCode(code) ?? findHubBySlugOrCode(code);
}

export function estimateCorridorRoadKm(
  originCode: string,
  destinationCode: string,
  waypointCode?: string
): number {
  return sharedEstimateCorridorRoadKm(originCode, destinationCode, waypointCode);
}
