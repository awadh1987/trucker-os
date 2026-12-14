import crypto from 'crypto';

export interface StoredUser {
  id: string;
  email: string;
  phone: string;
  full_name_ar: string;
  full_name_en: string;
  role: string;
  avatar_url: string;
  currency: string;
  locale: string;
  password_hash: string;
}

export interface StoredTruck {
  id: string;
  plate: string;
  model: string;
  type: string;
  driver: string;
  license: string;
  rate: number;
  status: string;
  latitude: number;
  longitude: number;
}

export interface StoredShipment {
  id: string;
  ref: string;
  titleEn: string;
  titleAr: string;
  route: string;
  bids: number;
  status: string;
  rate: number;
}

export interface HubPoint {
  hub_code: string;
  name_en: string;
  name_ar: string;
  country_iso2: string;
  facility_type: string;
  latitude: number;
  longitude: number;
}

export const REGIONAL_HUBS: HubPoint[] = [
  { hub_code: 'YE-SAH', name_en: "Sana'a", name_ar: 'صنعاء', country_iso2: 'YE', facility_type: 'INLAND_HUB', latitude: 15.3694, longitude: 44.191 },
  { hub_code: 'YE-ADE', name_en: 'Aden', name_ar: 'عدن', country_iso2: 'YE', facility_type: 'SEAPORT', latitude: 12.7855, longitude: 45.0187 },
  { hub_code: 'YE-HOD', name_en: 'Al Hudaydah', name_ar: 'الحديدة', country_iso2: 'YE', facility_type: 'SEAPORT', latitude: 14.798, longitude: 42.9545 },
  { hub_code: 'YE-TAI', name_en: 'Taiz', name_ar: 'تعز', country_iso2: 'YE', facility_type: 'INLAND_HUB', latitude: 13.5779, longitude: 44.0178 },
  { hub_code: 'YE-RIY', name_en: 'Al Mukalla', name_ar: 'المكلا', country_iso2: 'YE', facility_type: 'SEAPORT', latitude: 14.5425, longitude: 49.1242 },
  { hub_code: 'YE-IBB', name_en: 'Ibb', name_ar: 'إب', country_iso2: 'YE', facility_type: 'INLAND_HUB', latitude: 13.9667, longitude: 44.1833 },
  { hub_code: 'YE-MAR', name_en: 'Marib', name_ar: 'مأرب', country_iso2: 'YE', facility_type: 'ENERGY_HUB', latitude: 15.4542, longitude: 45.3269 },
  { hub_code: 'YE-DHM', name_en: 'Dhamar', name_ar: 'ذمار', country_iso2: 'YE', facility_type: 'INLAND_HUB', latitude: 14.5427, longitude: 44.4051 },
  { hub_code: 'YE-WAD', name_en: 'Al Wadeeah Border', name_ar: 'منفذ الوديعة', country_iso2: 'YE', facility_type: 'BORDER_CROSSING', latitude: 16.9522, longitude: 47.0689 },
  { hub_code: 'YE-SHN', name_en: 'Shahn Border', name_ar: 'منفذ شحن', country_iso2: 'YE', facility_type: 'BORDER_CROSSING', latitude: 17.7751, longitude: 52.4956 },
  { hub_code: 'SA-RUH', name_en: 'Riyadh', name_ar: 'الرياض', country_iso2: 'SA', facility_type: 'DRY_PORT', latitude: 24.6408, longitude: 46.7728 },
  { hub_code: 'SA-JED', name_en: 'Jeddah', name_ar: 'جدة', country_iso2: 'SA', facility_type: 'SEAPORT', latitude: 21.4858, longitude: 39.1925 },
  { hub_code: 'OM-SLL', name_en: 'Salalah', name_ar: 'صلالة', country_iso2: 'OM', facility_type: 'SEAPORT', latitude: 16.9562, longitude: 54.0067 },
  { hub_code: 'AE-DXB', name_en: 'Dubai', name_ar: 'دبي', country_iso2: 'AE', facility_type: 'SEAPORT', latitude: 25.0085, longitude: 55.0609 },
];

export function hashPassword(pw: string): string {
  return crypto.createHash('sha256').update(`trucker-ye-salt:${pw}`).digest('hex');
}

export function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371.0088;
  const toRad = (d: number) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

interface MockStore {
  users: StoredUser[];
  resetOtps: Map<string, string>;
  trucks: StoredTruck[];
  shipments: StoredShipment[];
}

const globalForStore = globalThis as unknown as { __truckerMockStore?: MockStore };

export function getStore(): MockStore {
  if (!globalForStore.__truckerMockStore) {
    globalForStore.__truckerMockStore = {
      users: [
        {
          id: 'usr-admin-001',
          email: 'admin@trucker-ye.online',
          phone: '+967777100200',
          full_name_ar: 'أحمد السعيد',
          full_name_en: 'Ahmed Al-Saeed',
          role: 'SHIPPER_ADMIN',
          avatar_url: '',
          currency: 'USD',
          locale: 'ar',
          password_hash: hashPassword('Trucker2026!'),
        },
      ],
      resetOtps: new Map<string, string>(),
      trucks: [
        {
          id: 'trk-001',
          plate: 'YE-SAN-41092',
          model: 'Mercedes Actros 3340',
          type: 'FLATBED_12M',
          driver: 'صالح الحداد (+967771223344)',
          license: 'YE-HVY-8821',
          rate: 42000,
          status: 'AVAILABLE_NOW',
          latitude: 15.3694,
          longitude: 44.191,
        },
        {
          id: 'trk-002',
          plate: 'YE-ADE-88214',
          model: 'Volvo FH16 540 Reefer',
          type: 'REEFER_53',
          driver: 'ماجد باوزير (+967733445566)',
          license: 'YE-HVY-4410',
          rate: 55000,
          status: 'AVAILABLE_NOW',
          latitude: 12.7855,
          longitude: 45.0187,
        },
        {
          id: 'trk-003',
          plate: 'SA-RYD-7741',
          model: 'Scania R450 Highline',
          type: 'CURTAINSIDE',
          driver: 'فهد القحطاني (+966501122334)',
          license: 'SA-GCC-9912',
          rate: 48000,
          status: 'AVAILABLE_SOON',
          latitude: 16.9522,
          longitude: 47.0689,
        },
      ],
      shipments: [
        {
          id: 'shp-001',
          ref: 'TRK-YE-2026-1001',
          titleEn: '24 Pallets Wheat Flour & Sugar',
          titleAr: '24 طبلية دقيق قمح وسكر',
          route: "Al Hudaydah Port -> Sana'a Industrial Zone",
          bids: 4,
          status: 'PUBLISHED',
          rate: 145000,
        },
        {
          id: 'shp-002',
          ref: 'TRK-GCC-2026-1002',
          titleEn: 'Chilled Pharmaceuticals (+4°C)',
          titleAr: 'أدوية ومستلزمات طبية مبردة (+4°C)',
          route: 'Jeddah Seaport -> Aden Free Zone',
          bids: 3,
          status: 'PUBLISHED',
          rate: 380000,
        },
      ],
    };
  }
  return globalForStore.__truckerMockStore;
}

export function sanitizeUser(u: StoredUser) {
  return {
    id: u.id,
    email: u.email,
    phone: u.phone,
    full_name_ar: u.full_name_ar,
    full_name_en: u.full_name_en,
    role: u.role,
    avatar_url: u.avatar_url,
    currency: u.currency,
    locale: u.locale,
  };
}
