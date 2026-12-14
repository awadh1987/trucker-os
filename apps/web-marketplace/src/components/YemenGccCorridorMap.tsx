'use client';

import React, { useMemo, useState } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  CheckCircle2,
  Compass,
  ExternalLink,
  MapPin,
  Navigation,
  ShieldAlert,
  Truck,
} from 'lucide-react';
import {
  HUB_CATEGORY_LABELS,
  MAP_ZOOM_PRESETS,
  MASTER_GEO_HUBS,
  resolveOptimalBorderHubs,
  type LogisticsHub,
  type MapZoomPreset,
  type TelemetryHealthStatus,
  type TelemetryPingRecord,
  type TruckUnitSummary,
} from '@trucker-os/shared-contracts';
import { useTrucker } from '../context/TruckerContext';

interface YemenGccCorridorMapProps {
  originHub?: LogisticsHub | null;
  destinationHub?: LogisticsHub | null;
  selectedHubCode?: string;
  latestPing?: TelemetryPingRecord | null;
  pings?: TelemetryPingRecord[];
  geofenceState?: string;
  healthStatus?: TelemetryHealthStatus;
  trucks?: TruckUnitSummary[];
  compact?: boolean;
  initialZoomPreset?: MapZoomPreset;
  onSelectHub?: (hub: LogisticsHub) => void;
}

const MAP_W = 880;
const MAP_H = 520;

// Calibrated Arabian Peninsula landmass outline covering Red Sea, Gulf of Aden,
// Arabian Sea, Oman, UAE, Qatar, Bahrain, Kuwait, and Northern Saudi Arabia
const PENINSULA_COAST_COORDS: [number, number][] = [
  [29.5, 34.9],
  [28.0, 35.1],
  [26.2, 36.4],
  [24.1, 38.0],
  [21.5, 39.1],
  [19.2, 41.0],
  [16.8, 42.6],
  [14.8, 42.9],
  [12.7, 43.4],
  [12.7, 45.0],
  [13.8, 47.4],
  [14.6, 49.3],
  [15.6, 52.1],
  [17.0, 54.1],
  [18.2, 56.5],
  [20.4, 58.8],
  [22.6, 59.6],
  [23.7, 58.4],
  [24.6, 56.6],
  [26.2, 56.2],
  [25.2, 55.2],
  [24.1, 52.6],
  [24.6, 51.4],
  [26.1, 51.5],
  [25.2, 50.8],
  [26.5, 50.1],
  [28.5, 48.5],
  [29.6, 48.0],
  [30.1, 47.5],
  [30.9, 41.0],
  [29.5, 34.9],
];

// Socotra Archipelago simplified outline (12.5°N, 53.9°E)
const SOCOTRA_ISLAND_COORDS: [number, number][] = [
  [12.55, 53.35],
  [12.72, 53.85],
  [12.66, 54.5],
  [12.38, 54.25],
  [12.34, 53.6],
];

// Extended Yemen (22 governorates) & 6-country GCC trunk freight network
const BACKBONE_CORRIDORS: [string, string][] = [
  // Yemen Domestic Spine & Branches
  ['YE-ADE', 'YE-LJH'],
  ['YE-LJH', 'YE-TAI'],
  ['YE-LJH', 'YE-DHL'],
  ['YE-DHL', 'YE-IBB'],
  ['YE-TAI', 'YE-IBB'],
  ['YE-IBB', 'YE-DHM'],
  ['YE-DHM', 'YE-SAH'],
  ['YE-HOD', 'YE-SAH'],
  ['YE-HOD', 'YE-MHW'],
  ['YE-HOD', 'YE-RYM'],
  ['YE-HOD', 'YE-HJJ'],
  ['YE-HJJ', 'YE-HRD'],
  ['YE-SAH', 'YE-AMR'],
  ['YE-AMR', 'YE-SDH'],
  ['YE-SAH', 'YE-JWF'],
  ['YE-JWF', 'YE-BUQ'],
  ['YE-SAH', 'YE-MAR'],
  ['YE-DHM', 'YE-BYD'],
  ['YE-BYD', 'YE-AXK'],
  ['YE-ADE', 'YE-ZJB'],
  ['YE-ZJB', 'YE-AXK'],
  ['YE-AXK', 'YE-RIY'],
  ['YE-MAR', 'YE-GXF'],
  ['YE-GXF', 'YE-WAD'],
  ['YE-RIY', 'YE-GXF'],
  ['YE-RIY', 'YE-GHY'],
  ['YE-GHY', 'YE-SHN'],
  ['YE-GHY', 'YE-SRF'],
  ['YE-ADE', 'YE-SOC'],
  // Cross-Border & GCC Trunk Highways
  ['YE-WAD', 'SA-SHW'],
  ['SA-SHW', 'SA-RUH'],
  ['SA-SHW', 'SA-EAM'],
  ['SA-EAM', 'SA-AHB'],
  ['SA-AHB', 'SA-JED'],
  ['SA-GIZ', 'YE-HRD'],
  ['SA-JED', 'SA-YNB'],
  ['SA-YNB', 'SA-NEO'],
  ['SA-JED', 'SA-RUH'],
  ['SA-RUH', 'SA-DMM'],
  ['SA-DMM', 'BH-KFC'],
  ['BH-KFC', 'BH-BAH'],
  ['SA-DMM', 'KW-NWS'],
  ['KW-NWS', 'KW-KWI'],
  ['SA-DMM', 'QA-ASM'],
  ['QA-ASM', 'QA-DOH'],
  ['SA-RUH', 'SA-BTH'],
  ['SA-BTH', 'AE-AUH'],
  ['AE-AUH', 'AE-DXB'],
  ['AE-DXB', 'AE-FJR'],
  ['AE-AUH', 'AE-AAN'],
  ['AE-AAN', 'OM-OHS'],
  ['OM-OHS', 'OM-MCT'],
  ['OM-MCT', 'OM-DQM'],
  ['OM-DQM', 'OM-SLL'],
  ['OM-SLL', 'YE-SHN'],
  ['OM-SLL', 'YE-SRF'],
];

export function YemenGccCorridorMap({
  originHub = null,
  destinationHub = null,
  selectedHubCode,
  latestPing = null,
  pings = [],
  geofenceState,
  healthStatus = 'ON_TIME',
  trucks = [],
  compact = false,
  initialZoomPreset,
  onSelectHub,
}: YemenGccCorridorMapProps) {
  const { t, locale, theme } = useTrucker();
  const isAr = locale === 'ar';

  const defaultPreset: MapZoomPreset = useMemo(() => {
    if (initialZoomPreset) return initialZoomPreset;
    if (originHub && destinationHub) {
      if (originHub.country_iso2 === 'YE' && destinationHub.country_iso2 === 'YE') {
        return 'YEMEN_DOMESTIC';
      }
      const pair = new Set([originHub.country_iso2, destinationHub.country_iso2]);
      if (pair.has('YE') && pair.has('SA')) return 'YEMEN_SAUDI';
      if (pair.has('YE') && pair.has('OM')) return 'YEMEN_OMAN';
      if (!pair.has('YE')) return 'GCC_GULF';
    }
    return 'ALL_REGION';
  }, [initialZoomPreset, originHub, destinationHub]);

  const [zoomPreset, setZoomPreset] = useState<MapZoomPreset>(defaultPreset);
  const [internalSelectedHub, setInternalSelectedHub] = useState<LogisticsHub | null>(
    originHub || null
  );

  const selectedHub = useMemo(() => {
    if (selectedHubCode) {
      return (
        MASTER_GEO_HUBS.find((h) => h.hub_code === selectedHubCode) ?? internalSelectedHub
      );
    }
    return internalSelectedHub;
  }, [selectedHubCode, internalSelectedHub]);

  const activePresetSpec = useMemo(
    () => MAP_ZOOM_PRESETS.find((p) => p.id === zoomPreset) ?? MAP_ZOOM_PRESETS[0],
    [zoomPreset]
  );

  const projectPoint = useMemo(() => {
    const { minLat, maxLat, minLng, maxLng } = activePresetSpec;
    return (lat: number, lng: number) => {
      const x = ((lng - minLng) / (maxLng - minLng)) * (MAP_W - 64) + 32;
      const y = MAP_H - 32 - ((lat - minLat) / (maxLat - minLat)) * (MAP_H - 64);
      return { x, y };
    };
  }, [activePresetSpec]);

  const isInBounds = useMemo(() => {
    const { minLat, maxLat, minLng, maxLng } = activePresetSpec;
    return (lat: number, lng: number) =>
      lat >= minLat - 0.6 && lat <= maxLat + 0.6 && lng >= minLng - 0.8 && lng <= maxLng + 0.8;
  }, [activePresetSpec]);

  const coastPolygonPoints = useMemo(
    () =>
      PENINSULA_COAST_COORDS.map(([lat, lng]) => {
        const pt = projectPoint(lat, lng);
        return `${pt.x.toFixed(1)},${pt.y.toFixed(1)}`;
      }).join(' '),
    [projectPoint]
  );

  const socotraPolygonPoints = useMemo(
    () =>
      SOCOTRA_ISLAND_COORDS.map(([lat, lng]) => {
        const pt = projectPoint(lat, lng);
        return `${pt.x.toFixed(1)},${pt.y.toFixed(1)}`;
      }).join(' '),
    [projectPoint]
  );

  const hubCoordMap = useMemo(() => {
    const map = new Map<string, { hub: LogisticsHub; x: number; y: number }>();
    MASTER_GEO_HUBS.forEach((hub) => {
      const { x, y } = projectPoint(hub.latitude, hub.longitude);
      map.set(hub.hub_code, { hub, x, y });
    });
    return map;
  }, [projectPoint]);

  // Multi-leg active corridor stops (origin -> auto-selected borders -> destination)
  const activeRouteStops = useMemo(() => {
    if (!originHub || !destinationHub) return [];
    const borders = resolveOptimalBorderHubs(originHub, destinationHub);
    return [originHub, ...borders, destinationHub];
  }, [originHub, destinationHub]);

  const activeRoutePolyline = useMemo(() => {
    if (activeRouteStops.length < 2) return '';
    return activeRouteStops
      .map((h) => {
        const pt = projectPoint(h.latitude, h.longitude);
        return `${pt.x.toFixed(1)},${pt.y.toFixed(1)}`;
      })
      .join(' ');
  }, [activeRouteStops, projectPoint]);

  // Smart Zoom Tier filtering: always show origin/dest/selected/border-in-route regardless of tier
  const visibleHubs = useMemo(() => {
    const pinnedCodes = new Set<string>();
    if (originHub) pinnedCodes.add(originHub.hub_code);
    if (destinationHub) pinnedCodes.add(destinationHub.hub_code);
    if (selectedHub) pinnedCodes.add(selectedHub.hub_code);
    activeRouteStops.forEach((s) => pinnedCodes.add(s.hub_code));

    return MASTER_GEO_HUBS.filter((hub) => {
      if (!isInBounds(hub.latitude, hub.longitude)) return false;
      if (pinnedCodes.has(hub.hub_code)) return true;
      return hub.tier <= activePresetSpec.maxTier;
    });
  }, [activePresetSpec.maxTier, isInBounds, originHub, destinationHub, selectedHub, activeRouteStops]);

  const originPt = originHub ? projectPoint(originHub.latitude, originHub.longitude) : null;
  const destPt = destinationHub
    ? projectPoint(destinationHub.latitude, destinationHub.longitude)
    : null;
  const vehiclePt = latestPing ? projectPoint(latestPing.latitude, latestPing.longitude) : null;

  const breadcrumbPoints = useMemo(() => {
    if (!pings.length) return '';
    return pings
      .map((p) => {
        const pt = projectPoint(p.latitude, p.longitude);
        return `${pt.x.toFixed(1)},${pt.y.toFixed(1)}`;
      })
      .join(' ');
  }, [pings, projectPoint]);

  const isInsidePickupGeofence = geofenceState === 'ARRIVED_PICKUP';
  const isInsideDeliveryGeofence = geofenceState === 'ARRIVED_DELIVERY';

  const healthMeta =
    healthStatus === 'DELAYED_EXCEPTION'
      ? {
          color: '#f43f5e',
          textClass: 'text-rose-500',
          labelEn: 'Delayed / Exception',
          labelAr: 'تأخير / تنبيه استثنائي',
          Icon: ShieldAlert,
        }
      : healthStatus === 'WEATHER_TRAFFIC_RISK'
        ? {
            color: '#f59e0b',
            textClass: 'text-amber-500',
            labelEn: 'Weather / Traffic Risk',
            labelAr: 'مخاطر طقس / ازدحام ممر',
            Icon: AlertTriangle,
          }
        : {
            color: '#10b981',
            textClass: 'text-emerald-500',
            labelEn: 'On-Time Corridor Flow',
            labelAr: 'في الموعد — تدفق منتظم',
            Icon: CheckCircle2,
          };

  const seaFill =
    theme === 'light' ? '#e2e8f0' : theme === 'desert' ? '#2c221a' : '#080e1a';
  const landFill =
    theme === 'light' ? '#f8fafc' : theme === 'desert' ? '#3a2d22' : '#111a2e';
  const gridStroke =
    theme === 'light' ? 'rgba(15,23,42,0.08)' : 'rgba(148,163,184,0.12)';
  const labelFill =
    theme === 'light' ? '#334155' : theme === 'desert' ? '#f5e6d3' : '#cbd5e1';

  const HealthIcon = healthMeta.Icon;

  // Dynamic coordinate graticule lines for active zoom bounds
  const latTicks = useMemo(() => {
    const span = activePresetSpec.maxLat - activePresetSpec.minLat;
    const step = span <= 8 ? 2 : 4;
    const start = Math.ceil(activePresetSpec.minLat / step) * step;
    const ticks: number[] = [];
    for (let v = start; v < activePresetSpec.maxLat; v += step) ticks.push(v);
    return ticks;
  }, [activePresetSpec]);

  const lngTicks = useMemo(() => {
    const span = activePresetSpec.maxLng - activePresetSpec.minLng;
    const step = span <= 14 ? 3 : 5;
    const start = Math.ceil(activePresetSpec.minLng / step) * step;
    const ticks: number[] = [];
    for (let v = start; v < activePresetSpec.maxLng; v += step) ticks.push(v);
    return ticks;
  }, [activePresetSpec]);

  return (
    <div className="lightable-card rounded-2xl overflow-hidden">
      {/* Header & Smart Zoom Tier Controls */}
      <div className="px-4 py-3 border-b border-[var(--border-subtle)] space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
            <Compass className="w-4 h-4 text-amber-500 shrink-0" />
            <span>
              {t('Yemen (22 Gov.) & 6-Country GCC Corridor Map', 'خريطة ممرات اليمن (22 محافظة) ودول الخليج')}
            </span>
            <span className="theme-muted font-normal">·</span>
            <span className="font-mono text-[11px] theme-muted tabular-nums" dir="ltr">
              {visibleHubs.length}/{MASTER_GEO_HUBS.length} {t('hubs', 'محور')} · 0.5mi Geofence
            </span>
          </div>

          <div className={`flex items-center gap-1.5 text-xs font-bold ${healthMeta.textClass}`}>
            <HealthIcon className="w-4 h-4 shrink-0" />
            <span>{t(healthMeta.labelEn, healthMeta.labelAr)}</span>
          </div>
        </div>

        {/* Regional Smart Zoom Presets */}
        <div className="flex flex-wrap items-center gap-1.5">
          {MAP_ZOOM_PRESETS.map((preset) => {
            const active = zoomPreset === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => setZoomPreset(preset.id)}
                className={`whitespace-nowrap shrink-0 rounded-lg border px-2.5 py-1 text-[11px] font-semibold transition-colors cursor-pointer ${
                  active
                    ? 'border-amber-500 bg-amber-500 text-slate-950'
                    : 'border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-muted)] hover:border-amber-500/50 hover:text-[var(--text-primary)]'
                }`}
              >
                {isAr ? preset.labelAr : preset.labelEn}
              </button>
            );
          })}
        </div>
      </div>

      {/* Interactive SVG Corridor Canvas */}
      <div className="relative w-full" style={{ aspectRatio: compact ? '16 / 8.5' : '16 / 9.5' }}>
        <svg
          viewBox={`0 0 ${MAP_W} ${MAP_H}`}
          className="w-full h-full block select-none"
          role="img"
          aria-label={t(
            'Interactive Yemen and GCC freight corridor map with smart zoom tiers and live geofence rings',
            'خريطة تفاعلية لممرات شحن اليمن والخليج مع مستويات التكبير الذكي ودوائر السياج الجغرافي'
          )}
        >
          <defs>
            <clipPath id="corridor-map-clip">
              <rect x={0} y={0} width={MAP_W} height={MAP_H} />
            </clipPath>
          </defs>

          <g clipPath="url(#corridor-map-clip)">
            {/* Sea background */}
            <rect x={0} y={0} width={MAP_W} height={MAP_H} fill={seaFill} />

            {/* Coordinate Grid */}
            {latTicks.map((lat) => {
              const p = projectPoint(lat, activePresetSpec.minLng);
              return (
                <g key={`lat-${lat}`}>
                  <line
                    x1={16}
                    y1={p.y}
                    x2={MAP_W - 16}
                    y2={p.y}
                    stroke={gridStroke}
                    strokeDasharray="4 4"
                  />
                  <text
                    x={22}
                    y={p.y - 4}
                    fontSize="9"
                    fill={labelFill}
                    opacity={0.55}
                    fontFamily="monospace"
                  >
                    {lat}°N
                  </text>
                </g>
              );
            })}
            {lngTicks.map((lng) => {
              const p = projectPoint(activePresetSpec.minLat, lng);
              return (
                <g key={`lng-${lng}`}>
                  <line
                    x1={p.x}
                    y1={16}
                    x2={p.x}
                    y2={MAP_H - 16}
                    stroke={gridStroke}
                    strokeDasharray="4 4"
                  />
                  <text
                    x={p.x + 4}
                    y={MAP_H - 10}
                    fontSize="9"
                    fill={labelFill}
                    opacity={0.55}
                    fontFamily="monospace"
                  >
                    {lng}°E
                  </text>
                </g>
              );
            })}

            {/* Arabian Peninsula & Socotra Landmasses */}
            <polygon
              points={coastPolygonPoints}
              fill={landFill}
              stroke={theme === 'light' ? '#cbd5e1' : '#334155'}
              strokeWidth={1.5}
            />
            <polygon
              points={socotraPolygonPoints}
              fill={landFill}
              stroke={theme === 'light' ? '#cbd5e1' : '#334155'}
              strokeWidth={1.4}
            />

            {/* Regional Highway Backbone */}
            {BACKBONE_CORRIDORS.map(([fromCode, toCode]) => {
              const a = hubCoordMap.get(fromCode);
              const b = hubCoordMap.get(toCode);
              if (!a || !b) return null;
              const isSeaLeg = fromCode === 'YE-SOC' || toCode === 'YE-SOC';
              return (
                <line
                  key={`${fromCode}-${toCode}`}
                  x1={a.x}
                  y1={a.y}
                  x2={b.x}
                  y2={b.y}
                  stroke={
                    isSeaLeg
                      ? 'rgba(56,189,248,0.45)'
                      : theme === 'light'
                        ? '#cbd5e1'
                        : '#293548'
                  }
                  strokeWidth={isSeaLeg ? 1.4 : 1.2}
                  strokeDasharray={isSeaLeg ? '6 4' : '3 3'}
                />
              );
            })}

            {/* Active Multi-Leg Shipment Corridor Polyline */}
            {activeRoutePolyline && (
              <polyline
                points={activeRoutePolyline}
                fill="none"
                stroke="#f59e0b"
                strokeWidth={3}
                strokeDasharray="8 5"
                opacity={0.9}
              />
            )}

            {/* Live GPS Breadcrumb Trail */}
            {breadcrumbPoints && (
              <polyline
                points={breadcrumbPoints}
                fill="none"
                stroke={healthMeta.color}
                strokeWidth={3.5}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            )}

            {/* Pickup 0.5-Mile Geofence Ring */}
            {originPt && (
              <g>
                <circle
                  cx={originPt.x}
                  cy={originPt.y}
                  r={isInsidePickupGeofence ? 26 : 20}
                  fill={isInsidePickupGeofence ? 'rgba(16,185,129,0.22)' : 'rgba(245,158,11,0.12)'}
                  stroke={isInsidePickupGeofence ? '#10b981' : '#f59e0b'}
                  strokeWidth={isInsidePickupGeofence ? 2.5 : 1.5}
                  strokeDasharray={isInsidePickupGeofence ? undefined : '4 3'}
                />
              </g>
            )}

            {/* Delivery 0.5-Mile Geofence Ring */}
            {destPt && (
              <g>
                <circle
                  cx={destPt.x}
                  cy={destPt.y}
                  r={isInsideDeliveryGeofence ? 26 : 20}
                  fill={isInsideDeliveryGeofence ? 'rgba(16,185,129,0.22)' : 'rgba(56,189,248,0.12)'}
                  stroke={isInsideDeliveryGeofence ? '#10b981' : '#38bdf8'}
                  strokeWidth={isInsideDeliveryGeofence ? 2.5 : 1.5}
                  strokeDasharray={isInsideDeliveryGeofence ? undefined : '4 3'}
                />
              </g>
            )}

            {/* Fleet Truck Markers */}
            {trucks.map((truck) => {
              if (!isInBounds(truck.latitude, truck.longitude)) return null;
              const pt = projectPoint(truck.latitude, truck.longitude);
              const dotColor =
                truck.status === 'AVAILABLE_NOW'
                  ? '#10b981'
                  : truck.status === 'EN_ROUTE_LOADED'
                    ? '#38bdf8'
                    : '#f59e0b';
              return (
                <g key={truck.id} transform={`translate(${pt.x}, ${pt.y})`}>
                  <circle r={6.5} fill={dotColor} stroke="#0f172a" strokeWidth={1.5} />
                  <text
                    x={9}
                    y={3}
                    fontSize="8.5"
                    fontFamily="monospace"
                    fontWeight="bold"
                    fill={labelFill}
                  >
                    {truck.plate}
                  </text>
                </g>
              );
            })}

            {/* Smart-Tier Regional Hub Nodes */}
            {visibleHubs.map((hub) => {
              const pt = projectPoint(hub.latitude, hub.longitude);
              const isOrigin = originHub?.hub_code === hub.hub_code;
              const isDest = destinationHub?.hub_code === hub.hub_code;
              const isSelected = selectedHub?.hub_code === hub.hub_code;
              const isBorder = hub.hub_category === 'LAND_BORDER';
              const isSeaPort = hub.hub_category === 'SEAPORT';

              const radius =
                isOrigin || isDest || isSelected
                  ? 6.5
                  : hub.tier === 1
                    ? 4.8
                    : hub.tier === 2
                      ? 3.8
                      : 3.1;

              const fill = isOrigin
                ? '#f59e0b'
                : isDest
                  ? '#38bdf8'
                  : isBorder
                    ? '#a855f7'
                    : hub.is_sea_air_feeder
                      ? '#f43f5e'
                      : isSeaPort
                        ? '#10b981'
                        : theme === 'light'
                          ? '#475569'
                          : '#94a3b8';

              // Show labels for Tier-1, pinned hubs, or Tier-2 when zoomed into a regional corridor
              const showLabel =
                isOrigin ||
                isDest ||
                isSelected ||
                hub.tier === 1 ||
                (zoomPreset !== 'ALL_REGION' && hub.tier <= 2);

              const shortLabel = (isAr ? hub.name_ar : hub.name_en)
                .replace(/\s*\(.*?\)/g, '')
                .split('—')[0]
                .split('/')[0]
                .trim();

              return (
                <g
                  key={hub.hub_code}
                  transform={`translate(${pt.x}, ${pt.y})`}
                  className="cursor-pointer"
                  onClick={() => {
                    setInternalSelectedHub(hub);
                    onSelectHub?.(hub);
                  }}
                >
                  {isSelected && (
                    <circle
                      r={11}
                      fill="none"
                      stroke="#f59e0b"
                      strokeWidth={1.5}
                      opacity={0.85}
                    />
                  )}
                  {isBorder ? (
                    <rect
                      x={-radius}
                      y={-radius}
                      width={radius * 2}
                      height={radius * 2}
                      transform="rotate(45)"
                      fill={fill}
                      stroke="#0f172a"
                      strokeWidth={1.3}
                    />
                  ) : (
                    <circle r={radius} fill={fill} stroke="#0f172a" strokeWidth={1.3} />
                  )}
                  {showLabel && (
                    <text
                      x={0}
                      y={-radius - 4}
                      textAnchor="middle"
                      fontSize={isOrigin || isDest || isSelected ? '10' : '8.5'}
                      fontWeight={isOrigin || isDest || isSelected ? '700' : '500'}
                      fill={
                        isOrigin
                          ? '#f59e0b'
                          : isDest
                            ? '#38bdf8'
                            : isSelected
                              ? '#fbbf24'
                              : labelFill
                      }
                    >
                      {shortLabel}
                    </text>
                  )}
                </g>
              );
            })}

            {/* Live Oriented Vehicle Telemetry Marker */}
            {vehiclePt && latestPing && (
              <g transform={`translate(${vehiclePt.x}, ${vehiclePt.y})`}>
                <circle r={15} fill={healthMeta.color} opacity={0.22} />
                <g transform={`rotate(${latestPing.headingDeg || 0})`}>
                  <polygon
                    points="0,-10 7,8 0,4 -7,8"
                    fill={healthMeta.color}
                    stroke="#0f172a"
                    strokeWidth={1.5}
                  />
                </g>
                <rect
                  x={12}
                  y={-12}
                  width={76}
                  height={20}
                  rx={5}
                  fill={theme === 'light' ? '#0f172a' : '#020617'}
                  opacity={0.92}
                />
                <text
                  x={18}
                  y={1}
                  fontSize="9.5"
                  fontFamily="monospace"
                  fontWeight="bold"
                  fill="#f8fafc"
                >
                  {Math.round(latestPing.speedKmh)} km/h
                </text>
              </g>
            )}
          </g>
        </svg>
      </div>

      {/* Bottom Interactive Legend & Selected Hub Bar */}
      <div className="px-4 py-3 border-t border-[var(--border-subtle)] flex flex-wrap items-center justify-between gap-3 text-xs">
        <div className="flex flex-wrap items-center gap-3.5 theme-muted">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 inline-block" />
            {t('Seaport', 'ميناء بحري')}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rotate-45 bg-purple-500 inline-block" />
            {t('Land Border', 'منفذ بري')}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-amber-500 inline-block" />
            {t('Active / Origin', 'أصل / محدد')}
          </span>
          <span className="inline-flex items-center gap-1.5">
            <Navigation className="w-3.5 h-3.5 text-emerald-500" />
            {t('0.5mi Geofence', 'سياج 0.5 ميل')}
          </span>
          {trucks.length > 0 && (
            <span className="inline-flex items-center gap-1.5">
              <Truck className="w-3.5 h-3.5 text-amber-500" />
              {trucks.length} {t('units', 'شاحنات')}
            </span>
          )}
        </div>

        {selectedHub && (
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <MapPin className="w-3.5 h-3.5 text-amber-500 shrink-0" />
            <span className="font-bold text-[var(--text-primary)]">
              {isAr ? selectedHub.name_ar : selectedHub.name_en}
            </span>
            <span className="font-mono text-[11px] text-amber-500">{selectedHub.hub_code}</span>
            <span className="theme-muted">·</span>
            <span className="text-[11px] theme-muted">
              {isAr
                ? HUB_CATEGORY_LABELS[selectedHub.hub_category].ar
                : HUB_CATEGORY_LABELS[selectedHub.hub_category].en}
            </span>
            <span className="font-mono text-[11px] theme-muted tabular-nums" dir="ltr">
              {selectedHub.latitude.toFixed(3)}, {selectedHub.longitude.toFixed(3)}
            </span>
            <Link
              href={`/${selectedHub.slug}`}
              className="inline-flex items-center gap-1 font-bold text-amber-500 hover:underline whitespace-nowrap"
            >
              <span>{t('Hub Page', 'صفحة المحور')}</span>
              <ExternalLink className="w-3 h-3" />
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}
