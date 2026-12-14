'use client';

import { useEffect, useMemo, useState } from 'react';
import { MapPin, Search } from 'lucide-react';
import { API_BASE_URL, useTrucker } from '../../context/TruckerContext';

interface HubPoint {
  hub_code: string;
  name_en: string;
  name_ar: string;
  country_iso2: string;
  facility_type: string;
  latitude: number;
  longitude: number;
}

interface OmniTruckResult {
  vehicle_id: string;
  plate_number: string;
  make_model: string;
  truck_type: string;
  availability_status: string;
  latitude: number | null;
  longitude: number | null;
  distance_km: number | null;
  daily_rental_rate_cents: number;
}

const REGIONAL_HUBS: HubPoint[] = [
  { hub_code: 'YE-SAH', name_en: "Sana'a", name_ar: 'صنعاء', country_iso2: 'YE', facility_type: 'INLAND_HUB', latitude: 15.3694, longitude: 44.191 },
  { hub_code: 'YE-ADE', name_en: 'Aden', name_ar: 'عدن', country_iso2: 'YE', facility_type: 'SEAPORT', latitude: 12.7855, longitude: 45.0187 },
  { hub_code: 'YE-HOD', name_en: 'Al Hudaydah', name_ar: 'الحديدة', country_iso2: 'YE', facility_type: 'SEAPORT', latitude: 14.798, longitude: 42.9545 },
  { hub_code: 'YE-TAI', name_en: 'Taiz', name_ar: 'تعز', country_iso2: 'YE', facility_type: 'INLAND_HUB', latitude: 13.5779, longitude: 44.0178 },
  { hub_code: 'YE-RIY', name_en: 'Al Mukalla', name_ar: 'المكلا', country_iso2: 'YE', facility_type: 'SEAPORT', latitude: 14.5425, longitude: 49.1242 },
  { hub_code: 'YE-MAR', name_en: 'Marib', name_ar: 'مأرب', country_iso2: 'YE', facility_type: 'ENERGY_HUB', latitude: 15.4542, longitude: 45.3269 },
  { hub_code: 'YE-WAD', name_en: 'Al Wadeeah', name_ar: 'منفذ الوديعة', country_iso2: 'YE', facility_type: 'BORDER_CROSSING', latitude: 16.9522, longitude: 47.0689 },
  { hub_code: 'YE-SHN', name_en: 'Shahn Border', name_ar: 'منفذ شحن', country_iso2: 'YE', facility_type: 'BORDER_CROSSING', latitude: 17.7751, longitude: 52.4956 },
  { hub_code: 'SA-RUH', name_en: 'Riyadh', name_ar: 'الرياض', country_iso2: 'SA', facility_type: 'DRY_PORT', latitude: 24.6408, longitude: 46.7728 },
  { hub_code: 'SA-JED', name_en: 'Jeddah', name_ar: 'جدة', country_iso2: 'SA', facility_type: 'SEAPORT', latitude: 21.4858, longitude: 39.1925 },
  { hub_code: 'OM-SLL', name_en: 'Salalah', name_ar: 'صلالة', country_iso2: 'OM', facility_type: 'SEAPORT', latitude: 16.9562, longitude: 54.0067 },
  { hub_code: 'AE-DXB', name_en: 'Dubai', name_ar: 'دبي', country_iso2: 'AE', facility_type: 'SEAPORT', latitude: 25.0085, longitude: 55.0609 },
];

// Project Yemen & GCC WGS84 bounds (lng 38..60, lat 11..27) onto SVG viewport (600x420)
function projectPoint(lat: number, lng: number): { x: number; y: number } {
  const x = ((lng - 38) / (60 - 38)) * 540 + 30;
  const y = ((27 - lat) / (27 - 11)) * 360 + 30;
  return { x, y };
}

export default function OmniSearchMapPage() {
  const { isAr, locale, formatCents } = useTrucker();
  const [query, setQuery] = useState('');
  const [selectedHubCode, setSelectedHubCode] = useState<string>('YE-ADE');
  const [radiusKm, setRadiusKm] = useState<number>(300);
  const [trucks, setTrucks] = useState<OmniTruckResult[]>([]);
  const [hubs, setHubs] = useState<HubPoint[]>(REGIONAL_HUBS);

  useEffect(() => {
    let active = true;
    const params = new URLSearchParams({
      locale,
      hub_code: selectedHubCode,
      radius_km: String(radiusKm),
    });
    if (query.trim()) params.set('q', query.trim());

    fetch(`${API_BASE_URL}/v2/search/omni?${params.toString()}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active || !data) return;
        setTrucks(data.trucks ?? []);
        if (data.hubs?.length) setHubs(data.hubs);
      })
      .catch(() => {
        // Retain built-in regional hubs offline
      });

    return () => {
      active = false;
    };
  }, [query, selectedHubCode, radiusKm, locale]);

  const activeHub = useMemo(
    () => REGIONAL_HUBS.find((h) => h.hub_code === selectedHubCode) ?? REGIONAL_HUBS[1],
    [selectedHubCode]
  );
  const activeProjection = projectPoint(activeHub.latitude, activeHub.longitude);

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 space-y-6">
      <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            {isAr ? 'البحث الشامل وخريطة ممرات اليمن والخليج' : 'Omni-Search & Yemen / GCC Live Map'}
          </h1>
          <p className="mt-1 text-xs text-slate-600">
            {isAr
              ? 'ابحث برقم الشاحنة أو اللوحة أو اسم السائق أو الشاحن مع نطاق PostGIS الجغرافي ومخرجات GeoJSON.'
              : 'Search by plate, VIN, driver, or shipper name with PostGIS radius filtering and live GeoJSON coordinates.'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute start-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={isAr ? 'اللوحة، VIN، السائق، الشاحن...' : 'Plate, VIN, driver, shipper...'}
              className="ps-9 pe-3 py-2 text-xs bg-white border border-slate-300 rounded-md text-slate-900 focus:outline-none focus:border-sky-700 w-64"
            />
          </div>
          <select
            aria-label="Radius in km"
            value={radiusKm}
            onChange={(e) => setRadiusKm(Number(e.target.value))}
            className="px-3 py-2 text-xs bg-white border border-slate-300 rounded-md text-slate-800 font-mono"
          >
            <option value={100}>100 km</option>
            <option value={300}>300 km</option>
            <option value={600}>600 km</option>
            <option value={1500}>1500 km</option>
          </select>
        </div>
      </div>

      {/* Quick-Select Regional Hub Bar */}
      <div className="flex flex-wrap items-center gap-1.5">
        {REGIONAL_HUBS.map((hub) => {
          const selected = hub.hub_code === selectedHubCode;
          return (
            <button
              key={hub.hub_code}
              type="button"
              onClick={() => setSelectedHubCode(hub.hub_code)}
              className={`px-3 py-1.5 text-xs font-medium rounded-md border transition-colors whitespace-nowrap cursor-pointer ${
                selected
                  ? 'bg-slate-900 text-white border-slate-900'
                  : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
              }`}
            >
              {isAr ? hub.name_ar : hub.name_en}
            </button>
          );
        })}
      </div>

      {/* Split-Screen Omni-Search Results + Interactive GeoJSON Map */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Left List Panel */}
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-lg overflow-hidden flex flex-col">
          <div className="px-4 py-3 border-b border-slate-200 bg-slate-50/70 flex items-center justify-between text-xs">
            <span className="font-semibold text-slate-900">
              {isAr ? `النتائج حول ${activeHub.name_ar}` : `Results near ${activeHub.name_en}`}
            </span>
            <span className="font-mono tabular-nums text-slate-500">
              {trucks.length} {isAr ? 'شاحنة' : 'trucks'} · {hubs.length} {isAr ? 'مركز' : 'hubs'}
            </span>
          </div>

          <div className="divide-y divide-slate-200 flex-1 overflow-y-auto max-h-[460px]">
            {trucks.length === 0 ? (
              <div className="p-6 text-xs text-slate-500 space-y-2">
                <p>
                  {isAr
                    ? 'لا توجد شاحنات مسجلة ضمن هذا النطاق حالياً. اعرض مراكز الشبكة أدناه أو سجّل شاحنة في بوابة الشاحنات.'
                    : 'No live trucks matched this PostGIS radius yet. Showing matching corridor hubs below.'}
                </p>
                <div className="divide-y divide-slate-100 pt-2">
                  {hubs.slice(0, 8).map((h) => (
                    <button
                      key={h.hub_code}
                      type="button"
                      onClick={() => setSelectedHubCode(h.hub_code)}
                      className="w-full py-2.5 flex items-center justify-between text-start hover:bg-slate-50 cursor-pointer"
                    >
                      <div>
                        <div className="font-medium text-slate-900">
                          {isAr ? h.name_ar : h.name_en}
                        </div>
                        <div className="text-slate-500 font-mono text-[11px]" dir="ltr">
                          {h.hub_code} · {h.facility_type}
                        </div>
                      </div>
                      <span className="font-mono text-[11px] text-slate-500" dir="ltr">
                        {h.latitude.toFixed(2)}, {h.longitude.toFixed(2)}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              trucks.map((truck) => (
                <div key={truck.vehicle_id} className="p-4 hover:bg-slate-50 flex items-center justify-between gap-3 text-xs">
                  <div>
                    <div className="font-mono font-semibold text-slate-900" dir="ltr">
                      {truck.plate_number}
                    </div>
                    <div className="text-slate-600 mt-0.5">
                      {truck.make_model} · {truck.truck_type}
                    </div>
                  </div>
                  <div className="text-end font-mono tabular-nums">
                    <div className="font-semibold text-slate-900">
                      {formatCents(truck.daily_rental_rate_cents)}
                    </div>
                    {truck.distance_km !== null && (
                      <div className="text-slate-500">{truck.distance_km} km</div>
                    )}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        {/* Right Interactive GeoJSON Corridor Map */}
        <div className="lg:col-span-7 bg-slate-900 border border-slate-800 rounded-lg overflow-hidden flex flex-col">
          <div className="px-4 py-3 border-b border-slate-800 flex items-center justify-between text-xs text-slate-300">
            <div className="flex items-center gap-2">
              <MapPin className="w-3.5 h-3.5 text-sky-400" />
              <span>
                {isAr ? 'خريطة GeoJSON الحية (اليمن – الخليج)' : 'Live GeoJSON Viewport (Yemen & GCC)'}
              </span>
            </div>
            <span className="font-mono tabular-nums text-slate-400" dir="ltr">
              {activeHub.latitude.toFixed(4)}, {activeHub.longitude.toFixed(4)} · R={radiusKm}km
            </span>
          </div>

          <div className="p-4 flex-1 flex items-center justify-center">
            <svg
              viewBox="0 0 600 420"
              className="w-full h-full max-h-[420px]"
              role="img"
              aria-label="Yemen and GCC freight corridor map"
            >
              {/* Coordinate Grid */}
              {[100, 200, 300, 400, 500].map((x) => (
                <line key={`v-${x}`} x1={x} y1={20} x2={x} y2={400} stroke="#1e293b" strokeWidth="1" />
              ))}
              {[80, 160, 240, 320].map((y) => (
                <line key={`h-${y}`} x1={20} y1={y} x2={580} y2={y} stroke="#1e293b" strokeWidth="1" />
              ))}

              {/* Active Search Radius Circle */}
              <circle
                cx={activeProjection.x}
                cy={activeProjection.y}
                r={Math.min(140, Math.max(24, radiusKm / 6))}
                fill="rgba(14, 165, 233, 0.14)"
                stroke="rgba(56, 189, 248, 0.65)"
                strokeWidth="1.5"
                strokeDasharray="4 4"
              />

              {/* Major Freight Corridors */}
              {(
                [
                  ['YE-ADE', 'YE-SAH'],
                  ['YE-ADE', 'YE-RIY'],
                  ['YE-SAH', 'YE-WAD'],
                  ['YE-WAD', 'SA-RUH'],
                  ['YE-WAD', 'SA-JED'],
                  ['YE-RIY', 'YE-SHN'],
                  ['YE-SHN', 'OM-SLL'],
                  ['OM-SLL', 'AE-DXB'],
                ] as const
              ).map(([aCode, bCode]) => {
                const a = REGIONAL_HUBS.find((h) => h.hub_code === aCode);
                const b = REGIONAL_HUBS.find((h) => h.hub_code === bCode);
                if (!a || !b) return null;
                const p1 = projectPoint(a.latitude, a.longitude);
                const p2 = projectPoint(b.latitude, b.longitude);
                return (
                  <line
                    key={`${aCode}-${bCode}`}
                    x1={p1.x}
                    y1={p1.y}
                    x2={p2.x}
                    y2={p2.y}
                    stroke="#334155"
                    strokeWidth="1.5"
                  />
                );
              })}

              {/* Hub Pins */}
              {REGIONAL_HUBS.map((hub) => {
                const pt = projectPoint(hub.latitude, hub.longitude);
                const isSelected = hub.hub_code === selectedHubCode;
                return (
                  <g
                    key={hub.hub_code}
                    onClick={() => setSelectedHubCode(hub.hub_code)}
                    className="cursor-pointer"
                  >
                    <circle
                      cx={pt.x}
                      cy={pt.y}
                      r={isSelected ? 6.5 : 4.5}
                      fill={
                        isSelected
                          ? '#38bdf8'
                          : hub.facility_type === 'BORDER_CROSSING'
                            ? '#f59e0b'
                            : '#94a3b8'
                      }
                    />
                    <text
                      x={pt.x + 8}
                      y={pt.y + 4}
                      fill={isSelected ? '#f8fafc' : '#cbd5e1'}
                      fontSize="10"
                      fontFamily="monospace"
                    >
                      {hub.hub_code}
                    </text>
                  </g>
                );
              })}

              {/* Live Truck Markers */}
              {trucks.map((truck) => {
                if (truck.latitude === null || truck.longitude === null) return null;
                const pt = projectPoint(truck.latitude, truck.longitude);
                return (
                  <circle
                    key={truck.vehicle_id}
                    cx={pt.x}
                    cy={pt.y}
                    r={5}
                    fill="#22c55e"
                    stroke="#0f172a"
                    strokeWidth="1.5"
                  />
                );
              })}
            </svg>
          </div>
        </div>
      </div>
    </div>
  );
}
