/**
 * Trucker OS (trucker-ye.online) — Master Unified Yemen (22 Governorates) & 6-Country GCC Geo-Registry,
 * Auto-Border Corridor Router, Integer-Cent Freight Pricing Engine, Customs Advisor & Terrain Advisories.
 *
 * Single source of truth consumed by:
 * - Next.js client UI (comboboxes, rate estimator, smart-zoom SVG corridor maps, marketplace filters, portals)
 * - Next.js server & SSR `/[slug]` dynamic hub resolver
 * - `/api/v2/marketplace/estimate`, `/api/v2/hubs`, `/api/v2/search/omni`
 */

import {
  CURRENCY_CODES,
  DEFAULT_FX_RATES,
  assertSafeIntegerCents,
  calculateEscrowSplit,
  convertFromUsdCents,
  type FxRateMap,
} from './currency';
import type {
  CorridorAdvisory,
  CorridorEstimateResult,
  CurrencyCode,
  CustomsAdvisorInfo,
  CustomsDocumentRequirement,
  GccYemenCountryIso2,
  HubCategory,
  LocalCurrencyZone,
  LogisticsHub,
  MapZoomPreset,
  TerrainProfile,
  UrgencyLevel,
} from './domain';
import { findEquipmentSpec } from './equipmentCatalog';

export const HALF_MILE_GEOFENCE_METERS = 805;

export interface GeoCountryMeta {
  iso2: GccYemenCountryIso2;
  nameEn: string;
  nameAr: string;
  localCurrencyZone: LocalCurrencyZone;
  settlementCurrencyHint: CurrencyCode;
}

export const GEO_COUNTRIES: readonly GeoCountryMeta[] = [
  { iso2: 'YE', nameEn: 'Yemen', nameAr: 'اليمن', localCurrencyZone: 'YER_ADEN', settlementCurrencyHint: 'YER_ADEN' },
  { iso2: 'SA', nameEn: 'Saudi Arabia', nameAr: 'المملكة العربية السعودية', localCurrencyZone: 'SAR', settlementCurrencyHint: 'SAR' },
  { iso2: 'AE', nameEn: 'United Arab Emirates', nameAr: 'الإمارات العربية المتحدة', localCurrencyZone: 'AED', settlementCurrencyHint: 'USD' },
  { iso2: 'OM', nameEn: 'Oman', nameAr: 'سلطنة عُمان', localCurrencyZone: 'OMR', settlementCurrencyHint: 'USD' },
  { iso2: 'KW', nameEn: 'Kuwait', nameAr: 'دولة الكويت', localCurrencyZone: 'KWD', settlementCurrencyHint: 'USD' },
  { iso2: 'QA', nameEn: 'Qatar', nameAr: 'دولة قطر', localCurrencyZone: 'QAR', settlementCurrencyHint: 'USD' },
  { iso2: 'BH', nameEn: 'Bahrain', nameAr: 'مملكة البحرين', localCurrencyZone: 'BHD', settlementCurrencyHint: 'SAR' },
] as const;

export const HUB_CATEGORY_LABELS: Record<HubCategory, { en: string; ar: string }> = {
  SEAPORT: { en: 'Seaport', ar: 'ميناء بحري' },
  LAND_BORDER: { en: 'Land Border', ar: 'منفذ بري' },
  DRY_PORT: { en: 'Dry Port', ar: 'ميناء جاف' },
  INDUSTRIAL_CITY: { en: 'Industrial City', ar: 'مدينة صناعية' },
  GOVERNORATE_CAPITAL: { en: 'Governorate Capital', ar: 'عاصمة محافظة' },
  COMMERCIAL_HUB: { en: 'Commercial Hub', ar: 'مركز تجاري' },
};

export interface MapZoomPresetSpec {
  id: MapZoomPreset;
  labelEn: string;
  labelAr: string;
  minLat: number;
  maxLat: number;
  minLng: number;
  maxLng: number;
  maxTier: 1 | 2 | 3;
}

export const MAP_ZOOM_PRESETS: readonly MapZoomPresetSpec[] = [
  {
    id: 'ALL_REGION',
    labelEn: 'All Yemen & GCC',
    labelAr: 'اليمن والخليج كاملاً',
    minLat: 11.8,
    maxLat: 30.8,
    minLng: 34.4,
    maxLng: 59.8,
    maxTier: 1,
  },
  {
    id: 'YEMEN_DOMESTIC',
    labelEn: 'Yemen (22 Governorates)',
    labelAr: 'اليمن (22 محافظة)',
    minLat: 12.1,
    maxLat: 19.2,
    minLng: 42.3,
    maxLng: 54.5,
    maxTier: 3,
  },
  {
    id: 'YEMEN_SAUDI',
    labelEn: 'Yemen ↔ Saudi Corridors',
    labelAr: 'ممرات اليمن ↔ السعودية',
    minLat: 12.4,
    maxLat: 26.2,
    minLng: 38.2,
    maxLng: 50.8,
    maxTier: 2,
  },
  {
    id: 'YEMEN_OMAN',
    labelEn: 'Yemen ↔ Oman (Salalah)',
    labelAr: 'اليمن ↔ عُمان (صلالة)',
    minLat: 12.1,
    maxLat: 24.4,
    minLng: 47.0,
    maxLng: 59.6,
    maxTier: 3,
  },
  {
    id: 'GCC_GULF',
    labelEn: 'GCC Gulf Coast',
    labelAr: 'ساحل الخليج العربي',
    minLat: 21.8,
    maxLat: 30.5,
    minLng: 45.2,
    maxLng: 59.6,
    maxTier: 3,
  },
] as const;

export interface PopularCorridorShortcut {
  id: string;
  originHubCode: string;
  destinationHubCode: string;
  labelEn: string;
  labelAr: string;
  tagEn: string;
  tagAr: string;
}

export const POPULAR_CORRIDOR_SHORTCUTS: readonly PopularCorridorShortcut[] = [
  {
    id: 'aden-sanaa',
    originHubCode: 'YE-ADE',
    destinationHubCode: 'YE-SAH',
    labelEn: "Aden Port → Sana'a",
    labelAr: 'ميناء عدن ← صنعاء',
    tagEn: 'Domestic Trunk',
    tagAr: 'خط داخلي رئيسي',
  },
  {
    id: 'hudaydah-sanaa',
    originHubCode: 'YE-HOD',
    destinationHubCode: 'YE-SAH',
    labelEn: "Al Hudaydah → Sana'a",
    labelAr: 'الحديدة ← صنعاء',
    tagEn: 'Highland Climb',
    tagAr: 'ممر جبلي',
  },
  {
    id: 'riyadh-sanaa',
    originHubCode: 'SA-RUH',
    destinationHubCode: 'YE-SAH',
    labelEn: "Riyadh → Sana'a",
    labelAr: 'الرياض ← صنعاء',
    tagEn: 'Via Al-Wadiah',
    tagAr: 'عبر الوديعة',
  },
  {
    id: 'salalah-mukalla',
    originHubCode: 'OM-SLL',
    destinationHubCode: 'YE-RIY',
    labelEn: 'Salalah → Al Mukalla',
    labelAr: 'صلالة ← المكلا',
    tagEn: 'Via Shahn',
    tagAr: 'عبر شحن',
  },
  {
    id: 'jebel-ali-aden',
    originHubCode: 'AE-DXB',
    destinationHubCode: 'YE-ADE',
    labelEn: 'Dubai Jebel Ali → Aden',
    labelAr: 'جبل علي دبي ← عدن',
    tagEn: 'GCC Long-Haul',
    tagAr: 'شحن خليجي دولي',
  },
  {
    id: 'jeddah-taiz',
    originHubCode: 'SA-JED',
    destinationHubCode: 'YE-TAI',
    labelEn: 'Jeddah Port → Taiz',
    labelAr: 'ميناء جدة ← تعز',
    tagEn: 'Reefer Corridor',
    tagAr: 'ممر مبرد',
  },
  {
    id: 'dammam-doha',
    originHubCode: 'SA-DMM',
    destinationHubCode: 'QA-DOH',
    labelEn: 'Dammam → Doha / Hamad',
    labelAr: 'الدمام ← الدوحة / حمد',
    tagEn: 'Via Abu Samra',
    tagAr: 'عبر أبو سمرة',
  },
  {
    id: 'aden-socotra',
    originHubCode: 'YE-ADE',
    destinationHubCode: 'YE-SOC',
    labelEn: 'Aden → Socotra (Hadibu)',
    labelAr: 'عدن ← سقطرى (حديبو)',
    tagEn: 'Sea/Air Feeder',
    tagAr: 'نقل بحري/جوي',
  },
] as const;

type CompactHubSeed = {
  hub_code: string;
  slug: string;
  aliases?: string[];
  name_en: string;
  name_ar: string;
  country_iso2: GccYemenCountryIso2;
  gov_en: string;
  gov_ar: string;
  yemen_gov_id?: string;
  cat: HubCategory;
  facility_type?: string;
  tier: 1 | 2 | 3;
  region_zone: 'ADEN_SOUTH' | 'SANAA_NORTH' | 'GCC_CORRIDOR';
  local_ccy: LocalCurrencyZone;
  settle_ccy: CurrencyCode;
  lat: number;
  lng: number;
  customs?: boolean;
  dwell?: number;
  terrain: TerrainProfile;
  curvature?: number;
  surcharge_bps?: number;
  sea_feeder?: boolean;
  border_partner?: GccYemenCountryIso2;
  summary_en: string;
  summary_ar: string;
};

function facilityFromCategory(cat: HubCategory): string {
  switch (cat) {
    case 'SEAPORT':
      return 'SEAPORT';
    case 'LAND_BORDER':
      return 'BORDER_CROSSING';
    case 'DRY_PORT':
      return 'DRY_PORT';
    case 'INDUSTRIAL_CITY':
      return 'INDUSTRIAL_HUB';
    case 'GOVERNORATE_CAPITAL':
      return 'INLAND_HUB';
    case 'COMMERCIAL_HUB':
      return 'COMMERCIAL_HUB';
  }
}

function defaultCurvature(terrain: TerrainProfile): number {
  switch (terrain) {
    case 'HIGHLAND_MOUNTAIN':
      return 1.38;
    case 'ISLAND_SEA_AIR':
      return 1.15;
    case 'COASTAL_HEAT':
      return 1.24;
    case 'PORT_TERMINAL':
      return 1.22;
    case 'DESERT_HIGHWAY':
      return 1.2;
  }
}

function defaultTerrainSurchargeBps(terrain: TerrainProfile, cat: HubCategory): number {
  let bps = 0;
  if (terrain === 'HIGHLAND_MOUNTAIN') bps += 1100; // +11% steep grade / brake & fuel burn
  if (terrain === 'COASTAL_HEAT') bps += 350; // +3.5% coastal heat wear
  if (terrain === 'ISLAND_SEA_AIR') bps += 2800; // +28% maritime / air feeder transfer
  if (cat === 'SEAPORT') bps += 450; // +4.5% port gate & drayage handling
  if (cat === 'DRY_PORT') bps += 250; // +2.5% container yard lift
  return bps;
}

const COMPACT_HUB_SEEDS: readonly CompactHubSeed[] = [
  // ============================================================================
  // YEMEN — ALL 22 GOVERNORATES + KEY SEAPORTS, INDUSTRIAL HUBS & BORDER CROSSINGS
  // ============================================================================
  // 1. Amanat Al Asimah (Sana'a Capital Municipality)
  {
    hub_code: 'YE-SAH',
    slug: 'sanaa-hub',
    aliases: ['sanaa', 'amanat-al-asimah'],
    name_en: "Sana'a Capital (Amanat Al Asimah)",
    name_ar: 'أمانة العاصمة — صنعاء',
    country_iso2: 'YE',
    gov_en: "Sana'a Capital Municipality",
    gov_ar: 'أمانة العاصمة صنعاء',
    yemen_gov_id: 'YE-GOV-01',
    cat: 'GOVERNORATE_CAPITAL',
    facility_type: 'INLAND_HUB',
    tier: 1,
    region_zone: 'SANAA_NORTH',
    local_ccy: 'YER_SANAA',
    settle_ccy: 'YER_SANAA',
    lat: 15.3694,
    lng: 44.191,
    customs: true,
    dwell: 3,
    terrain: 'HIGHLAND_MOUNTAIN',
    summary_en: "Primary highland commercial distribution capital linking Al Hudaydah, Aden, Taiz, Amran, and Al-Wadiah corridors.",
    summary_ar: 'مركز التوزيع التجاري الرئيسي في المرتفعات ويربط ممرات الحديدة وعدن وتعز وعمران ومنفذ الوديعة.',
  },
  // 2. Sana'a Governorate (Surrounding Districts / Arhab / Bani Matar / Manakhah)
  {
    hub_code: 'YE-SAN',
    slug: 'sanaa-governorate',
    aliases: ['bani-matar', 'manakhah', 'sanaa-rural'],
    name_en: "Sana'a Governorate (Bani Matar / Manakhah)",
    name_ar: 'محافظة صنعاء (بني مطر / مناخة)',
    country_iso2: 'YE',
    gov_en: "Sana'a Governorate",
    gov_ar: 'محافظة صنعاء',
    yemen_gov_id: 'YE-GOV-02',
    cat: 'GOVERNORATE_CAPITAL',
    tier: 2,
    region_zone: 'SANAA_NORTH',
    local_ccy: 'YER_SANAA',
    settle_ccy: 'YER_SANAA',
    lat: 15.1667,
    lng: 43.95,
    terrain: 'HIGHLAND_MOUNTAIN',
    summary_en: "Surrounding Sana'a governorate agricultural & mountain-pass transit ring serving Manakhah and Red Sea approaches.",
    summary_ar: 'محافظة صنعاء وممرات مناخة وبني مطر الجبلية الرابطة بين العاصمة وساحل البحر الأحمر.',
  },
  // 3. Aden Governorate + Aden Port & Free Zone
  {
    hub_code: 'YE-ADE',
    slug: 'aden-port',
    aliases: ['aden', 'aden-container-terminal'],
    name_en: 'Aden Seaport & Container Terminal',
    name_ar: 'ميناء عدن ومحطة الحاويات',
    country_iso2: 'YE',
    gov_en: 'Aden',
    gov_ar: 'عدن',
    yemen_gov_id: 'YE-GOV-03',
    cat: 'SEAPORT',
    facility_type: 'SEAPORT',
    tier: 1,
    region_zone: 'ADEN_SOUTH',
    local_ccy: 'YER_ADEN',
    settle_ccy: 'YER_ADEN',
    lat: 12.7855,
    lng: 45.0187,
    customs: true,
    dwell: 6,
    terrain: 'PORT_TERMINAL',
    summary_en: 'Strategic deepwater container terminal and Aden Free Zone gateway serving southern, highland, and cross-border lanes.',
    summary_ar: 'محطة الحاويات الاستراتيجية والمنطقة الحرة في عدن لخدمة الممرات الجنوبية والوسطى والشحن الدولي.',
  },
  {
    hub_code: 'YE-AFZ',
    slug: 'aden-free-zone',
    name_en: 'Aden Free Zone & Caltex Logistics Park',
    name_ar: 'المنطقة الحرة عدن ومجمع كالتكس اللوجستي',
    country_iso2: 'YE',
    gov_en: 'Aden',
    gov_ar: 'عدن',
    yemen_gov_id: 'YE-GOV-03',
    cat: 'INDUSTRIAL_CITY',
    tier: 2,
    region_zone: 'ADEN_SOUTH',
    local_ccy: 'YER_ADEN',
    settle_ccy: 'YER_ADEN',
    lat: 12.838,
    lng: 45.036,
    customs: true,
    dwell: 4,
    terrain: 'COASTAL_HEAT',
    summary_en: 'Bonded warehousing, cold-storage park, and container stuffing zone serving Aden importers.',
    summary_ar: 'مستودعات جمركية ومجمع تبريد ومنطقة تفريغ حاويات لخدمة المستوردين في عدن.',
  },
  // 4. Taiz Governorate + Al-Hawban Industrial + Al Mokha Port
  {
    hub_code: 'YE-TAI',
    slug: 'taiz-hub',
    aliases: ['taiz'],
    name_en: 'Taiz City Hub',
    name_ar: 'تعز — المركز التجاري',
    country_iso2: 'YE',
    gov_en: 'Taiz',
    gov_ar: 'تعز',
    yemen_gov_id: 'YE-GOV-04',
    cat: 'GOVERNORATE_CAPITAL',
    facility_type: 'INLAND_HUB',
    tier: 1,
    region_zone: 'ADEN_SOUTH',
    local_ccy: 'YER_ADEN',
    settle_ccy: 'YER_ADEN',
    lat: 13.5779,
    lng: 44.0178,
    terrain: 'HIGHLAND_MOUNTAIN',
    summary_en: 'Major manufacturing and consumer-goods distribution node linking Aden, Al Mokha, and Ibb.',
    summary_ar: 'مركز صناعي وتجاري رئيسي لتوزيع السلع الاستهلاكية بين عدن والمخا وإب.',
  },
  {
    hub_code: 'YE-HWB',
    slug: 'taiz-al-hawban-industrial',
    name_en: 'Al-Hawban Industrial Zone (Taiz)',
    name_ar: 'المنطقة الصناعية الحوبان (تعز)',
    country_iso2: 'YE',
    gov_en: 'Taiz',
    gov_ar: 'تعز',
    yemen_gov_id: 'YE-GOV-04',
    cat: 'INDUSTRIAL_CITY',
    tier: 2,
    region_zone: 'SANAA_NORTH',
    local_ccy: 'YER_SANAA',
    settle_ccy: 'YER_SANAA',
    lat: 13.6195,
    lng: 44.0865,
    terrain: 'HIGHLAND_MOUNTAIN',
    summary_en: 'High-volume FMCG factories, flour mills, and national truck staging terminal east of Taiz.',
    summary_ar: 'مجمع المصانع والمطاحن ومحطة انطلاق الشاحنات الرئيسية شرق تعز.',
  },
  {
    hub_code: 'YE-MOK',
    slug: 'al-mokha-port',
    aliases: ['mocha-port'],
    name_en: 'Al Mokha Seaport',
    name_ar: 'ميناء المخا',
    country_iso2: 'YE',
    gov_en: 'Taiz',
    gov_ar: 'تعز',
    yemen_gov_id: 'YE-GOV-04',
    cat: 'SEAPORT',
    tier: 2,
    region_zone: 'ADEN_SOUTH',
    local_ccy: 'YER_ADEN',
    settle_ccy: 'YER_ADEN',
    lat: 13.3159,
    lng: 43.2498,
    customs: true,
    dwell: 5,
    terrain: 'COASTAL_HEAT',
    summary_en: 'Red Sea gateway port serving western Taiz and Bab al-Mandab coastal logistics.',
    summary_ar: 'ميناء البحر الأحمر الاستراتيجي لخدمة غرب تعز والساحل الغربي.',
  },
  // 5. Al Hudaydah Governorate + Al Saleef Port + Bajil Industrial
  {
    hub_code: 'YE-HOD',
    slug: 'al-hudaydah-port',
    aliases: ['hodeidah', 'hudaydah'],
    name_en: 'Al Hudaydah Seaport',
    name_ar: 'ميناء الحديدة',
    country_iso2: 'YE',
    gov_en: 'Al Hudaydah',
    gov_ar: 'الحديدة',
    yemen_gov_id: 'YE-GOV-05',
    cat: 'SEAPORT',
    facility_type: 'SEAPORT',
    tier: 1,
    region_zone: 'SANAA_NORTH',
    local_ccy: 'YER_SANAA',
    settle_ccy: 'YER_SANAA',
    lat: 14.798,
    lng: 42.9545,
    customs: true,
    dwell: 6,
    terrain: 'COASTAL_HEAT',
    summary_en: 'Primary Red Sea bulk grain, food staples, and container seaport feeding western and highland Yemen.',
    summary_ar: 'ميناء البحر الأحمر الرئيسي للحبوب والمواد الغذائية والحاويات المتجهة للمحافظات الغربية والمرتفعات.',
  },
  {
    hub_code: 'YE-SLF',
    slug: 'al-saleef-port',
    name_en: 'Al Saleef Bulk Port',
    name_ar: 'ميناء الصليف',
    country_iso2: 'YE',
    gov_en: 'Al Hudaydah',
    gov_ar: 'الحديدة',
    yemen_gov_id: 'YE-GOV-05',
    cat: 'SEAPORT',
    tier: 2,
    region_zone: 'SANAA_NORTH',
    local_ccy: 'YER_SANAA',
    settle_ccy: 'YER_SANAA',
    lat: 15.3081,
    lng: 42.6719,
    customs: true,
    dwell: 5,
    terrain: 'COASTAL_HEAT',
    summary_en: 'Deepwater Red Sea bulk grain, salt, and dry-bulk discharge terminal north of Al Hudaydah.',
    summary_ar: 'ميناء عميق لتفريغ الحبوب السائبة والبضائع الجافة شمال الحديدة.',
  },
  {
    hub_code: 'YE-BJL',
    slug: 'bajil-industrial',
    name_en: 'Bajil Industrial & Cement Hub',
    name_ar: 'باجل الصناعية (الحديدة)',
    country_iso2: 'YE',
    gov_en: 'Al Hudaydah',
    gov_ar: 'الحديدة',
    yemen_gov_id: 'YE-GOV-05',
    cat: 'INDUSTRIAL_CITY',
    tier: 3,
    region_zone: 'SANAA_NORTH',
    local_ccy: 'YER_SANAA',
    settle_ccy: 'YER_SANAA',
    lat: 15.0584,
    lng: 43.2851,
    terrain: 'COASTAL_HEAT',
    summary_en: 'Tihamah cement manufacturing and highway junction before the Manakhah mountain ascent.',
    summary_ar: 'مركز صناعة الإسمنت وتقاطع النقل البري في تهامة قبل صعود مرتفعات مناخة.',
  },
  // 6. Hadramaut Governorate (Al Mukalla, Seiyun, Ash Shihr, Al-Wadiah Border)
  {
    hub_code: 'YE-RIY',
    slug: 'al-mukalla-port',
    aliases: ['mukalla', 'hadramaut-port'],
    name_en: 'Al Mukalla Seaport (Hadramaut)',
    name_ar: 'ميناء المكلا (حضرموت)',
    country_iso2: 'YE',
    gov_en: 'Hadramaut',
    gov_ar: 'حضرموت',
    yemen_gov_id: 'YE-GOV-06',
    cat: 'SEAPORT',
    facility_type: 'SEAPORT',
    tier: 1,
    region_zone: 'ADEN_SOUTH',
    local_ccy: 'YER_ADEN',
    settle_ccy: 'YER_ADEN',
    lat: 14.5425,
    lng: 49.1242,
    customs: true,
    dwell: 5,
    terrain: 'PORT_TERMINAL',
    summary_en: 'Hadramaut Arabian Sea seaport connecting eastern corridors toward Seiyun, Al-Wadiah, Shahn, and Oman.',
    summary_ar: 'ميناء حضرموت على بحر العرب ويربط الممرات الشرقية باتجاه سيئون والوديعة ومنفذ شحن وعُمان.',
  },
  {
    hub_code: 'YE-GXF',
    slug: 'seiyun-hub',
    aliases: ['sayun'],
    name_en: 'Seiyun Valley Hub (Hadramaut)',
    name_ar: 'سيئون — وادي حضرموت',
    country_iso2: 'YE',
    gov_en: 'Hadramaut',
    gov_ar: 'حضرموت',
    yemen_gov_id: 'YE-GOV-06',
    cat: 'COMMERCIAL_HUB',
    tier: 2,
    region_zone: 'ADEN_SOUTH',
    local_ccy: 'YER_ADEN',
    settle_ccy: 'YER_ADEN',
    lat: 15.9432,
    lng: 48.7873,
    terrain: 'DESERT_HIGHWAY',
    summary_en: 'Wadi Hadramaut inland logistics crossroads linking Mukalla, Marib, and Al-Wadiah border convoys.',
    summary_ar: 'تقاطع النقل البري بوادي حضرموت بين المكلا ومأرب وقوافل منفذ الوديعة.',
  },
  {
    hub_code: 'YE-SHR',
    slug: 'ash-shihr-terminal',
    name_en: 'Ash Shihr Energy & Coastal Port',
    name_ar: 'ميناء الشحر النفطي والتجاري',
    country_iso2: 'YE',
    gov_en: 'Hadramaut',
    gov_ar: 'حضرموت',
    yemen_gov_id: 'YE-GOV-06',
    cat: 'SEAPORT',
    tier: 3,
    region_zone: 'ADEN_SOUTH',
    local_ccy: 'YER_ADEN',
    settle_ccy: 'YER_ADEN',
    lat: 14.7594,
    lng: 49.6064,
    customs: true,
    dwell: 4,
    terrain: 'COASTAL_HEAT',
    summary_en: 'Hadramaut coastal export terminal and tanker staging hub along the Mukalla–Al Mahrah highway.',
    summary_ar: 'ميناء الشحر الساحلي ومحطة الصهاريج على الطريق الدولي نحو المهرة.',
  },
  {
    hub_code: 'YE-WAD',
    slug: 'al-wadeeah-border',
    aliases: ['al-wadiah-border', 'wadiah'],
    name_en: 'Al-Wadiah Land Border (YE ↔ SA)',
    name_ar: 'منفذ الوديعة البري (اليمن ↔ السعودية)',
    country_iso2: 'YE',
    gov_en: 'Hadramaut',
    gov_ar: 'حضرموت',
    yemen_gov_id: 'YE-GOV-06',
    cat: 'LAND_BORDER',
    facility_type: 'BORDER_CROSSING',
    tier: 1,
    region_zone: 'GCC_CORRIDOR',
    local_ccy: 'SAR',
    settle_ccy: 'SAR',
    lat: 16.9522,
    lng: 47.0689,
    customs: true,
    dwell: 8,
    terrain: 'DESERT_HIGHWAY',
    border_partner: 'SA',
    summary_en: 'Primary active Yemen–Saudi Arabia commercial land border crossing with 24/7 customs clearance and cross-dock yards.',
    summary_ar: 'المنفذ البري التجاري الرئيسي بين اليمن والمملكة العربية السعودية مع ساحات التخليص والتبادل الجمركي.',
  },
  // 7. Ibb Governorate + Yarim
  {
    hub_code: 'YE-IBB',
    slug: 'ibb-hub',
    aliases: ['ibb'],
    name_en: 'Ibb Governorate Hub',
    name_ar: 'إب — المحور المركزي',
    country_iso2: 'YE',
    gov_en: 'Ibb',
    gov_ar: 'إب',
    yemen_gov_id: 'YE-GOV-07',
    cat: 'GOVERNORATE_CAPITAL',
    facility_type: 'INLAND_HUB',
    tier: 1,
    region_zone: 'SANAA_NORTH',
    local_ccy: 'YER_SANAA',
    settle_ccy: 'YER_SANAA',
    lat: 13.9667,
    lng: 44.1833,
    terrain: 'HIGHLAND_MOUNTAIN',
    summary_en: 'Central highland agricultural and retail freight hub along the Aden–Taiz–Sana’a trunk highway.',
    summary_ar: 'محور نقل زراعي وتجاري مركزي على خط عدن — تعز — صنعاء.',
  },
  {
    hub_code: 'YE-YRM',
    slug: 'yarim-hub',
    name_en: 'Yarim Pass Transit Hub (Ibb)',
    name_ar: 'يريم — ممر سمارة (إب)',
    country_iso2: 'YE',
    gov_en: 'Ibb',
    gov_ar: 'إب',
    yemen_gov_id: 'YE-GOV-07',
    cat: 'COMMERCIAL_HUB',
    tier: 3,
    region_zone: 'SANAA_NORTH',
    local_ccy: 'YER_SANAA',
    settle_ccy: 'YER_SANAA',
    lat: 14.298,
    lng: 44.3779,
    terrain: 'HIGHLAND_MOUNTAIN',
    summary_en: 'High-altitude Samarah Pass staging point for heavy flatbeds traversing between Ibb and Dhamar.',
    summary_ar: 'نقطة انطلاق الشاحنات الثقيلة على ممر نقيل سمارة بين إب وذمار.',
  },
  // 8. Dhamar Governorate + Ma'bar
  {
    hub_code: 'YE-DHM',
    slug: 'dhamar-hub',
    aliases: ['dhamar'],
    name_en: 'Dhamar Governorate Hub',
    name_ar: 'ذمار — المركز اللوجستي',
    country_iso2: 'YE',
    gov_en: 'Dhamar',
    gov_ar: 'ذمار',
    yemen_gov_id: 'YE-GOV-08',
    cat: 'GOVERNORATE_CAPITAL',
    facility_type: 'INLAND_HUB',
    tier: 2,
    region_zone: 'SANAA_NORTH',
    local_ccy: 'YER_SANAA',
    settle_ccy: 'YER_SANAA',
    lat: 14.5427,
    lng: 44.4051,
    terrain: 'HIGHLAND_MOUNTAIN',
    summary_en: "Highland plateau distribution hub serving Dhamar, Al Bayda, and Sana'a southern gateway.",
    summary_ar: 'مركز توزيع الهضبة الوسطى لخدمة ذمار والبيضاء والبوابة الجنوبية لصنعاء.',
  },
  {
    hub_code: 'YE-MBR',
    slug: 'mabar-hub',
    name_en: "Ma'bar Logistics Corridor (Dhamar)",
    name_ar: 'معبر — محطة شحن (ذمار)',
    country_iso2: 'YE',
    gov_en: 'Dhamar',
    gov_ar: 'ذمار',
    yemen_gov_id: 'YE-GOV-08',
    cat: 'COMMERCIAL_HUB',
    tier: 3,
    region_zone: 'SANAA_NORTH',
    local_ccy: 'YER_SANAA',
    settle_ccy: 'YER_SANAA',
    lat: 14.7921,
    lng: 44.2896,
    terrain: 'HIGHLAND_MOUNTAIN',
    summary_en: "Consolidated cold-storage and agricultural wholesale junction south of Sana'a.",
    summary_ar: 'مركز تجاري ومخازن مبردة على المدخل الجنوبي لصنعاء.',
  },
  // 9. Marib Governorate + Safer Energy
  {
    hub_code: 'YE-MAR',
    slug: 'marib-hub',
    aliases: ['marib'],
    name_en: 'Marib City & Corridor Hub',
    name_ar: 'مأرب — محور الطاقة والعبور',
    country_iso2: 'YE',
    gov_en: 'Marib',
    gov_ar: 'مأرب',
    yemen_gov_id: 'YE-GOV-09',
    cat: 'GOVERNORATE_CAPITAL',
    facility_type: 'ENERGY_HUB',
    tier: 1,
    region_zone: 'ADEN_SOUTH',
    local_ccy: 'YER_ADEN',
    settle_ccy: 'SAR',
    lat: 15.4542,
    lng: 45.3269,
    terrain: 'DESERT_HIGHWAY',
    summary_en: 'Strategic energy, LPG/fuel-tanker, and eastern corridor staging hub en route to Al-Wadiah.',
    summary_ar: 'محور الطاقة وصهاريج الوقود والانطلاق الشرقي الرئيسي نحو منفذ الوديعة.',
  },
  {
    hub_code: 'YE-SFR',
    slug: 'safer-energy-terminal',
    name_en: 'Safer Oil & Gas Logistics Terminal',
    name_ar: 'محطة صافر للنفط والغاز (مأرب)',
    country_iso2: 'YE',
    gov_en: 'Marib',
    gov_ar: 'مأرب',
    yemen_gov_id: 'YE-GOV-09',
    cat: 'INDUSTRIAL_CITY',
    tier: 3,
    region_zone: 'ADEN_SOUTH',
    local_ccy: 'YER_ADEN',
    settle_ccy: 'SAR',
    lat: 15.569,
    lng: 45.804,
    terrain: 'DESERT_HIGHWAY',
    summary_en: 'National LPG filling and fuel-tanker loading complex feeding Yemen domestic energy lanes.',
    summary_ar: 'مجمع تعبئة الغاز المنزلي وتحميل صهاريج الوقود لتموين المحافظات اليمنية.',
  },
  // 10. Al Mahrah Governorate (Al Ghaydah, Nishtun Port, Shahn Border, Sarfait Border)
  {
    hub_code: 'YE-GHY',
    slug: 'al-ghaydah-hub',
    aliases: ['ghaydah', 'al-mahrah'],
    name_en: 'Al Ghaydah (Al Mahrah Capital)',
    name_ar: 'الغيضة (عاصمة المهرة)',
    country_iso2: 'YE',
    gov_en: 'Al Mahrah',
    gov_ar: 'المهرة',
    yemen_gov_id: 'YE-GOV-10',
    cat: 'GOVERNORATE_CAPITAL',
    tier: 2,
    region_zone: 'ADEN_SOUTH',
    local_ccy: 'YER_ADEN',
    settle_ccy: 'SAR',
    lat: 16.2079,
    lng: 52.176,
    terrain: 'COASTAL_HEAT',
    summary_en: 'Eastern governorate capital connecting Nishtun Seaport with Shahn and Sarfait Oman border routes.',
    summary_ar: 'عاصمة محافظة المهرة ومركز الربط بين ميناء نشطون ومنفذي شحن وصرفيت.',
  },
  {
    hub_code: 'YE-NSH',
    slug: 'nishtun-port',
    name_en: 'Nishtun Seaport (Al Mahrah)',
    name_ar: 'ميناء نشطون (المهرة)',
    country_iso2: 'YE',
    gov_en: 'Al Mahrah',
    gov_ar: 'المهرة',
    yemen_gov_id: 'YE-GOV-10',
    cat: 'SEAPORT',
    tier: 2,
    region_zone: 'ADEN_SOUTH',
    local_ccy: 'YER_ADEN',
    settle_ccy: 'USD',
    lat: 15.8225,
    lng: 52.2389,
    customs: true,
    dwell: 5,
    terrain: 'PORT_TERMINAL',
    summary_en: 'Eastern Arabian Sea general-cargo and fisheries seaport serving Al Mahrah and Hadramaut.',
    summary_ar: 'ميناء المهرة البحري للبضائع العامة والمنتجات السمكية.',
  },
  {
    hub_code: 'YE-SHN',
    slug: 'shahn-border',
    aliases: ['shahan-border'],
    name_en: 'Shahn Land Border (YE ↔ OM)',
    name_ar: 'منفذ شحن البري (اليمن ↔ عُمان)',
    country_iso2: 'YE',
    gov_en: 'Al Mahrah',
    gov_ar: 'المهرة',
    yemen_gov_id: 'YE-GOV-10',
    cat: 'LAND_BORDER',
    facility_type: 'BORDER_CROSSING',
    tier: 1,
    region_zone: 'GCC_CORRIDOR',
    local_ccy: 'OMR',
    settle_ccy: 'USD',
    lat: 17.7751,
    lng: 52.4956,
    customs: true,
    dwell: 6,
    terrain: 'DESERT_HIGHWAY',
    border_partner: 'OM',
    summary_en: 'Primary Yemen–Oman commercial desert land border paired with Al-Mazyunah for Salalah & UAE re-exports.',
    summary_ar: 'المنفذ البري التجاري الرئيسي بين اليمن وعُمان المقابل لمنفذ المزيونة لشحنات صلالة والإمارات.',
  },
  {
    hub_code: 'YE-SRF',
    slug: 'sarfait-border',
    name_en: 'Sarfait Coastal Border (YE ↔ OM)',
    name_ar: 'منفذ صرفيت البري (اليمن ↔ عُمان)',
    country_iso2: 'YE',
    gov_en: 'Al Mahrah',
    gov_ar: 'المهرة',
    yemen_gov_id: 'YE-GOV-10',
    cat: 'LAND_BORDER',
    tier: 2,
    region_zone: 'GCC_CORRIDOR',
    local_ccy: 'OMR',
    settle_ccy: 'USD',
    lat: 16.6889,
    lng: 53.0958,
    customs: true,
    dwell: 5,
    terrain: 'HIGHLAND_MOUNTAIN',
    border_partner: 'OM',
    summary_en: 'Southern coastal Yemen–Oman crossing linking Hawf / Al Ghaydah directly with Dhofar & Salalah.',
    summary_ar: 'منفذ صرفيت الساحلي بين المهرة وظفار على الطريق المباشر إلى صلالة.',
  },
  // 11. Shabwah Governorate (Ataq, Balhaf / Bir Ali)
  {
    hub_code: 'YE-AXK',
    slug: 'ataq-hub',
    aliases: ['shabwah', 'ataq'],
    name_en: 'Ataq (Shabwah Capital)',
    name_ar: 'عتق (عاصمة شبوة)',
    country_iso2: 'YE',
    gov_en: 'Shabwah',
    gov_ar: 'شبوة',
    yemen_gov_id: 'YE-GOV-11',
    cat: 'GOVERNORATE_CAPITAL',
    tier: 2,
    region_zone: 'ADEN_SOUTH',
    local_ccy: 'YER_ADEN',
    settle_ccy: 'YER_ADEN',
    lat: 14.5377,
    lng: 46.8319,
    terrain: 'DESERT_HIGHWAY',
    summary_en: 'Shabwah inland transport junction linking Aden, Abyan, Marib, and Hadramaut highways.',
    summary_ar: 'عاصمة محافظة شبوة ونقطة الوصل الاستراتيجية بين عدن ومأرب وحضرموت.',
  },
  {
    hub_code: 'YE-BLH',
    slug: 'balhaf-bir-ali-port',
    name_en: 'Balhaf / Bir Ali Coastal Terminal',
    name_ar: 'ميناء بلحاف وبئر علي (شبوة)',
    country_iso2: 'YE',
    gov_en: 'Shabwah',
    gov_ar: 'شبوة',
    yemen_gov_id: 'YE-GOV-11',
    cat: 'SEAPORT',
    tier: 3,
    region_zone: 'ADEN_SOUTH',
    local_ccy: 'YER_ADEN',
    settle_ccy: 'YER_ADEN',
    lat: 13.9912,
    lng: 48.1864,
    terrain: 'COASTAL_HEAT',
    summary_en: 'Arabian Sea energy and coastal fisheries corridor hub between Aden and Al Mukalla.',
    summary_ar: 'محور الطاقة والساحل البحري بين عدن والمكلا.',
  },
  // 12. Abyan Governorate (Zinjibar, Shuqrah)
  {
    hub_code: 'YE-ZJB',
    slug: 'zinjibar-hub',
    aliases: ['abyan', 'zinjibar'],
    name_en: 'Zinjibar (Abyan Capital)',
    name_ar: 'زنجبار (عاصمة أبين)',
    country_iso2: 'YE',
    gov_en: 'Abyan',
    gov_ar: 'أبين',
    yemen_gov_id: 'YE-GOV-12',
    cat: 'GOVERNORATE_CAPITAL',
    tier: 2,
    region_zone: 'ADEN_SOUTH',
    local_ccy: 'YER_ADEN',
    settle_ccy: 'YER_ADEN',
    lat: 13.1287,
    lng: 45.3807,
    terrain: 'COASTAL_HEAT',
    summary_en: 'Abyan agricultural delta and eastern coastal exit corridor out of Aden.',
    summary_ar: 'عاصمة أبين ومركز النقل الزراعي على البوابة الشرقية لعدن.',
  },
  {
    hub_code: 'YE-SHQ',
    slug: 'shuqrah-hub',
    name_en: 'Shuqrah Coastal Staging Hub (Abyan)',
    name_ar: 'شقرة الساحلية (أبين)',
    country_iso2: 'YE',
    gov_en: 'Abyan',
    gov_ar: 'أبين',
    yemen_gov_id: 'YE-GOV-12',
    cat: 'COMMERCIAL_HUB',
    tier: 3,
    region_zone: 'ADEN_SOUTH',
    local_ccy: 'YER_ADEN',
    settle_ccy: 'YER_ADEN',
    lat: 13.3574,
    lng: 45.6942,
    terrain: 'COASTAL_HEAT',
    summary_en: 'Coastal highway waypoint and seafood cold-chain hub on the Aden–Shabwah route.',
    summary_ar: 'محطة الساحل وسلاسل التبريد السمكية على خط عدن — شبوة.',
  },
  // 13. Lahij Governorate (Al Houta, Al Anad)
  {
    hub_code: 'YE-LJH',
    slug: 'al-houta-hub',
    aliases: ['lahij', 'lahj', 'al-hawta'],
    name_en: 'Al Houta (Lahij Capital)',
    name_ar: 'الحوطة (عاصمة لحج)',
    country_iso2: 'YE',
    gov_en: 'Lahij',
    gov_ar: 'لحج',
    yemen_gov_id: 'YE-GOV-13',
    cat: 'GOVERNORATE_CAPITAL',
    tier: 2,
    region_zone: 'ADEN_SOUTH',
    local_ccy: 'YER_ADEN',
    settle_ccy: 'YER_ADEN',
    lat: 13.0622,
    lng: 44.8819,
    terrain: 'COASTAL_HEAT',
    summary_en: 'Northern logistics gateway of Aden serving Lahij industrial plants and northbound convoys.',
    summary_ar: 'البوابة الشمالية لعدن لخدمة مصانع لحج والقوافل المتجهة شمالاً.',
  },
  {
    hub_code: 'YE-AND',
    slug: 'al-anad-logistics',
    name_en: 'Al-Anad Highway Junction (Lahij)',
    name_ar: 'تقاطع العند اللوجستي (لحج)',
    country_iso2: 'YE',
    gov_en: 'Lahij',
    gov_ar: 'لحج',
    yemen_gov_id: 'YE-GOV-13',
    cat: 'COMMERCIAL_HUB',
    tier: 3,
    region_zone: 'ADEN_SOUTH',
    local_ccy: 'YER_ADEN',
    settle_ccy: 'YER_ADEN',
    lat: 13.1753,
    lng: 44.7731,
    terrain: 'DESERT_HIGHWAY',
    summary_en: 'Primary highway split north of Aden dividing Taiz-bound and Al Dhale’-bound truck lanes.',
    summary_ar: 'التقاطع الرئيسي شمال عدن لتفريع الشاحنات نحو تعز والضالع.',
  },
  // 14. Al Dhale' Governorate + Qa'atabah
  {
    hub_code: 'YE-DHL',
    slug: 'al-dhale-hub',
    aliases: ['dhale', 'ad-dali'],
    name_en: "Al Dhale' Governorate Hub",
    name_ar: 'الضالع — المركز اللوجستي',
    country_iso2: 'YE',
    gov_en: "Al Dhale'",
    gov_ar: 'الضالع',
    yemen_gov_id: 'YE-GOV-14',
    cat: 'GOVERNORATE_CAPITAL',
    tier: 2,
    region_zone: 'ADEN_SOUTH',
    local_ccy: 'YER_ADEN',
    settle_ccy: 'YER_ADEN',
    lat: 13.6957,
    lng: 44.7314,
    terrain: 'HIGHLAND_MOUNTAIN',
    summary_en: "Highland transit hub on the central Aden–Al Dhale'–Ibb–Sana'a artery.",
    summary_ar: 'محور عبور جبلي رئيسي على الشريان المركزي عدن — الضالع — إب — صنعاء.',
  },
  {
    hub_code: 'YE-QTB',
    slug: 'qaatabah-hub',
    name_en: "Qa'atabah Transit Station (Al Dhale')",
    name_ar: 'قعطبة (الضالع)',
    country_iso2: 'YE',
    gov_en: "Al Dhale'",
    gov_ar: 'الضالع',
    yemen_gov_id: 'YE-GOV-14',
    cat: 'COMMERCIAL_HUB',
    tier: 3,
    region_zone: 'ADEN_SOUTH',
    local_ccy: 'YER_ADEN',
    settle_ccy: 'YER_ADEN',
    lat: 13.8414,
    lng: 44.6967,
    terrain: 'HIGHLAND_MOUNTAIN',
    summary_en: "Commercial staging point between Al Dhale' and Ibb highland corridors.",
    summary_ar: 'نقطة عبور تجارية بين الضالع وإب.',
  },
  // 15. Al Bayda Governorate + Rada'a
  {
    hub_code: 'YE-BYD',
    slug: 'al-bayda-hub',
    aliases: ['bayda'],
    name_en: 'Al Bayda Governorate Hub',
    name_ar: 'البيضاء — المركز التجاري',
    country_iso2: 'YE',
    gov_en: 'Al Bayda',
    gov_ar: 'البيضاء',
    yemen_gov_id: 'YE-GOV-15',
    cat: 'GOVERNORATE_CAPITAL',
    tier: 2,
    region_zone: 'SANAA_NORTH',
    local_ccy: 'YER_SANAA',
    settle_ccy: 'YER_SANAA',
    lat: 13.9852,
    lng: 45.5727,
    terrain: 'HIGHLAND_MOUNTAIN',
    summary_en: 'Central-south crossroads bridging Abyan, Shabwah, Marib, and Dhamar trade lanes.',
    summary_ar: 'محور وسط اليمن الرابط بين طرق أبين وشبوة ومأرب وذمار.',
  },
  {
    hub_code: 'YE-RDA',
    slug: 'radaa-hub',
    name_en: "Rada'a Commercial Hub (Al Bayda)",
    name_ar: 'رداع (البيضاء)',
    country_iso2: 'YE',
    gov_en: 'Al Bayda',
    gov_ar: 'البيضاء',
    yemen_gov_id: 'YE-GOV-15',
    cat: 'COMMERCIAL_HUB',
    tier: 3,
    region_zone: 'SANAA_NORTH',
    local_ccy: 'YER_SANAA',
    settle_ccy: 'YER_SANAA',
    lat: 14.4126,
    lng: 44.8396,
    terrain: 'HIGHLAND_MOUNTAIN',
    summary_en: "Busy inland dry-cargo interchange linking Dhamar and eastern Al Bayda.",
    summary_ar: 'مركز تبادل بضائع داخلي حيوي بين ذمار وشرق البيضاء.',
  },
  // 16. Hajjah Governorate + Haradh Border + Midi Port
  {
    hub_code: 'YE-HJJ',
    slug: 'hajjah-hub',
    aliases: ['hajjah'],
    name_en: 'Hajjah Governorate Hub',
    name_ar: 'حجة — المركز الجبلي',
    country_iso2: 'YE',
    gov_en: 'Hajjah',
    gov_ar: 'حجة',
    yemen_gov_id: 'YE-GOV-16',
    cat: 'GOVERNORATE_CAPITAL',
    tier: 2,
    region_zone: 'SANAA_NORTH',
    local_ccy: 'YER_SANAA',
    settle_ccy: 'YER_SANAA',
    lat: 15.6917,
    lng: 43.6028,
    terrain: 'HIGHLAND_MOUNTAIN',
    summary_en: 'Northwestern mountain capital serving Amran, Tihamah coastal roads, and Hajjah markets.',
    summary_ar: 'عاصمة محافظة حجة الجبلية لخدمة الطرق الرابطة بين عمران وسهل تهامة.',
  },
  {
    hub_code: 'YE-HRD',
    slug: 'haradh-border',
    aliases: ['harad-border'],
    name_en: 'Haradh Land Border (YE ↔ SA West)',
    name_ar: 'منفذ حرض البري (اليمن ↔ السعودية)',
    country_iso2: 'YE',
    gov_en: 'Hajjah',
    gov_ar: 'حجة',
    yemen_gov_id: 'YE-GOV-16',
    cat: 'LAND_BORDER',
    tier: 1,
    region_zone: 'GCC_CORRIDOR',
    local_ccy: 'SAR',
    settle_ccy: 'SAR',
    lat: 16.4044,
    lng: 43.0772,
    customs: true,
    dwell: 9,
    terrain: 'COASTAL_HEAT',
    border_partner: 'SA',
    summary_en: 'Western Red Sea Yemen–Saudi crossing paired with Al-Tuwal (Jazan corridor). Verify live lane clearance status.',
    summary_ar: 'المنفذ البري الغربي بين اليمن والسعودية المقابل لمنفذ الطوال (ممر جازان). يُرجى التحقق من حالة العبور.',
  },
  {
    hub_code: 'YE-MDI',
    slug: 'midi-port',
    name_en: 'Midi Coastal Port (Hajjah)',
    name_ar: 'ميناء ميدي (حجة)',
    country_iso2: 'YE',
    gov_en: 'Hajjah',
    gov_ar: 'حجة',
    yemen_gov_id: 'YE-GOV-16',
    cat: 'SEAPORT',
    tier: 3,
    region_zone: 'ADEN_SOUTH',
    local_ccy: 'YER_ADEN',
    settle_ccy: 'SAR',
    lat: 16.3197,
    lng: 42.8114,
    terrain: 'COASTAL_HEAT',
    summary_en: 'Far-northwestern Red Sea coastal port on the Hajjah coastline.',
    summary_ar: 'ميناء ساحلي في أقصى شمال غرب البحر الأحمر بمحافظة حجة.',
  },
  // 17. Amran Governorate
  {
    hub_code: 'YE-AMR',
    slug: 'amran-hub',
    aliases: ['amran'],
    name_en: 'Amran Industrial & Governorate Hub',
    name_ar: 'عمران — المركز الصناعي',
    country_iso2: 'YE',
    gov_en: 'Amran',
    gov_ar: 'عمران',
    yemen_gov_id: 'YE-GOV-17',
    cat: 'GOVERNORATE_CAPITAL',
    tier: 2,
    region_zone: 'SANAA_NORTH',
    local_ccy: 'YER_SANAA',
    settle_ccy: 'YER_SANAA',
    lat: 15.6594,
    lng: 43.9439,
    terrain: 'HIGHLAND_MOUNTAIN',
    summary_en: "Northern cement & construction freight hub immediately north of Sana'a along the Sa'dah highway.",
    summary_ar: 'مركز صناعة الإسمنت ومواد البناء شمال صنعاء على خط صعدة.',
  },
  // 18. Sa'dah Governorate + Alab / Baqim Border
  {
    hub_code: 'YE-SDH',
    slug: 'sadah-hub',
    aliases: ['saada', 'sadah'],
    name_en: "Sa'dah Governorate Hub",
    name_ar: 'صعدة — المحور الشمالي',
    country_iso2: 'YE',
    gov_en: "Sa'dah",
    gov_ar: 'صعدة',
    yemen_gov_id: 'YE-GOV-18',
    cat: 'GOVERNORATE_CAPITAL',
    tier: 2,
    region_zone: 'SANAA_NORTH',
    local_ccy: 'YER_SANAA',
    settle_ccy: 'YER_SANAA',
    lat: 16.9402,
    lng: 43.7639,
    terrain: 'HIGHLAND_MOUNTAIN',
    summary_en: "Northern highland fruit, produce, and commercial distribution hub serving Sa'dah markets.",
    summary_ar: 'مركز التوزيع التجاري والزراعي في المرتفعات الشمالية بمحافظة صعدة.',
  },
  {
    hub_code: 'YE-ALB',
    slug: 'alab-border',
    name_en: 'Alab / Baqim Border (YE ↔ SA Asir)',
    name_ar: 'منفذ علب / باقم (اليمن ↔ السعودية)',
    country_iso2: 'YE',
    gov_en: "Sa'dah",
    gov_ar: 'صعدة',
    yemen_gov_id: 'YE-GOV-18',
    cat: 'LAND_BORDER',
    tier: 3,
    region_zone: 'GCC_CORRIDOR',
    local_ccy: 'SAR',
    settle_ccy: 'SAR',
    lat: 17.4608,
    lng: 43.4714,
    customs: true,
    dwell: 9,
    terrain: 'HIGHLAND_MOUNTAIN',
    border_partner: 'SA',
    summary_en: "Highland Yemen–Saudi crossing connecting northern Sa'dah toward Dhahran Al Janoub & Abha.",
    summary_ar: 'منفذ جبلي بين شمال صعدة ومنطقة عسير السعودية.',
  },
  // 19. Al Jawf Governorate (Al Hazm + Al-Buq' Border)
  {
    hub_code: 'YE-JWF',
    slug: 'al-hazm-hub',
    aliases: ['al-jawf', 'hazm'],
    name_en: 'Al Hazm (Al Jawf Capital)',
    name_ar: 'الحزم (عاصمة الجوف)',
    country_iso2: 'YE',
    gov_en: 'Al Jawf',
    gov_ar: 'الجوف',
    yemen_gov_id: 'YE-GOV-19',
    cat: 'GOVERNORATE_CAPITAL',
    tier: 2,
    region_zone: 'SANAA_NORTH',
    local_ccy: 'YER_SANAA',
    settle_ccy: 'YER_SANAA',
    lat: 16.1641,
    lng: 44.7769,
    terrain: 'DESERT_HIGHWAY',
    summary_en: 'Northeastern desert plateau hub linking Amran, Marib, and Al-Buq’ border corridors.',
    summary_ar: 'مركز النقل الصحراوي الشمالي الشرقي بين عمران ومأرب ومنفذ البقع.',
  },
  {
    hub_code: 'YE-BUQ',
    slug: 'al-buq-border',
    name_en: "Al-Buq' / Al-Khadra Border (YE ↔ SA Najran)",
    name_ar: 'منفذ البقع / الخضراء (اليمن ↔ نجران)',
    country_iso2: 'YE',
    gov_en: 'Al Jawf',
    gov_ar: 'الجوف',
    yemen_gov_id: 'YE-GOV-19',
    cat: 'LAND_BORDER',
    tier: 2,
    region_zone: 'GCC_CORRIDOR',
    local_ccy: 'SAR',
    settle_ccy: 'SAR',
    lat: 17.3406,
    lng: 44.5789,
    customs: true,
    dwell: 8,
    terrain: 'DESERT_HIGHWAY',
    border_partner: 'SA',
    summary_en: "Desert land crossing connecting Al Jawf & northern Yemen with Najran, Saudi Arabia.",
    summary_ar: 'منفذ بري صحراوي يربط الجوف وشمال اليمن بمنطقة نجران السعودية.',
  },
  // 20. Al Mahwit Governorate
  {
    hub_code: 'YE-MHW',
    slug: 'al-mahwit-hub',
    aliases: ['mahwit'],
    name_en: 'Al Mahwit Governorate Hub',
    name_ar: 'المحويت — المركز الجبلي',
    country_iso2: 'YE',
    gov_en: 'Al Mahwit',
    gov_ar: 'المحويت',
    yemen_gov_id: 'YE-GOV-20',
    cat: 'GOVERNORATE_CAPITAL',
    tier: 2,
    region_zone: 'SANAA_NORTH',
    local_ccy: 'YER_SANAA',
    settle_ccy: 'YER_SANAA',
    lat: 15.4701,
    lng: 43.5448,
    terrain: 'HIGHLAND_MOUNTAIN',
    summary_en: "Steep western escarpment coffee & retail supply hub between Sana'a and Tihamah.",
    summary_ar: 'عاصمة المحويت الجبلية لنقل البن والإمدادات بين صنعاء وتهامة.',
  },
  // 21. Raymah Governorate (Al Jabin)
  {
    hub_code: 'YE-RYM',
    slug: 'al-jabin-hub',
    aliases: ['raymah', 'al-jabin'],
    name_en: 'Al Jabin (Raymah Capital)',
    name_ar: 'الجبين (عاصمة ريمة)',
    country_iso2: 'YE',
    gov_en: 'Raymah',
    gov_ar: 'ريمة',
    yemen_gov_id: 'YE-GOV-21',
    cat: 'GOVERNORATE_CAPITAL',
    tier: 2,
    region_zone: 'SANAA_NORTH',
    local_ccy: 'YER_SANAA',
    settle_ccy: 'YER_SANAA',
    lat: 14.6853,
    lng: 43.6156,
    terrain: 'HIGHLAND_MOUNTAIN',
    summary_en: 'Mountainous governorate hub requiring light-to-medium Dyna / rigid trucks for terraced passes.',
    summary_ar: 'عاصمة محافظة ريمة الجبلية وتتطلب شاحنات دينا ومتوسطة للممرات الجبلية الوعرة.',
  },
  // 22. Socotra Archipelago Governorate (Hadibu — Sea/Air Feeder)
  {
    hub_code: 'YE-SOC',
    slug: 'socotra-hadibu',
    aliases: ['socotra', 'hadibu'],
    name_en: 'Hadibu Port & Terminal (Socotra Island)',
    name_ar: 'حديبو — أرخبيل سقطرى (منفذ بحري/جوي)',
    country_iso2: 'YE',
    gov_en: 'Socotra',
    gov_ar: 'سقطرى',
    yemen_gov_id: 'YE-GOV-22',
    cat: 'SEAPORT',
    tier: 1,
    region_zone: 'ADEN_SOUTH',
    local_ccy: 'YER_ADEN',
    settle_ccy: 'USD',
    lat: 12.6488,
    lng: 54.0189,
    customs: true,
    dwell: 12,
    terrain: 'ISLAND_SEA_AIR',
    sea_feeder: true,
    summary_en: 'Indian Ocean archipelago governorate served via Aden, Al Mukalla, or Salalah coastal sea/air cargo feeders.',
    summary_ar: 'محافظة أرخبيل سقطرى وتُخدم عبر سفن الشحن الساحلي والشحن الجوي من عدن والمكلا وصلالة.',
  },

  // ============================================================================
  // SAUDI ARABIA (SA) — MAJOR CITIES, SEAPORTS, DRY PORTS, INDUSTRIAL & BORDERS
  // ============================================================================
  {
    hub_code: 'SA-RUH',
    slug: 'riyadh-dry-port',
    aliases: ['riyadh'],
    name_en: 'Riyadh Dry Port & Logistics Park',
    name_ar: 'الرياض — الميناء الجاف',
    country_iso2: 'SA',
    gov_en: 'Riyadh Province',
    gov_ar: 'منطقة الرياض',
    cat: 'DRY_PORT',
    facility_type: 'DRY_PORT',
    tier: 1,
    region_zone: 'GCC_CORRIDOR',
    local_ccy: 'SAR',
    settle_ccy: 'SAR',
    lat: 24.6408,
    lng: 46.7728,
    customs: true,
    dwell: 4,
    terrain: 'DESERT_HIGHWAY',
    summary_en: 'Central Saudi dry port and consolidated GCC export dispatch hub feeding Yemen and Gulf lanes.',
    summary_ar: 'الميناء الجاف المركزي في الرياض ومركز تجميع صادرات الخليج نحو اليمن.',
  },
  {
    hub_code: 'SA-JED',
    slug: 'jeddah-seaport',
    aliases: ['jeddah', 'jeddah-islamic-port'],
    name_en: 'Jeddah Islamic Seaport',
    name_ar: 'ميناء جدة الإسلامي',
    country_iso2: 'SA',
    gov_en: 'Makkah Province',
    gov_ar: 'منطقة مكة المكرمة',
    cat: 'SEAPORT',
    facility_type: 'SEAPORT',
    tier: 1,
    region_zone: 'GCC_CORRIDOR',
    local_ccy: 'SAR',
    settle_ccy: 'SAR',
    lat: 21.4858,
    lng: 39.1925,
    customs: true,
    dwell: 5,
    terrain: 'COASTAL_HEAT',
    summary_en: 'Red Sea deepwater megaport feeding cold-chain pharmaceuticals, containers, and re-exports to Yemen.',
    summary_ar: 'ميناء جدة الإسلامي على البحر الأحمر لتغذية سلاسل التبريد وإعادة التصدير نحو اليمن.',
  },
  {
    hub_code: 'SA-DMM',
    slug: 'dammam-port',
    aliases: ['dammam', 'king-abdulaziz-port'],
    name_en: 'Dammam (King Abdulaziz Port)',
    name_ar: 'الدمام — ميناء الملك عبدالعزيز',
    country_iso2: 'SA',
    gov_en: 'Eastern Province',
    gov_ar: 'المنطقة الشرقية',
    cat: 'SEAPORT',
    tier: 1,
    region_zone: 'GCC_CORRIDOR',
    local_ccy: 'SAR',
    settle_ccy: 'SAR',
    lat: 26.4711,
    lng: 50.1931,
    customs: true,
    dwell: 4,
    terrain: 'COASTAL_HEAT',
    summary_en: 'Arabian Gulf premier container port rail-linked to Riyadh and cross-border lanes into Bahrain, Qatar, and Kuwait.',
    summary_ar: 'ميناء الخليج العربي الرئيسي المرتبط بالرياض وممرات البحرين وقطر والكويت.',
  },
  {
    hub_code: 'SA-JUB',
    slug: 'jubail-industrial-port',
    name_en: 'Jubail Industrial City & Port',
    name_ar: 'مدينة وميناء الجبيل الصناعي',
    country_iso2: 'SA',
    gov_en: 'Eastern Province',
    gov_ar: 'المنطقة الشرقية',
    cat: 'INDUSTRIAL_CITY',
    tier: 2,
    region_zone: 'GCC_CORRIDOR',
    local_ccy: 'SAR',
    settle_ccy: 'SAR',
    lat: 27.0174,
    lng: 49.6583,
    customs: true,
    dwell: 4,
    terrain: 'COASTAL_HEAT',
    summary_en: 'Global petrochemicals, steel, and industrial cargo manufacturing and export complex.',
    summary_ar: 'أكبر مجمع للبتروكيماويات والصناعات الثقيلة وتصدير المواد الصناعية.',
  },
  {
    hub_code: 'SA-KHB',
    slug: 'al-khobar-dhahran',
    name_en: 'Al-Khobar / Dhahran',
    name_ar: 'الخبر / الظهران',
    country_iso2: 'SA',
    gov_en: 'Eastern Province',
    gov_ar: 'المنطقة الشرقية',
    cat: 'COMMERCIAL_HUB',
    tier: 2,
    region_zone: 'GCC_CORRIDOR',
    local_ccy: 'SAR',
    settle_ccy: 'SAR',
    lat: 26.2794,
    lng: 50.2083,
    terrain: 'COASTAL_HEAT',
    summary_en: 'Eastern Province energy-services corridor directly adjacent to King Fahd Causeway to Bahrain.',
    summary_ar: 'محور خدمات الطاقة والتجارة الملاصق لجسر الملك فهد المتجه للبحرين.',
  },
  {
    hub_code: 'SA-MKH',
    slug: 'makkah-hub',
    name_en: 'Makkah Distribution Hub',
    name_ar: 'مكة المكرمة',
    country_iso2: 'SA',
    gov_en: 'Makkah Province',
    gov_ar: 'منطقة مكة المكرمة',
    cat: 'COMMERCIAL_HUB',
    tier: 2,
    region_zone: 'GCC_CORRIDOR',
    local_ccy: 'SAR',
    settle_ccy: 'SAR',
    lat: 21.3891,
    lng: 39.8579,
    terrain: 'DESERT_HIGHWAY',
    summary_en: 'High-demand hospitality, food, and seasonal Hajj/Umrah supply consolidation hub.',
    summary_ar: 'مركز إمداد وتوزيع رئيسي لقطاعات الضيافة والمواد الغذائية.',
  },
  {
    hub_code: 'SA-MED',
    slug: 'madinah-hub',
    name_en: 'Madinah Logistics Hub',
    name_ar: 'المدينة المنورة',
    country_iso2: 'SA',
    gov_en: 'Al Madinah Province',
    gov_ar: 'منطقة المدينة المنورة',
    cat: 'COMMERCIAL_HUB',
    tier: 2,
    region_zone: 'GCC_CORRIDOR',
    local_ccy: 'SAR',
    settle_ccy: 'SAR',
    lat: 24.4672,
    lng: 39.6111,
    terrain: 'DESERT_HIGHWAY',
    summary_en: 'Western Saudi inland hub linking Yanbu Port, Qassim, and Tabuk corridors.',
    summary_ar: 'محور داخلي يربط ميناء ينبع بالقصيم وتبوك.',
  },
  {
    hub_code: 'SA-YNB',
    slug: 'yanbu-industrial-port',
    name_en: 'Yanbu Commercial & Industrial Port',
    name_ar: 'ميناء ينبع التجاري والصناعي',
    country_iso2: 'SA',
    gov_en: 'Al Madinah Province',
    gov_ar: 'منطقة المدينة المنورة',
    cat: 'SEAPORT',
    tier: 2,
    region_zone: 'GCC_CORRIDOR',
    local_ccy: 'SAR',
    settle_ccy: 'SAR',
    lat: 24.0895,
    lng: 38.0618,
    customs: true,
    dwell: 4,
    terrain: 'COASTAL_HEAT',
    summary_en: 'Key Red Sea petrochemical and bulk-cargo seaport serving western Saudi industry.',
    summary_ar: 'ميناء رئيسي على البحر الأحمر للبتروكيماويات والبضائع السائبة.',
  },
  {
    hub_code: 'SA-TUU',
    slug: 'tabuk-hub',
    name_en: 'Tabuk Northern Corridor Hub',
    name_ar: 'تبوك',
    country_iso2: 'SA',
    gov_en: 'Tabuk Province',
    gov_ar: 'منطقة تبوك',
    cat: 'COMMERCIAL_HUB',
    tier: 2,
    region_zone: 'GCC_CORRIDOR',
    local_ccy: 'SAR',
    settle_ccy: 'SAR',
    lat: 28.3838,
    lng: 36.555,
    terrain: 'DESERT_HIGHWAY',
    summary_en: 'Northwestern Saudi agricultural & cross-border freight staging hub near NEOM and Jordan.',
    summary_ar: 'مركز النقل البري والزراعي في شمال غرب المملكة بالقرب من نيوم.',
  },
  {
    hub_code: 'SA-NEO',
    slug: 'neom-oxagon',
    aliases: ['neom', 'oxagon-port'],
    name_en: 'NEOM / Oxagon Port',
    name_ar: 'نيوم / ميناء أوكساجون',
    country_iso2: 'SA',
    gov_en: 'Tabuk Province',
    gov_ar: 'منطقة تبوك',
    cat: 'SEAPORT',
    tier: 1,
    region_zone: 'GCC_CORRIDOR',
    local_ccy: 'SAR',
    settle_ccy: 'SAR',
    lat: 28.05,
    lng: 35.19,
    customs: true,
    dwell: 3,
    terrain: 'PORT_TERMINAL',
    summary_en: 'Next-generation automated Red Sea port and clean-industry logistics city.',
    summary_ar: 'ميناء البحر الأحمر المؤتمت والمدينة الصناعية اللوجستية في نيوم.',
  },
  {
    hub_code: 'SA-ELQ',
    slug: 'buraidah-qassim',
    name_en: 'Buraidah / Al-Qassim Hub',
    name_ar: 'بريدة / القصيم',
    country_iso2: 'SA',
    gov_en: 'Al-Qassim Province',
    gov_ar: 'منطقة القصيم',
    cat: 'COMMERCIAL_HUB',
    tier: 2,
    region_zone: 'GCC_CORRIDOR',
    local_ccy: 'SAR',
    settle_ccy: 'SAR',
    lat: 26.326,
    lng: 43.975,
    terrain: 'DESERT_HIGHWAY',
    summary_en: 'Central Saudi agricultural, dates, and cold-chain consolidation center.',
    summary_ar: 'مركز التجميع الزراعي والتمور وسلاسل التبريد وسط المملكة.',
  },
  {
    hub_code: 'SA-HAS',
    slug: 'hail-hub',
    name_en: 'Hail Logistics Hub',
    name_ar: 'حائل',
    country_iso2: 'SA',
    gov_en: 'Hail Province',
    gov_ar: 'منطقة حائل',
    cat: 'COMMERCIAL_HUB',
    tier: 2,
    region_zone: 'GCC_CORRIDOR',
    local_ccy: 'SAR',
    settle_ccy: 'SAR',
    lat: 27.5114,
    lng: 41.7208,
    terrain: 'DESERT_HIGHWAY',
    summary_en: 'North-central rail and highway logistics interchange linking Riyadh, Al-Jouf, and Tabuk.',
    summary_ar: 'محور لوجستي وبري رئيسي يربط الرياض بالجوف وتبوك.',
  },
  {
    hub_code: 'SA-AHB',
    slug: 'abha-khamis-mushait',
    name_en: 'Abha / Khamis Mushait',
    name_ar: 'أبها / خميس مشيط',
    country_iso2: 'SA',
    gov_en: 'Asir Province',
    gov_ar: 'منطقة عسير',
    cat: 'COMMERCIAL_HUB',
    tier: 2,
    region_zone: 'GCC_CORRIDOR',
    local_ccy: 'SAR',
    settle_ccy: 'SAR',
    lat: 18.3093,
    lng: 42.7327,
    terrain: 'HIGHLAND_MOUNTAIN',
    summary_en: 'Southern highland commercial hub supplying Asir, Najran, and Yemen-bound wholesale traders.',
    summary_ar: 'المركز التجاري في مرتفعات عسير لتموين الجنوب وتجارة الحدود.',
  },
  {
    hub_code: 'SA-GIZ',
    slug: 'jazan-port',
    aliases: ['jizan'],
    name_en: 'Jazan Port & Economic City',
    name_ar: 'ميناء ومدينة جازان الاقتصادية',
    country_iso2: 'SA',
    gov_en: 'Jazan Province',
    gov_ar: 'منطقة جازان',
    cat: 'SEAPORT',
    tier: 1,
    region_zone: 'GCC_CORRIDOR',
    local_ccy: 'SAR',
    settle_ccy: 'SAR',
    lat: 16.8892,
    lng: 42.5511,
    customs: true,
    dwell: 4,
    terrain: 'COASTAL_HEAT',
    summary_en: 'Southernmost Saudi Red Sea deepwater port and industrial city directly north of Yemen.',
    summary_ar: 'ميناء البحر الأحمر السعودي الجنوبي والمدينة الصناعية الأقرب لليمن.',
  },
  {
    hub_code: 'SA-TWL',
    slug: 'al-tuwal-border',
    name_en: 'Al-Tuwal Border (SA ↔ YE West)',
    name_ar: 'منفذ الطوال البري (السعودية ↔ اليمن)',
    country_iso2: 'SA',
    gov_en: 'Jazan Province',
    gov_ar: 'منطقة جازان',
    cat: 'LAND_BORDER',
    tier: 2,
    region_zone: 'GCC_CORRIDOR',
    local_ccy: 'SAR',
    settle_ccy: 'SAR',
    lat: 16.5194,
    lng: 42.9694,
    customs: true,
    dwell: 8,
    terrain: 'COASTAL_HEAT',
    border_partner: 'YE',
    summary_en: 'Saudi Red Sea border station paired with Haradh crossing.',
    summary_ar: 'المنفذ السعودي الساحلي المقابل لمنفذ حرض اليمني.',
  },
  {
    hub_code: 'SA-EAM',
    slug: 'najran-hub',
    name_en: 'Najran Logistics Hub',
    name_ar: 'نجران',
    country_iso2: 'SA',
    gov_en: 'Najran Province',
    gov_ar: 'منطقة نجران',
    cat: 'COMMERCIAL_HUB',
    tier: 2,
    region_zone: 'GCC_CORRIDOR',
    local_ccy: 'SAR',
    settle_ccy: 'SAR',
    lat: 17.4933,
    lng: 44.1277,
    terrain: 'DESERT_HIGHWAY',
    summary_en: 'Southern Saudi border province logistics city linking Abha, Sharurah, and Yemen corridors.',
    summary_ar: 'محور لوجستي حدودي جنوبي يربط عسير بشرورة وممرات اليمن.',
  },
  {
    hub_code: 'SA-SHW',
    slug: 'sharurah-hub',
    name_en: 'Sharurah Border Staging Hub',
    name_ar: 'شرورة — محطة الوديعة',
    country_iso2: 'SA',
    gov_en: 'Najran Province',
    gov_ar: 'منطقة نجران',
    cat: 'COMMERCIAL_HUB',
    tier: 2,
    region_zone: 'GCC_CORRIDOR',
    local_ccy: 'SAR',
    settle_ccy: 'SAR',
    lat: 17.4867,
    lng: 47.1103,
    customs: true,
    dwell: 4,
    terrain: 'DESERT_HIGHWAY',
    summary_en: 'Primary Saudi truck staging, customs brokerage, and cross-dock town immediately north of Al-Wadiah.',
    summary_ar: 'مدينة إسناد الشاحنات ومكاتب التخليص الجمركي شمال منفذ الوديعة مباشرة.',
  },
  {
    hub_code: 'SA-HOF',
    slug: 'hofuf-al-ahsa',
    name_en: 'Hofuf / Al-Ahsa Hub',
    name_ar: 'الهفوف / الأحساء',
    country_iso2: 'SA',
    gov_en: 'Eastern Province',
    gov_ar: 'المنطقة الشرقية',
    cat: 'COMMERCIAL_HUB',
    tier: 2,
    region_zone: 'GCC_CORRIDOR',
    local_ccy: 'SAR',
    settle_ccy: 'SAR',
    lat: 25.38,
    lng: 49.5888,
    terrain: 'DESERT_HIGHWAY',
    summary_en: 'Eastern oasis hub along the main Saudi–UAE (Al-Batha) and Saudi–Qatar (Salwa) freight arteries.',
    summary_ar: 'محور لوجستي على الطريق الدولي نحو البطحاء وسلوى.',
  },
  {
    hub_code: 'SA-TIF',
    slug: 'taif-hub',
    name_en: 'Taif Highland Hub',
    name_ar: 'الطائف',
    country_iso2: 'SA',
    gov_en: 'Makkah Province',
    gov_ar: 'منطقة مكة المكرمة',
    cat: 'COMMERCIAL_HUB',
    tier: 3,
    region_zone: 'GCC_CORRIDOR',
    local_ccy: 'SAR',
    settle_ccy: 'SAR',
    lat: 21.2703,
    lng: 40.4158,
    terrain: 'HIGHLAND_MOUNTAIN',
    summary_en: 'Western escarpment gateway linking Makkah/Jeddah with central Riyadh and southern Al-Baha.',
    summary_ar: 'بوابة المرتفعات الغربية الرابطة بين مكة والرياض والباحة.',
  },
  {
    hub_code: 'SA-ABT',
    slug: 'al-baha-hub',
    name_en: 'Al-Baha Hub',
    name_ar: 'الباحة',
    country_iso2: 'SA',
    gov_en: 'Al-Baha Province',
    gov_ar: 'منطقة الباحة',
    cat: 'COMMERCIAL_HUB',
    tier: 3,
    region_zone: 'GCC_CORRIDOR',
    local_ccy: 'SAR',
    settle_ccy: 'SAR',
    lat: 20.0129,
    lng: 41.4677,
    terrain: 'HIGHLAND_MOUNTAIN',
    summary_en: 'Sarawat mountain supply hub between Taif and Abha.',
    summary_ar: 'مركز إمداد جبلي في جبال السروات بين الطائف وأبها.',
  },
  {
    hub_code: 'SA-AJF',
    slug: 'sakaka-al-jouf',
    name_en: 'Sakaka / Al-Jouf Hub',
    name_ar: 'سكاكا / الجوف',
    country_iso2: 'SA',
    gov_en: 'Al-Jouf Province',
    gov_ar: 'منطقة الجوف',
    cat: 'COMMERCIAL_HUB',
    tier: 3,
    region_zone: 'GCC_CORRIDOR',
    local_ccy: 'SAR',
    settle_ccy: 'SAR',
    lat: 29.9697,
    lng: 40.2064,
    terrain: 'DESERT_HIGHWAY',
    summary_en: 'Northern Saudi olive-oil, produce, and Levant corridor distribution city.',
    summary_ar: 'مركز التوزيع الزراعي والعبور في شمال المملكة.',
  },
  {
    hub_code: 'SA-RAE',
    slug: 'arar-northern-hub',
    name_en: 'Arar (Northern Borders)',
    name_ar: 'عرعر (الحدود الشمالية)',
    country_iso2: 'SA',
    gov_en: 'Northern Borders',
    gov_ar: 'الحدود الشمالية',
    cat: 'COMMERCIAL_HUB',
    tier: 3,
    region_zone: 'GCC_CORRIDOR',
    local_ccy: 'SAR',
    settle_ccy: 'SAR',
    lat: 30.9753,
    lng: 41.0381,
    terrain: 'DESERT_HIGHWAY',
    summary_en: 'Northern Borders highway hub for Iraq and northern GCC transit freight.',
    summary_ar: 'محور الحدود الشمالية لحركة النقل العابر.',
  },
  {
    hub_code: 'SA-BTH',
    slug: 'al-batha-border',
    name_en: 'Al-Batha Land Border (SA ↔ AE)',
    name_ar: 'منفذ البطحاء البري (السعودية ↔ الإمارات)',
    country_iso2: 'SA',
    gov_en: 'Eastern Province',
    gov_ar: 'المنطقة الشرقية',
    cat: 'LAND_BORDER',
    tier: 1,
    region_zone: 'GCC_CORRIDOR',
    local_ccy: 'SAR',
    settle_ccy: 'SAR',
    lat: 24.1322,
    lng: 51.4489,
    customs: true,
    dwell: 5,
    terrain: 'DESERT_HIGHWAY',
    border_partner: 'AE',
    summary_en: 'Busiest commercial land crossing in the GCC linking Saudi Arabia with UAE (Ghuwaifat) and Oman.',
    summary_ar: 'أكبر منفذ بري تجاري في الخليج يربط السعودية بالإمارات (الغويفات) وعُمان.',
  },

  // ============================================================================
  // UNITED ARAB EMIRATES (AE)
  // ============================================================================
  {
    hub_code: 'AE-DXB',
    slug: 'dubai-port',
    aliases: ['jebel-ali-port', 'dubai'],
    name_en: 'Dubai / Jebel Ali Port',
    name_ar: 'دبي — ميناء جبل علي',
    country_iso2: 'AE',
    gov_en: 'Dubai',
    gov_ar: 'دبي',
    cat: 'SEAPORT',
    facility_type: 'SEAPORT',
    tier: 1,
    region_zone: 'GCC_CORRIDOR',
    local_ccy: 'AED',
    settle_ccy: 'USD',
    lat: 25.0085,
    lng: 55.0609,
    customs: true,
    dwell: 4,
    terrain: 'PORT_TERMINAL',
    summary_en: 'Middle East premier transshipment seaport and JAFZA free zone supplying GCC and Yemen re-exports.',
    summary_ar: 'أكبر ميناء حاويات ومنطقة حرة في الشرق الأوسط لتصدير البضائع للخليج واليمن.',
  },
  {
    hub_code: 'AE-DWC',
    slug: 'al-maktoum-dubai-south',
    name_en: 'Al Maktoum / Dubai South Logistics',
    name_ar: 'مطار آل مكتوم / دبي الجنوب اللوجستية',
    country_iso2: 'AE',
    gov_en: 'Dubai',
    gov_ar: 'دبي',
    cat: 'DRY_PORT',
    tier: 2,
    region_zone: 'GCC_CORRIDOR',
    local_ccy: 'AED',
    settle_ccy: 'USD',
    lat: 24.8964,
    lng: 55.1614,
    customs: true,
    dwell: 3,
    terrain: 'COASTAL_HEAT',
    summary_en: 'Sea-air intermodal logistics district connecting Jebel Ali maritime cargo with express regional trucking.',
    summary_ar: 'منطقة الربط البحري-الجوي للشحن السريع والنقل البري الإقليمي.',
  },
  {
    hub_code: 'AE-AUH',
    slug: 'abu-dhabi-khalifa-port',
    aliases: ['abu-dhabi', 'khalifa-port'],
    name_en: 'Abu Dhabi / Khalifa Port (KIZAD)',
    name_ar: 'أبوظبي — ميناء خليفة (كيزاد)',
    country_iso2: 'AE',
    gov_en: 'Abu Dhabi',
    gov_ar: 'أبوظبي',
    cat: 'SEAPORT',
    tier: 1,
    region_zone: 'GCC_CORRIDOR',
    local_ccy: 'AED',
    settle_ccy: 'USD',
    lat: 24.8092,
    lng: 54.6478,
    customs: true,
    dwell: 4,
    terrain: 'PORT_TERMINAL',
    summary_en: 'Automated deepwater container port and KIZAD industrial hub on the Abu Dhabi–Dubai corridor.',
    summary_ar: 'ميناء خليفة العميق ومدينة كيزاد الصناعية على ممر أبوظبي — دبي.',
  },
  {
    hub_code: 'AE-ICD',
    slug: 'abu-dhabi-icad-mussafah',
    name_en: 'ICAD / Mussafah Industrial City',
    name_ar: 'أيكاد / مصفح الصناعية (أبوظبي)',
    country_iso2: 'AE',
    gov_en: 'Abu Dhabi',
    gov_ar: 'أبوظبي',
    cat: 'INDUSTRIAL_CITY',
    tier: 2,
    region_zone: 'GCC_CORRIDOR',
    local_ccy: 'AED',
    settle_ccy: 'USD',
    lat: 24.3318,
    lng: 54.5131,
    terrain: 'COASTAL_HEAT',
    summary_en: 'Heavy industrial, oilfield equipment, and steel logistics zone south of Abu Dhabi.',
    summary_ar: 'منطقة الصناعات الثقيلة ومعدات حقول النفط والحديد جنوب أبوظبي.',
  },
  {
    hub_code: 'AE-SHJ',
    slug: 'sharjah-port-khalid',
    name_en: 'Sharjah / Port Khalid & SAIF Zone',
    name_ar: 'الشارقة — ميناء خالد',
    country_iso2: 'AE',
    gov_en: 'Sharjah',
    gov_ar: 'الشارقة',
    cat: 'SEAPORT',
    tier: 2,
    region_zone: 'GCC_CORRIDOR',
    local_ccy: 'AED',
    settle_ccy: 'USD',
    lat: 25.3636,
    lng: 55.3775,
    customs: true,
    dwell: 4,
    terrain: 'COASTAL_HEAT',
    summary_en: 'High-volume SME trading, spare parts, and general cargo port serving Yemen & GCC wholesalers.',
    summary_ar: 'مركز تجارة قطع الغيار والبضائع العامة المتجهة لتجار الجملة في الخليج واليمن.',
  },
  {
    hub_code: 'AE-AJM',
    slug: 'ajman-port',
    name_en: 'Ajman Port & Free Zone',
    name_ar: 'ميناء والمنطقة الحرة بعجمان',
    country_iso2: 'AE',
    gov_en: 'Ajman',
    gov_ar: 'عجمان',
    cat: 'SEAPORT',
    tier: 3,
    region_zone: 'GCC_CORRIDOR',
    local_ccy: 'AED',
    settle_ccy: 'USD',
    lat: 25.4184,
    lng: 55.4426,
    customs: true,
    dwell: 3,
    terrain: 'COASTAL_HEAT',
    summary_en: 'Northern Emirates general cargo and light-manufacturing free zone port.',
    summary_ar: 'ميناء والمنطقة الحرة في عجمان للصناعات الخفيفة والبضائع العامة.',
  },
  {
    hub_code: 'AE-UAQ',
    slug: 'umm-al-quwain-port',
    name_en: 'Umm Al Quwain (Ahmed Bin Rashid Port)',
    name_ar: 'أم القيوين',
    country_iso2: 'AE',
    gov_en: 'Umm Al Quwain',
    gov_ar: 'أم القيوين',
    cat: 'SEAPORT',
    tier: 3,
    region_zone: 'GCC_CORRIDOR',
    local_ccy: 'AED',
    settle_ccy: 'USD',
    lat: 25.5647,
    lng: 55.5552,
    terrain: 'COASTAL_HEAT',
    summary_en: 'Coastal maritime & logistics free zone along the Northern Emirates corridor.',
    summary_ar: 'ميناء ومنطقة لوجستية ساحلية في الإمارات الشمالية.',
  },
  {
    hub_code: 'AE-RKT',
    slug: 'ras-al-khaimah-saqr-port',
    name_en: 'Ras Al Khaimah / Saqr Port',
    name_ar: 'رأس الخيمة — ميناء صقر',
    country_iso2: 'AE',
    gov_en: 'Ras Al Khaimah',
    gov_ar: 'رأس الخيمة',
    cat: 'SEAPORT',
    tier: 2,
    region_zone: 'GCC_CORRIDOR',
    local_ccy: 'AED',
    settle_ccy: 'USD',
    lat: 25.9736,
    lng: 56.0469,
    customs: true,
    dwell: 4,
    terrain: 'COASTAL_HEAT',
    summary_en: 'Middle East largest bulk-handling port for aggregates, cement, and ceramics.',
    summary_ar: 'أكبر ميناء للمواد السائبة والأسمنت والسيراميك في الشرق الأوسط.',
  },
  {
    hub_code: 'AE-FJR',
    slug: 'fujairah-port',
    name_en: 'Fujairah Port (Gulf of Oman)',
    name_ar: 'ميناء الفجيرة',
    country_iso2: 'AE',
    gov_en: 'Fujairah',
    gov_ar: 'الفجيرة',
    cat: 'SEAPORT',
    tier: 1,
    region_zone: 'GCC_CORRIDOR',
    local_ccy: 'AED',
    settle_ccy: 'USD',
    lat: 25.1715,
    lng: 56.3611,
    customs: true,
    dwell: 4,
    terrain: 'PORT_TERMINAL',
    summary_en: 'Strategic east-coast bunkering and bulk-cargo seaport outside the Strait of Hormuz.',
    summary_ar: 'ميناء استراتيجي على خليج عُمان لتزويد الوقود والبضائع السائبة.',
  },
  {
    hub_code: 'AE-AAN',
    slug: 'al-ain-mezyad-border',
    name_en: 'Al Ain / Mezyad Border (AE ↔ OM)',
    name_ar: 'العين / منفذ مزيد (الإمارات ↔ عُمان)',
    country_iso2: 'AE',
    gov_en: 'Abu Dhabi',
    gov_ar: 'أبوظبي',
    cat: 'LAND_BORDER',
    tier: 2,
    region_zone: 'GCC_CORRIDOR',
    local_ccy: 'AED',
    settle_ccy: 'USD',
    lat: 24.0289,
    lng: 55.8475,
    customs: true,
    dwell: 4,
    terrain: 'DESERT_HIGHWAY',
    border_partner: 'OM',
    summary_en: 'Primary UAE–Oman commercial truck border gateway linking Dubai/Abu Dhabi to Sohar, Ibri, and Salalah.',
    summary_ar: 'المنفذ البري التجاري الرئيسي بين الإمارات وعُمان نحو صحار وصلالة.',
  },
  {
    hub_code: 'AE-RUW',
    slug: 'ruwais-industrial',
    name_en: 'Al Ruwais Industrial City',
    name_ar: 'مدينة الرويس الصناعية',
    country_iso2: 'AE',
    gov_en: 'Abu Dhabi',
    gov_ar: 'أبوظبي',
    cat: 'INDUSTRIAL_CITY',
    tier: 3,
    region_zone: 'GCC_CORRIDOR',
    local_ccy: 'AED',
    settle_ccy: 'USD',
    lat: 24.1103,
    lng: 52.7306,
    terrain: 'DESERT_HIGHWAY',
    summary_en: 'Western Abu Dhabi refining, petrochemicals, and heavy-haul corridor near Al-Batha.',
    summary_ar: 'مجمع التكرير والبتروكيماويات غرب أبوظبي قرب منفذ البطحاء.',
  },

  // ============================================================================
  // OMAN (OM)
  // ============================================================================
  {
    hub_code: 'OM-MCT',
    slug: 'muscat-khazaen-dry-port',
    aliases: ['muscat', 'khazaen'],
    name_en: 'Muscat / Khazaen Dry Port',
    name_ar: 'مسقط — ميناء خزائن الجاف',
    country_iso2: 'OM',
    gov_en: 'Muscat',
    gov_ar: 'مسقط',
    cat: 'DRY_PORT',
    tier: 1,
    region_zone: 'GCC_CORRIDOR',
    local_ccy: 'OMR',
    settle_ccy: 'USD',
    lat: 23.6819,
    lng: 57.9912,
    customs: true,
    dwell: 4,
    terrain: 'COASTAL_HEAT',
    summary_en: 'Oman national inland dry port and integrated logistics city serving Muscat & Al Batinah.',
    summary_ar: 'الميناء الجاف الوطني والمدينة اللوجستية المتكاملة لخدمة مسقط والباطنة.',
  },
  {
    hub_code: 'OM-OHS',
    slug: 'sohar-port-freezone',
    aliases: ['sohar'],
    name_en: 'Sohar Port & Freezone',
    name_ar: 'ميناء والمنطقة الحرة بصحار',
    country_iso2: 'OM',
    gov_en: 'Al Batinah North',
    gov_ar: 'شمال الباطنة',
    cat: 'SEAPORT',
    tier: 1,
    region_zone: 'GCC_CORRIDOR',
    local_ccy: 'OMR',
    settle_ccy: 'USD',
    lat: 24.4922,
    lng: 56.6186,
    customs: true,
    dwell: 4,
    terrain: 'PORT_TERMINAL',
    summary_en: 'Deepwater industrial & container port connecting Gulf of Oman trade with UAE and Saudi Arabia.',
    summary_ar: 'ميناء عميق ومجمع صناعي على خليج عُمان متصل بالإمارات والسعودية.',
  },
  {
    hub_code: 'OM-SLL',
    slug: 'salalah-port',
    aliases: ['salalah'],
    name_en: 'Salalah Seaport & Free Zone',
    name_ar: 'ميناء والمنطقة الحرة بصلالة',
    country_iso2: 'OM',
    gov_en: 'Dhofar',
    gov_ar: 'ظفار',
    cat: 'SEAPORT',
    facility_type: 'SEAPORT',
    tier: 1,
    region_zone: 'GCC_CORRIDOR',
    local_ccy: 'OMR',
    settle_ccy: 'USD',
    lat: 16.9562,
    lng: 54.0067,
    customs: true,
    dwell: 4,
    terrain: 'PORT_TERMINAL',
    summary_en: 'Major Arabian Sea transshipment hub feeding overland Yemen freight via Shahn & Sarfait.',
    summary_ar: 'ميناء محوري على بحر العرب يغذي شحنات اليمن البرية عبر شحن وصرفيت.',
  },
  {
    hub_code: 'OM-DQM',
    slug: 'duqm-port-sezad',
    aliases: ['duqm'],
    name_en: 'Duqm Port & Special Economic Zone',
    name_ar: 'ميناء والمنطقة الاقتصادية بالدقم',
    country_iso2: 'OM',
    gov_en: 'Al Wusta',
    gov_ar: 'الوسطى',
    cat: 'SEAPORT',
    tier: 1,
    region_zone: 'GCC_CORRIDOR',
    local_ccy: 'OMR',
    settle_ccy: 'USD',
    lat: 19.6714,
    lng: 57.7064,
    customs: true,
    dwell: 4,
    terrain: 'COASTAL_HEAT',
    summary_en: 'Expansive Arabian Sea industrial port, drydock, and oilfield logistics base.',
    summary_ar: 'ميناء الدقم الصناعي والحوض الجاف وقاعدة الإمداد اللوجستي.',
  },
  {
    hub_code: 'OM-NIZ',
    slug: 'nizwa-hub',
    name_en: 'Nizwa Industrial & Inland Hub',
    name_ar: 'نزوى الصناعية',
    country_iso2: 'OM',
    gov_en: 'Ad Dakhiliyah',
    gov_ar: 'الداخلية',
    cat: 'INDUSTRIAL_CITY',
    tier: 2,
    region_zone: 'GCC_CORRIDOR',
    local_ccy: 'OMR',
    settle_ccy: 'USD',
    lat: 22.9333,
    lng: 57.5333,
    terrain: 'DESERT_HIGHWAY',
    summary_en: 'Interior Omani industrial estate on the main Muscat–Salalah highway.',
    summary_ar: 'المدينة الصناعية الداخلية على طريق مسقط — صلالة السريع.',
  },
  {
    hub_code: 'OM-SUR',
    slug: 'sur-industrial-port',
    name_en: 'Sur LNG & Industrial Hub',
    name_ar: 'صور الصناعية',
    country_iso2: 'OM',
    gov_en: 'Ash Sharqiyah South',
    gov_ar: 'جنوب الشرقية',
    cat: 'INDUSTRIAL_CITY',
    tier: 3,
    region_zone: 'GCC_CORRIDOR',
    local_ccy: 'OMR',
    settle_ccy: 'USD',
    lat: 22.5667,
    lng: 59.5289,
    terrain: 'COASTAL_HEAT',
    summary_en: 'Eastern Oman LNG, maritime, and heavy-equipment port.',
    summary_ar: 'مركز الغاز المسال والمعدات الثقيلة شرق عُمان.',
  },
  {
    hub_code: 'OM-IBR',
    slug: 'ibri-hub',
    name_en: 'Ibri Logistics Junction (OM ↔ SA)',
    name_ar: 'عبري (محور عُمان ↔ السعودية)',
    country_iso2: 'OM',
    gov_en: 'Ad Dhahirah',
    gov_ar: 'الظاهرة',
    cat: 'COMMERCIAL_HUB',
    tier: 2,
    region_zone: 'GCC_CORRIDOR',
    local_ccy: 'OMR',
    settle_ccy: 'USD',
    lat: 23.2257,
    lng: 56.5157,
    terrain: 'DESERT_HIGHWAY',
    summary_en: 'Gateway city to the direct Oman–Saudi Arabia Rub’ al Khali Empty Quarter highway (Ramlat Khailah).',
    summary_ar: 'بوابة الطريق المباشر بين سلطنة عُمان والسعودية عبر الربع الخالي.',
  },
  {
    hub_code: 'OM-BRM',
    slug: 'al-buraimi-border',
    name_en: 'Al Buraimi Border (OM ↔ AE)',
    name_ar: 'منفذ البريمي (عُمان ↔ الإمارات)',
    country_iso2: 'OM',
    gov_en: 'Al Buraimi',
    gov_ar: 'البريمي',
    cat: 'LAND_BORDER',
    tier: 2,
    region_zone: 'GCC_CORRIDOR',
    local_ccy: 'OMR',
    settle_ccy: 'USD',
    lat: 24.2509,
    lng: 55.7931,
    customs: true,
    dwell: 4,
    terrain: 'DESERT_HIGHWAY',
    border_partner: 'AE',
    summary_en: 'Strategic Oman–UAE commercial border hub serving Sohar and Al Ain corridors.',
    summary_ar: 'منفذ حدودي تجاري حيوي بين عُمان والإمارات.',
  },
  {
    hub_code: 'OM-KHS',
    slug: 'khasab-port',
    name_en: 'Khasab Port (Musandam)',
    name_ar: 'ميناء خصب (مسندم)',
    country_iso2: 'OM',
    gov_en: 'Musandam',
    gov_ar: 'مسندم',
    cat: 'SEAPORT',
    tier: 3,
    region_zone: 'GCC_CORRIDOR',
    local_ccy: 'OMR',
    settle_ccy: 'USD',
    lat: 26.2014,
    lng: 56.245,
    customs: true,
    dwell: 4,
    terrain: 'COASTAL_HEAT',
    summary_en: 'Strait of Hormuz maritime port serving Musandam trade and coastal feeders.',
    summary_ar: 'ميناء خصب البحري المطل على مضيق هرمز.',
  },
  {
    hub_code: 'OM-THM',
    slug: 'thumrait-staging-hub',
    name_en: 'Thumrait Logistics Staging Hub',
    name_ar: 'ثمريت — محطة الشحن الصحراوي',
    country_iso2: 'OM',
    gov_en: 'Dhofar',
    gov_ar: 'ظفار',
    cat: 'COMMERCIAL_HUB',
    tier: 2,
    region_zone: 'GCC_CORRIDOR',
    local_ccy: 'OMR',
    settle_ccy: 'USD',
    lat: 17.6667,
    lng: 54.0333,
    terrain: 'DESERT_HIGHWAY',
    summary_en: 'Key Dhofar desert junction splitting Muscat-bound and Al-Mazyunah/Yemen-bound heavy truck fleets.',
    summary_ar: 'تقاطع الشحن الرئيسي في ظفار بين خط مسقط ومنفذ المزيونة باتجاه اليمن.',
  },
  {
    hub_code: 'OM-MZN',
    slug: 'al-mazyunah-border',
    name_en: 'Al-Mazyunah Free Zone & Border (OM ↔ YE)',
    name_ar: 'منفذ والمنطقة الحرة بالمزيونة (عُمان ↔ اليمن)',
    country_iso2: 'OM',
    gov_en: 'Dhofar',
    gov_ar: 'ظفار',
    cat: 'LAND_BORDER',
    tier: 1,
    region_zone: 'GCC_CORRIDOR',
    local_ccy: 'OMR',
    settle_ccy: 'USD',
    lat: 17.835,
    lng: 52.665,
    customs: true,
    dwell: 5,
    terrain: 'DESERT_HIGHWAY',
    border_partner: 'YE',
    summary_en: 'Oman Free Zone and bonded cross-dock border opposite Shahn for Yemen-bound GCC goods.',
    summary_ar: 'المنطقة الحرة والمنفذ الجمركي العُماني المقابل لمنفذ شحن اليمني.',
  },

  // ============================================================================
  // KUWAIT (KW)
  // ============================================================================
  {
    hub_code: 'KW-KWI',
    slug: 'kuwait-city-hub',
    aliases: ['kuwait'],
    name_en: 'Kuwait City Commercial Hub',
    name_ar: 'مدينة الكويت',
    country_iso2: 'KW',
    gov_en: 'Al Asimah',
    gov_ar: 'محافظة العاصمة',
    cat: 'COMMERCIAL_HUB',
    tier: 1,
    region_zone: 'GCC_CORRIDOR',
    local_ccy: 'KWD',
    settle_ccy: 'USD',
    lat: 29.3759,
    lng: 47.9774,
    terrain: 'COASTAL_HEAT',
    summary_en: 'Northern Gulf commercial capital and wholesale distribution hub.',
    summary_ar: 'المركز التجاري الرئيسي وتوزيع الجملة في شمال الخليج.',
  },
  {
    hub_code: 'KW-SWK',
    slug: 'kuwait-shuwaikh-port',
    aliases: ['shuwaikh-port'],
    name_en: 'Shuwaikh Commercial Seaport',
    name_ar: 'ميناء الشويخ التجاري (الكويت)',
    country_iso2: 'KW',
    gov_en: 'Al Asimah',
    gov_ar: 'العاصمة',
    cat: 'SEAPORT',
    tier: 1,
    region_zone: 'GCC_CORRIDOR',
    local_ccy: 'KWD',
    settle_ccy: 'USD',
    lat: 29.3536,
    lng: 47.9261,
    customs: true,
    dwell: 4,
    terrain: 'PORT_TERMINAL',
    summary_en: 'Kuwait primary container and general-cargo import gateway.',
    summary_ar: 'البوابة الرئيسية للحاويات والبضائع العامة في دولة الكويت.',
  },
  {
    hub_code: 'KW-SHB',
    slug: 'shuaiba-industrial-port',
    name_en: 'Shuaiba Industrial Port',
    name_ar: 'ميناء الشعيبة الصناعي (الكويت)',
    country_iso2: 'KW',
    gov_en: 'Al Ahmadi',
    gov_ar: 'الأحمدي',
    cat: 'SEAPORT',
    tier: 2,
    region_zone: 'GCC_CORRIDOR',
    local_ccy: 'KWD',
    settle_ccy: 'USD',
    lat: 29.0439,
    lng: 48.1614,
    customs: true,
    dwell: 4,
    terrain: 'COASTAL_HEAT',
    summary_en: 'Heavy industrial, petrochemical, and bulk-export seaport south of Kuwait City.',
    summary_ar: 'ميناء الصادرات الصناعية والبتروكيماوية جنوب مدينة الكويت.',
  },
  {
    hub_code: 'KW-AHM',
    slug: 'al-ahmadi-industrial',
    name_en: 'Al Ahmadi Energy & Industrial Hub',
    name_ar: 'الأحمدي الصناعية',
    country_iso2: 'KW',
    gov_en: 'Al Ahmadi',
    gov_ar: 'الأحمدي',
    cat: 'INDUSTRIAL_CITY',
    tier: 2,
    region_zone: 'GCC_CORRIDOR',
    local_ccy: 'KWD',
    settle_ccy: 'USD',
    lat: 29.0769,
    lng: 48.0839,
    terrain: 'DESERT_HIGHWAY',
    summary_en: 'Kuwait oilfield equipment, heavy machinery, and southern fleet dispatch zone.',
    summary_ar: 'منطقة خدمات حقول النفط والمعدات الثقيلة جنوب الكويت.',
  },
  {
    hub_code: 'KW-JHR',
    slug: 'al-jahra-hub',
    name_en: 'Al Jahra Western Logistics Hub',
    name_ar: 'الجهراء',
    country_iso2: 'KW',
    gov_en: 'Al Jahra',
    gov_ar: 'الجهراء',
    cat: 'COMMERCIAL_HUB',
    tier: 3,
    region_zone: 'GCC_CORRIDOR',
    local_ccy: 'KWD',
    settle_ccy: 'USD',
    lat: 29.3375,
    lng: 47.6581,
    terrain: 'DESERT_HIGHWAY',
    summary_en: 'Western Kuwait staging hub serving Al-Salmi and northern overland routes.',
    summary_ar: 'نقطة إسناد النقل البري غرب الكويت نحو منفذ السالمي.',
  },
  {
    hub_code: 'KW-SLM',
    slug: 'al-salmi-border',
    name_en: 'Al-Salmi Land Border (KW ↔ SA North)',
    name_ar: 'منفذ السالمي البري (الكويت ↔ السعودية)',
    country_iso2: 'KW',
    gov_en: 'Al Jahra',
    gov_ar: 'الجهراء',
    cat: 'LAND_BORDER',
    tier: 2,
    region_zone: 'GCC_CORRIDOR',
    local_ccy: 'KWD',
    settle_ccy: 'SAR',
    lat: 29.1128,
    lng: 46.5514,
    customs: true,
    dwell: 5,
    terrain: 'DESERT_HIGHWAY',
    border_partner: 'SA',
    summary_en: 'Western Kuwait–Saudi commercial border connecting to Hafar Al-Batin and Riyadh.',
    summary_ar: 'المنفذ الغربي بين الكويت والسعودية نحو حفر الباطن والرياض.',
  },
  {
    hub_code: 'KW-NWS',
    slug: 'al-nuwaiseeb-border',
    name_en: 'Al-Nuwaiseeb Border (KW ↔ SA East)',
    name_ar: 'منفذ النويصيب (الكويت ↔ السعودية)',
    country_iso2: 'KW',
    gov_en: 'Al Ahmadi',
    gov_ar: 'الأحمدي',
    cat: 'LAND_BORDER',
    tier: 1,
    region_zone: 'GCC_CORRIDOR',
    local_ccy: 'KWD',
    settle_ccy: 'SAR',
    lat: 28.5453,
    lng: 48.3669,
    customs: true,
    dwell: 4,
    terrain: 'COASTAL_HEAT',
    border_partner: 'SA',
    summary_en: 'Primary coastal Kuwait–Saudi (Al-Khafji) highway crossing toward Dammam, Riyadh, and Yemen.',
    summary_ar: 'المنفذ الساحلي الرئيسي بين الكويت والسعودية (الخفجي) نحو الدمام والرياض.',
  },

  // ============================================================================
  // QATAR (QA)
  // ============================================================================
  {
    hub_code: 'QA-DOH',
    slug: 'doha-hub',
    aliases: ['doha'],
    name_en: 'Doha Logistics & Industrial Area',
    name_ar: 'الدوحة — المنطقة اللوجستية',
    country_iso2: 'QA',
    gov_en: 'Doha',
    gov_ar: 'الدوحة',
    cat: 'COMMERCIAL_HUB',
    tier: 1,
    region_zone: 'GCC_CORRIDOR',
    local_ccy: 'QAR',
    settle_ccy: 'USD',
    lat: 25.2854,
    lng: 51.531,
    terrain: 'COASTAL_HEAT',
    summary_en: 'Qatar commercial capital and Birkat Al Awamer / Industrial Area warehousing network.',
    summary_ar: 'المركز التجاري ومناطق المستودعات اللوجستية في الدوحة وبركة العوامر.',
  },
  {
    hub_code: 'QA-HMD',
    slug: 'hamad-port',
    aliases: ['hamad-seaport'],
    name_en: 'Hamad Port (Qatar Gateway)',
    name_ar: 'ميناء حمد الدولي (قطر)',
    country_iso2: 'QA',
    gov_en: 'Al Wakrah',
    gov_ar: 'الوكرة',
    cat: 'SEAPORT',
    tier: 1,
    region_zone: 'GCC_CORRIDOR',
    local_ccy: 'QAR',
    settle_ccy: 'USD',
    lat: 25.0339,
    lng: 51.6131,
    customs: true,
    dwell: 4,
    terrain: 'PORT_TERMINAL',
    summary_en: 'State-of-the-art deepwater container port and food-security terminal south of Doha.',
    summary_ar: 'ميناء حمد العميق للحاويات ومحطة الأمن الغذائي جنوب الدوحة.',
  },
  {
    hub_code: 'QA-MSD',
    slug: 'mesaieed-industrial',
    name_en: 'Mesaieed Industrial City & Port',
    name_ar: 'مدينة وميناء مسيعيد الصناعي',
    country_iso2: 'QA',
    gov_en: 'Al Wakrah',
    gov_ar: 'الوكرة',
    cat: 'INDUSTRIAL_CITY',
    tier: 2,
    region_zone: 'GCC_CORRIDOR',
    local_ccy: 'QAR',
    settle_ccy: 'USD',
    lat: 24.9919,
    lng: 51.5508,
    customs: true,
    dwell: 4,
    terrain: 'COASTAL_HEAT',
    summary_en: 'Petrochemical, steel, and bulk industrial export hub.',
    summary_ar: 'مركز البتروكيماويات والحديد والصادرات الصناعية.',
  },
  {
    hub_code: 'QA-RLF',
    slug: 'ras-laffan-industrial',
    name_en: 'Ras Laffan Industrial City',
    name_ar: 'مدينة رأس لفان الصناعية',
    country_iso2: 'QA',
    gov_en: 'Al Khor',
    gov_ar: 'الخور',
    cat: 'INDUSTRIAL_CITY',
    tier: 2,
    region_zone: 'GCC_CORRIDOR',
    local_ccy: 'QAR',
    settle_ccy: 'USD',
    lat: 25.9153,
    lng: 51.5356,
    terrain: 'COASTAL_HEAT',
    summary_en: 'Global LNG export hub and specialized heavy-haul energy logistics zone.',
    summary_ar: 'أكبر مركز عالمي لتصدير الغاز المسال ولوجستيات الطاقة الثقيلة.',
  },
  {
    hub_code: 'QA-WKR',
    slug: 'al-wakrah-hub',
    name_en: 'Al Wakrah Logistics Corridor',
    name_ar: 'الوكرة',
    country_iso2: 'QA',
    gov_en: 'Al Wakrah',
    gov_ar: 'الوكرة',
    cat: 'COMMERCIAL_HUB',
    tier: 3,
    region_zone: 'GCC_CORRIDOR',
    local_ccy: 'QAR',
    settle_ccy: 'USD',
    lat: 25.1715,
    lng: 51.6034,
    terrain: 'COASTAL_HEAT',
    summary_en: 'Logistics park corridor adjacent to Hamad Port and Mesaieed.',
    summary_ar: 'محور لوجستي مجاور لميناء حمد ومسيعيد.',
  },
  {
    hub_code: 'QA-KHR',
    slug: 'al-khor-hub',
    name_en: 'Al Khor Commercial Hub',
    name_ar: 'الخور',
    country_iso2: 'QA',
    gov_en: 'Al Khor',
    gov_ar: 'الخور',
    cat: 'COMMERCIAL_HUB',
    tier: 3,
    region_zone: 'GCC_CORRIDOR',
    local_ccy: 'QAR',
    settle_ccy: 'USD',
    lat: 25.6804,
    lng: 51.4969,
    terrain: 'COASTAL_HEAT',
    summary_en: 'Northern Qatar distribution town supporting Ras Laffan contractors.',
    summary_ar: 'مركز توزيع شمال قطر لخدمة قطاع الطاقة والمقاولات.',
  },
  {
    hub_code: 'QA-ASM',
    slug: 'abu-samra-border',
    name_en: 'Abu Samra Land Border (QA ↔ SA)',
    name_ar: 'منفذ أبو سمرة البري (قطر ↔ السعودية)',
    country_iso2: 'QA',
    gov_en: 'Al Rayyan',
    gov_ar: 'الريان',
    cat: 'LAND_BORDER',
    tier: 1,
    region_zone: 'GCC_CORRIDOR',
    local_ccy: 'QAR',
    settle_ccy: 'SAR',
    lat: 24.7447,
    lng: 50.855,
    customs: true,
    dwell: 4,
    terrain: 'DESERT_HIGHWAY',
    border_partner: 'SA',
    summary_en: 'Sole Qatar–Saudi Arabia commercial land border paired with Salwa crossing.',
    summary_ar: 'المنفذ البري التجاري بين قطر والسعودية المقابل لمنفذ سلوى.',
  },

  // ============================================================================
  // BAHRAIN (BH)
  // ============================================================================
  {
    hub_code: 'BH-BAH',
    slug: 'manama-hub',
    aliases: ['manama', 'bahrain'],
    name_en: 'Manama Commercial Hub',
    name_ar: 'المنامة (البحرين)',
    country_iso2: 'BH',
    gov_en: 'Capital Governorate',
    gov_ar: 'محافظة العاصمة',
    cat: 'COMMERCIAL_HUB',
    tier: 1,
    region_zone: 'GCC_CORRIDOR',
    local_ccy: 'BHD',
    settle_ccy: 'SAR',
    lat: 26.2285,
    lng: 50.586,
    terrain: 'COASTAL_HEAT',
    summary_en: 'Bahrain capital trade & distribution center directly connected to Saudi Eastern Province.',
    summary_ar: 'العاصمة البحرينية ومركز التجارة المتصل بالمنطقة الشرقية السعودية.',
  },
  {
    hub_code: 'BH-KBP',
    slug: 'bahrain-hidd-port',
    aliases: ['khalifa-bin-salman-port', 'hidd-port'],
    name_en: 'Khalifa Bin Salman Port (Hidd)',
    name_ar: 'ميناء خليفة بن سلمان (الحد)',
    country_iso2: 'BH',
    gov_en: 'Muharraq',
    gov_ar: 'المحرق',
    cat: 'SEAPORT',
    tier: 1,
    region_zone: 'GCC_CORRIDOR',
    local_ccy: 'BHD',
    settle_ccy: 'USD',
    lat: 26.2008,
    lng: 50.7069,
    customs: true,
    dwell: 4,
    terrain: 'PORT_TERMINAL',
    summary_en: 'Bahrain flagship container transshipment seaport and Bahrain Logistics Zone (BLZ).',
    summary_ar: 'الميناء البحري الرئيسي للحاويات ومنطقة البحرين اللوجستية في الحد.',
  },
  {
    hub_code: 'BH-MHQ',
    slug: 'muharraq-air-cargo',
    name_en: 'Muharraq / Bahrain Cargo Village',
    name_ar: 'المحرق — قرية الشحن',
    country_iso2: 'BH',
    gov_en: 'Muharraq',
    gov_ar: 'المحرق',
    cat: 'DRY_PORT',
    tier: 2,
    region_zone: 'GCC_CORRIDOR',
    local_ccy: 'BHD',
    settle_ccy: 'USD',
    lat: 26.2708,
    lng: 50.6336,
    customs: true,
    dwell: 3,
    terrain: 'COASTAL_HEAT',
    summary_en: 'Express air-to-road intermodal cargo hub serving northern GCC distribution.',
    summary_ar: 'مركز الشحن الجوي البري السريع لخدمة دول الخليج.',
  },
  {
    hub_code: 'BH-STR',
    slug: 'sitra-industrial',
    name_en: 'Sitra Industrial Area',
    name_ar: 'منطقة سترة الصناعية',
    country_iso2: 'BH',
    gov_en: 'Capital Governorate',
    gov_ar: 'العاصمة',
    cat: 'INDUSTRIAL_CITY',
    tier: 2,
    region_zone: 'GCC_CORRIDOR',
    local_ccy: 'BHD',
    settle_ccy: 'SAR',
    lat: 26.1547,
    lng: 50.6206,
    terrain: 'COASTAL_HEAT',
    summary_en: 'Refining, aluminum, and industrial manufacturing freight zone.',
    summary_ar: 'منطقة الصناعات الثقيلة والألمنيوم والتكرير في سترة.',
  },
  {
    hub_code: 'BH-RFA',
    slug: 'riffa-hub',
    name_en: 'Riffa Distribution Hub',
    name_ar: 'الرفاع',
    country_iso2: 'BH',
    gov_en: 'Southern Governorate',
    gov_ar: 'المحافظة الجنوبية',
    cat: 'COMMERCIAL_HUB',
    tier: 3,
    region_zone: 'GCC_CORRIDOR',
    local_ccy: 'BHD',
    settle_ccy: 'SAR',
    lat: 26.13,
    lng: 50.555,
    terrain: 'COASTAL_HEAT',
    summary_en: 'Central Bahrain warehousing and commercial retail supply hub.',
    summary_ar: 'مركز التوزيع والتخزين التجاري وسط البحرين.',
  },
  {
    hub_code: 'BH-KFC',
    slug: 'king-fahd-causeway-border',
    name_en: 'King Fahd Causeway Border (BH ↔ SA)',
    name_ar: 'جسر الملك فهد (البحرين ↔ السعودية)',
    country_iso2: 'BH',
    gov_en: 'Northern Governorate',
    gov_ar: 'المحافظة الشمالية',
    cat: 'LAND_BORDER',
    tier: 1,
    region_zone: 'GCC_CORRIDOR',
    local_ccy: 'BHD',
    settle_ccy: 'SAR',
    lat: 26.1836,
    lng: 50.3289,
    customs: true,
    dwell: 3,
    terrain: 'COASTAL_HEAT',
    border_partner: 'SA',
    summary_en: '25 km sea-bridge commercial freight crossing linking Bahrain directly with Al-Khobar & Dammam.',
    summary_ar: 'الجسر البحري التجاري الرابط بين مملكة البحرين والخبر والدمام.',
  },
] as const;

export const MASTER_GEO_HUBS: readonly LogisticsHub[] = COMPACT_HUB_SEEDS.map((s) => ({
  hub_code: s.hub_code,
  slug: s.slug,
  aliases: s.aliases,
  name_en: s.name_en,
  name_ar: s.name_ar,
  country_iso2: s.country_iso2,
  governorate_or_region_en: s.gov_en,
  governorate_or_region_ar: s.gov_ar,
  yemen_governorate_id: s.yemen_gov_id,
  hub_category: s.cat,
  facility_type: s.facility_type ?? facilityFromCategory(s.cat),
  tier: s.tier,
  region_zone: s.region_zone,
  local_currency_zone: s.local_ccy,
  settlement_currency_hint: s.settle_ccy,
  latitude: s.lat,
  longitude: s.lng,
  geofence_radius_meters: HALF_MILE_GEOFENCE_METERS,
  customs_clearance_available: Boolean(s.customs),
  customs_dwell_hours: s.dwell ?? 0,
  terrain_profile: s.terrain,
  road_curvature_factor: s.curvature ?? defaultCurvature(s.terrain),
  terrain_surcharge_bps: s.surcharge_bps ?? defaultTerrainSurchargeBps(s.terrain, s.cat),
  is_sea_air_feeder: Boolean(s.sea_feeder),
  border_partner_country_iso2: s.border_partner,
  summary_en: s.summary_en,
  summary_ar: s.summary_ar,
}));

const HUB_BY_CODE_MAP = new Map<string, LogisticsHub>();
const HUB_BY_SLUG_MAP = new Map<string, LogisticsHub>();

for (const hub of MASTER_GEO_HUBS) {
  HUB_BY_CODE_MAP.set(hub.hub_code.toUpperCase(), hub);
  HUB_BY_SLUG_MAP.set(hub.slug.toLowerCase(), hub);
  if (hub.aliases) {
    for (const alias of hub.aliases) {
      HUB_BY_SLUG_MAP.set(alias.toLowerCase(), hub);
    }
  }
}

export function findHubByCode(code?: string | null): LogisticsHub | undefined {
  if (!code) return undefined;
  return HUB_BY_CODE_MAP.get(code.trim().toUpperCase());
}

export function findHubBySlugOrCode(slugOrCode?: string | null): LogisticsHub | undefined {
  if (!slugOrCode) return undefined;
  const cleaned = slugOrCode.trim().toLowerCase();
  return HUB_BY_SLUG_MAP.get(cleaned) ?? HUB_BY_CODE_MAP.get(cleaned.toUpperCase());
}

export function getYemenGovernoratesSummary(): { id: string; govEn: string; govAr: string; primaryHub: LogisticsHub }[] {
  const seen = new Map<string, { id: string; govEn: string; govAr: string; primaryHub: LogisticsHub }>();
  for (const hub of MASTER_GEO_HUBS) {
    if (hub.country_iso2 === 'YE' && hub.yemen_governorate_id && !seen.has(hub.yemen_governorate_id)) {
      seen.set(hub.yemen_governorate_id, {
        id: hub.yemen_governorate_id,
        govEn: hub.governorate_or_region_en,
        govAr: hub.governorate_or_region_ar,
        primaryHub: hub,
      });
    }
  }
  return Array.from(seen.values());
}

export function searchGeoHubs(
  query: string,
  filters?: { country?: GccYemenCountryIso2 | 'ALL'; category?: HubCategory | 'ALL'; maxTier?: 1 | 2 | 3 }
): LogisticsHub[] {
  const q = query.trim().toLowerCase();
  return MASTER_GEO_HUBS.filter((hub) => {
    if (filters?.country && filters.country !== 'ALL' && hub.country_iso2 !== filters.country) return false;
    if (filters?.category && filters.category !== 'ALL' && hub.hub_category !== filters.category) return false;
    if (filters?.maxTier && hub.tier > filters.maxTier) return false;
    if (!q) return true;
    const countryMeta = GEO_COUNTRIES.find((c) => c.iso2 === hub.country_iso2);
    const haystack = [
      hub.hub_code,
      hub.slug,
      hub.name_en,
      hub.name_ar,
      hub.governorate_or_region_en,
      hub.governorate_or_region_ar,
      hub.country_iso2,
      countryMeta?.nameEn ?? '',
      countryMeta?.nameAr ?? '',
      ...(hub.aliases ?? []),
    ]
      .join(' ')
      .toLowerCase();
    return haystack.includes(q);
  });
}

export function haversineDistanceKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function legRoadKm(a: LogisticsHub, b: LogisticsHub): number {
  if (a.hub_code === b.hub_code) return 35;
  const straight = haversineDistanceKm(a.latitude, a.longitude, b.latitude, b.longitude);
  const curvature = Math.max(a.road_curvature_factor, b.road_curvature_factor);
  return Math.max(35, Math.round(straight * curvature));
}

/**
 * Deterministic cross-border auto-router:
 * Picks optimal land border crossing(s) between any Yemen & GCC country pair
 * when no explicit manual border waypoint is supplied.
 */
export function resolveOptimalBorderHubs(origin: LogisticsHub, destination: LogisticsHub): LogisticsHub[] {
  const c1 = origin.country_iso2;
  const c2 = destination.country_iso2;
  if (c1 === c2) return [];
  if (origin.hub_category === 'LAND_BORDER' || destination.hub_category === 'LAND_BORDER') {
    return [];
  }

  const pickClosest = (candidates: string[]): LogisticsHub | undefined => {
    let best: LogisticsHub | undefined;
    let bestTotal = Number.POSITIVE_INFINITY;
    for (const code of candidates) {
      const h = findHubByCode(code);
      if (!h) continue;
      const d =
        haversineDistanceKm(origin.latitude, origin.longitude, h.latitude, h.longitude) +
        haversineDistanceKm(h.latitude, h.longitude, destination.latitude, destination.longitude);
      if (d < bestTotal) {
        bestTotal = d;
        best = h;
      }
    }
    return best;
  };

  const pair = new Set<GccYemenCountryIso2>([c1, c2]);

  // Yemen ↔ Saudi Arabia
  if (pair.has('YE') && pair.has('SA')) {
    const yeHub = c1 === 'YE' ? origin : destination;
    const saHub = c1 === 'SA' ? origin : destination;
    // Red Sea west coast proximity (Al Hudaydah/Hajjah <-> Jazan/Jeddah) can check Haradh vs Al-Wadiah,
    // with Al-Wadiah preferred as the active primary commercial crossing unless directly adjacent to Jazan/Haradh.
    const preferWestern =
      (yeHub.hub_code === 'YE-HJJ' || yeHub.hub_code === 'YE-MDI' || saHub.hub_code === 'SA-GIZ' || saHub.hub_code === 'SA-TWL') &&
      haversineDistanceKm(yeHub.latitude, yeHub.longitude, 16.4044, 43.0772) < 160;
    const border = findHubByCode(preferWestern ? 'YE-HRD' : 'YE-WAD');
    return border ? [border] : [];
  }

  // Yemen ↔ Oman
  if (pair.has('YE') && pair.has('OM')) {
    const border = pickClosest(['YE-SHN', 'YE-SRF']);
    return border ? [border] : [];
  }

  // Yemen ↔ UAE (either via Oman Shahn + Al Ain/Buraimi OR via Saudi Al-Wadiah + Al-Batha)
  if (pair.has('YE') && pair.has('AE')) {
    const yeHub = c1 === 'YE' ? origin : destination;
    const easternYemen = yeHub.longitude >= 48.0; // Hadramaut / Al Mahrah / Socotra -> Oman Shahn -> Al Ain Mezyad
    if (easternYemen) {
      const b1 = findHubByCode('YE-SHN');
      const b2 = findHubByCode('AE-AAN');
      const list = [b1, b2].filter((x): x is LogisticsHub => Boolean(x));
      return c1 === 'YE' ? list : list.reverse();
    }
    const b1 = findHubByCode('YE-WAD');
    const b2 = findHubByCode('SA-BTH');
    const list = [b1, b2].filter((x): x is LogisticsHub => Boolean(x));
    return c1 === 'YE' ? list : list.reverse();
  }

  // Yemen ↔ Qatar / Kuwait / Bahrain (via Saudi Al-Wadiah + respective GCC crossing)
  if (pair.has('YE') && (pair.has('QA') || pair.has('KW') || pair.has('BH'))) {
    const b1 = findHubByCode('YE-WAD');
    const secondCode = pair.has('QA') ? 'QA-ASM' : pair.has('KW') ? 'KW-NWS' : 'BH-KFC';
    const b2 = findHubByCode(secondCode);
    const list = [b1, b2].filter((x): x is LogisticsHub => Boolean(x));
    return c1 === 'YE' ? list : list.reverse();
  }

  // Intra-GCC pairs
  if (pair.has('SA') && pair.has('AE')) {
    const b = findHubByCode('SA-BTH');
    return b ? [b] : [];
  }
  if (pair.has('SA') && pair.has('QA')) {
    const b = findHubByCode('QA-ASM');
    return b ? [b] : [];
  }
  if (pair.has('SA') && pair.has('BH')) {
    const b = findHubByCode('BH-KFC');
    return b ? [b] : [];
  }
  if (pair.has('SA') && pair.has('KW')) {
    const b = pickClosest(['KW-NWS', 'KW-SLM']);
    return b ? [b] : [];
  }
  if (pair.has('AE') && pair.has('OM')) {
    const b = pickClosest(['AE-AAN', 'OM-BRM']);
    return b ? [b] : [];
  }
  if (pair.has('SA') && pair.has('OM')) {
    const b = findHubByCode('SA-BTH');
    return b ? [b] : [];
  }

  // Multi-hop GCC pairs (e.g., KW <-> AE, QA <-> OM, BH <-> AE)
  const entryBorderCode: Partial<Record<GccYemenCountryIso2, string>> = {
    KW: 'KW-NWS',
    BH: 'BH-KFC',
    QA: 'QA-ASM',
    AE: 'SA-BTH',
    OM: 'AE-AAN',
  };
  const borders: LogisticsHub[] = [];
  const first = entryBorderCode[c1] ? findHubByCode(entryBorderCode[c1]) : undefined;
  const second = entryBorderCode[c2] ? findHubByCode(entryBorderCode[c2]) : undefined;
  if (first) borders.push(first);
  if (second && second.hub_code !== first?.hub_code) borders.push(second);
  return borders;
}

export function estimateCorridorRoadKm(
  originCode: string,
  destinationCode: string,
  waypointCode?: string
): number {
  const origin = findHubByCode(originCode);
  const destination = findHubByCode(destinationCode);
  if (!origin || !destination) return 380;
  if (origin.hub_code === destination.hub_code && !waypointCode) return 45;

  const manualWaypoint = waypointCode ? findHubByCode(waypointCode) : undefined;
  const stops: LogisticsHub[] = [origin];
  if (manualWaypoint && manualWaypoint.hub_code !== origin.hub_code && manualWaypoint.hub_code !== destination.hub_code) {
    stops.push(manualWaypoint);
  } else {
    stops.push(...resolveOptimalBorderHubs(origin, destination));
  }
  stops.push(destination);

  let totalKm = 0;
  for (let i = 0; i < stops.length - 1; i += 1) {
    totalKm += legRoadKm(stops[i], stops[i + 1]);
  }
  return Math.max(45, totalKm);
}

function buildCustomsAdvisor(
  origin: LogisticsHub,
  destination: LogisticsHub,
  borderHubs: LogisticsHub[],
  isCrossBorder: boolean,
  requiresSeaAirFeeder: boolean
): CustomsAdvisorInfo {
  if (!isCrossBorder && !requiresSeaAirFeeder) {
    return {
      required: false,
      crossingHubs: [],
      estimatedClearanceHours: 0,
      documents: [],
      notesEn: 'Domestic corridor — standard eBOL, cargo manifest, and driver ID suffice.',
      notesAr: 'ممر نقل داخلي — تكفي بوليصة الشحن الإلكترونية (eBOL) وبيان الحمولة وهوية السائق.',
    };
  }

  const crossingHubs = borderHubs.map((h) => ({
    hubCode: h.hub_code,
    slug: h.slug,
    nameEn: h.name_en,
    nameAr: h.name_ar,
    dwellHours: h.customs_dwell_hours || 6,
  }));

  const estimatedClearanceHours = requiresSeaAirFeeder
    ? Math.max(12, crossingHubs.reduce((sum, h) => sum + h.dwellHours, 0) + 10)
    : crossingHubs.reduce((sum, h) => sum + h.dwellHours, 0) || 6;

  const documents: CustomsDocumentRequirement[] = [
    {
      code: 'COMMERCIAL_INVOICE',
      labelEn: 'Commercial Invoice & Packing List (HS Codes)',
      labelAr: 'الفاتورة التجارية وقائمة التعبئة (رموز HS)',
      mandatory: true,
    },
    {
      code: 'CERTIFICATE_OF_ORIGIN',
      labelEn: 'Chamber-Attested Certificate of Origin (COO)',
      labelAr: 'شهادة المنشأ مصدقة من الغرفة التجارية',
      mandatory: true,
    },
    {
      code: 'CUSTOMS_BAYAN',
      labelEn: 'GCC / Yemen Customs Bayan & Transit Permit',
      labelAr: 'البيان الجمركي وتصريح العبور (ترانزيت)',
      mandatory: true,
    },
    {
      code: 'DRIVER_VISA_TRIPTICK',
      labelEn: 'Driver Border Visa, Vehicle Triptik & Cargo Insurance',
      labelAr: 'تأشيرة السائق والدفتر الجمركي للشاحنة وتأمين البضاعة',
      mandatory: true,
    },
  ];

  if (origin.country_iso2 === 'YE' || destination.country_iso2 === 'YE') {
    documents.push({
      code: 'YEMEN_PORT_CLEARANCE',
      labelEn: 'Pre-Cleared Consignee Import Permit & Waybill',
      labelAr: 'تصريح الاستيراد المسبق وبوليصة المستلم في اليمن',
      mandatory: true,
    });
  }

  if (requiresSeaAirFeeder) {
    documents.push({
      code: 'SOCOTRA_FEEDER_BOL',
      labelEn: 'Coastal Feeder Sea/Air Waybill (Aden / Mukalla → Hadibu)',
      labelAr: 'بوليصة الشحن البحري/الجوي المغذي إلى حديبو سقطرى',
      mandatory: true,
    });
  }

  return {
    required: true,
    crossingHubs,
    estimatedClearanceHours,
    documents,
    notesEn: requiresSeaAirFeeder
      ? 'Socotra Archipelago requires coastal feeder vessel or air-cargo transfer after land arrival at Aden, Mukalla, or Salalah.'
      : `Auto-routed via ${crossingHubs.map((c) => c.nameEn).join(' → ') || 'regional customs border'}. Pre-upload documents in Operation Chat to cut border dwell by up to 40%.`,
    notesAr: requiresSeaAirFeeder
      ? 'يتطلب الشحن إلى أرخبيل سقطرى نقلاً بحرياً ساحلياً أو جوياً بعد وصول الشحنة براً إلى عدن أو المكلا أو صلالة.'
      : `توجيه تلقائي عبر ${crossingHubs.map((c) => c.nameAr).join(' ← ') || 'المنفذ الجمركي'}. ارفع المستندات مسبقاً في محادثة العملية لتقليل زمن الانتظار حتى 40%.`,
  };
}

function buildCorridorAdvisories(
  stops: LogisticsHub[],
  equipmentType: string,
  isCrossBorder: boolean,
  requiresSeaAirFeeder: boolean
): CorridorAdvisory[] {
  const advisories: CorridorAdvisory[] = [];
  const isReefer = equipmentType.toUpperCase().includes('REEFER');

  if (requiresSeaAirFeeder) {
    advisories.push({
      id: 'adv-socotra-feeder',
      severity: 'CRITICAL',
      kind: 'SEA_AIR_FEEDER',
      titleEn: 'Socotra Island Sea / Air Feeder Leg Required',
      titleAr: 'مطلوب نقل بحري/جوي مغذي إلى جزيرة سقطرى',
      detailEn: 'Road trucks terminate at Aden, Al Mukalla, or Salalah port; final leg transfers to Hadibu feeder vessel or cargo flight (monsoon check May–Sep).',
      detailAr: 'تصل الشاحنات البرية إلى ميناء عدن أو المكلا أو صلالة ثم تُنقل الحمولة بحرياً أو جوياً إلى حديبو (مع مراعاة موسم الرياح مايو–سبتمبر).',
    });
  }

  const highlandStops = stops.filter((s) => s.terrain_profile === 'HIGHLAND_MOUNTAIN');
  if (highlandStops.length > 0) {
    advisories.push({
      id: 'adv-highland-grade',
      severity: 'WARNING',
      kind: 'HIGHLAND_GRADE',
      titleEn: `Highland Mountain Passes (${highlandStops.map((h) => h.name_en.split(' ')[0]).slice(0, 3).join(', ')})`,
      titleAr: `ممرات جبلية مرتفعة (${highlandStops.map((h) => h.name_ar.split(' ')[0]).slice(0, 3).join('، ')})`,
      detailEn: 'Steep escarpment climbs (Samarah / Manakhah / Raymah / Taiz). Engine retarder check, axle-weight balancing, and +11% terrain burn factor applied.',
      detailAr: 'عقبات ومرتفعات حادة (سمارة / مناخة / ريمة / تعز). يُنصح بفحص المكابح وتوزيع الأوزان مع تطبيق معامل التضاريس الجبلية.',
    });
  }

  const coastalHeatStops = stops.filter(
    (s) => s.terrain_profile === 'COASTAL_HEAT' || s.terrain_profile === 'PORT_TERMINAL'
  );
  if (coastalHeatStops.length > 0) {
    advisories.push({
      id: 'adv-coastal-heat',
      severity: isReefer ? 'WARNING' : 'INFO',
      kind: 'COASTAL_HEAT_REEFER',
      titleEn: isReefer
        ? 'Coastal Heat Reefer Alert (42°C+ Ambient)'
        : 'Red Sea / Gulf Coastal Port Heat & Humidity',
      titleAr: isReefer
        ? 'تنبيه التبريد لحرارة الساحل (+42° مئوية)'
        : 'حرارة ورطوبة الموانئ الساحلية (البحر الأحمر والخليج)',
      detailEn: isReefer
        ? 'Pre-cool trailer to target setpoint 2 hours before gate-in and verify auxiliary diesel generator reserve for border dwell.'
        : 'Schedule night departures out of coastal terminals (Aden, Hudaydah, Jeddah, Dammam, Dubai) for optimal tire & engine temperatures.',
      detailAr: isReefer
        ? 'يجب تبريد البراد مسبقاً قبل ساعتين من التحميل والتأكد من احتياطي ديزل وحدة التبريد أثناء الانتظار في المنفذ.'
        : 'يُفضل جدولة الانطلاق الليلي من الموانئ الساحلية (عدن، الحديدة، جدة، الدمام، دبي) للحفاظ على كفاءة المحرك والإطارات.',
    });
  }

  if (isCrossBorder) {
    advisories.push({
      id: 'adv-border-queue',
      severity: 'INFO',
      kind: 'BORDER_QUEUE',
      titleEn: 'Cross-Border Customs Inspection Window',
      titleAr: 'نافذة الفحص والتخليص الجمركي الحدودي',
      detailEn: 'Allow 4–8 hours for X-ray scanning, Bayan validation, and pallet cross-docking where bilateral plate rules apply.',
      detailAr: 'يُرجى احتساب 4 إلى 8 ساعات للفحص بالأشعة ومطابقة البيان الجمركي والتبادل عند المنفذ الحدودي.',
    });
  }

  return advisories;
}

/**
 * Deterministic Integer-Cent Multi-Currency Freight Estimator.
 * Enforces exact accounting invariant:
 *   baseLinehaulCents + crossBorderCustomsFeeCents + terrainAndPortSurchargeCents
 *   + coldChainReeferCents + urgencyAdjustmentCents === estimatedTotalCents
 */
export function estimateCorridorFreight(params: {
  originHubCode: string;
  destinationHubCode: string;
  waypointHubCode?: string;
  equipmentType?: string;
  weightTons?: number;
  urgency?: UrgencyLevel | string;
  fxRates?: FxRateMap;
  platformCommissionBps?: number;
  quickpayFeeBps?: number;
}): CorridorEstimateResult {
  const originHub = findHubByCode(params.originHubCode) ?? findHubByCode('YE-ADE')!;
  const destinationHub = findHubByCode(params.destinationHubCode) ?? findHubByCode('YE-SAH')!;
  const manualWaypointHub = params.waypointHubCode ? findHubByCode(params.waypointHubCode) : undefined;
  const equipmentType = (params.equipmentType || 'FLATBED_12M').toUpperCase();
  const weightTons = Math.min(60, Math.max(1, Number(params.weightTons) || 20));
  const urgency: UrgencyLevel =
    params.urgency === 'CRITICAL' || params.urgency === 'URGENT' ? params.urgency : 'STANDARD';
  const fxRates = params.fxRates ?? DEFAULT_FX_RATES;

  const isCrossBorder = originHub.country_iso2 !== destinationHub.country_iso2;
  const requiresSeaAirFeeder = Boolean(originHub.is_sea_air_feeder || destinationHub.is_sea_air_feeder);

  const autoSelectedBorderHubs =
    manualWaypointHub &&
    manualWaypointHub.hub_code !== originHub.hub_code &&
    manualWaypointHub.hub_code !== destinationHub.hub_code
      ? manualWaypointHub.hub_category === 'LAND_BORDER'
        ? [manualWaypointHub]
        : resolveOptimalBorderHubs(originHub, destinationHub)
      : resolveOptimalBorderHubs(originHub, destinationHub);

  // Build ordered unique route stops
  const rawStops: LogisticsHub[] = [originHub];
  if (
    manualWaypointHub &&
    manualWaypointHub.hub_code !== originHub.hub_code &&
    manualWaypointHub.hub_code !== destinationHub.hub_code
  ) {
    rawStops.push(manualWaypointHub);
  } else {
    rawStops.push(...autoSelectedBorderHubs);
  }
  rawStops.push(destinationHub);

  const routeStops: LogisticsHub[] = [];
  for (const s of rawStops) {
    if (!routeStops.some((r) => r.hub_code === s.hub_code)) {
      routeStops.push(s);
    }
  }

  let distanceKm = 0;
  for (let i = 0; i < routeStops.length - 1; i += 1) {
    distanceKm += legRoadKm(routeStops[i], routeStops[i + 1]);
  }
  distanceKm = Math.max(45, distanceKm);

  const equipmentSpec = findEquipmentSpec(equipmentType);
  const perKmCents = equipmentSpec.perKmRateCents;

  // 1. Base linehaul (distance * equipment rate + heavy payload factor above 18t), with equipment-specific minimum
  const payloadFactor = 1 + Math.max(0, weightTons - 18) * 0.015;
  const baseLinehaulCents = assertSafeIntegerCents(
    Math.max(equipmentSpec.minLinehaulCents, Math.round(distanceKm * perKmCents * payloadFactor)),
    'baseLinehaulCents'
  );

  // 2. Cross-border customs & transit fee (per crossing + documentation/escrow filing)
  const crossingCount = isCrossBorder ? Math.max(1, autoSelectedBorderHubs.length) : 0;
  const crossBorderCustomsFeeCents = assertSafeIntegerCents(
    crossingCount > 0 ? crossingCount * 28_500 + (originHub.country_iso2 === 'YE' || destinationHub.country_iso2 === 'YE' ? 9_500 : 0) : 0,
    'crossBorderCustomsFeeCents'
  );

  // 3. Mountain terrain, seaport gate drayage & Socotra sea/air feeder surcharge
  const maxTerrainBps = Math.max(
    originHub.terrain_surcharge_bps,
    destinationHub.terrain_surcharge_bps,
    manualWaypointHub?.terrain_surcharge_bps ?? 0
  );
  const portGateBonusCents =
    (originHub.hub_category === 'SEAPORT' ? 6_500 : 0) +
    (destinationHub.hub_category === 'SEAPORT' ? 6_500 : 0);
  const seaFeederBaseCents = requiresSeaAirFeeder ? 42_000 : 0;
  const terrainAndPortSurchargeCents = assertSafeIntegerCents(
    Math.round((baseLinehaulCents * maxTerrainBps) / 10_000) + portGateBonusCents + seaFeederBaseCents,
    'terrainAndPortSurchargeCents'
  );

  // 4. Cold-Chain / Reefer continuous diesel & ambient coastal heat surcharge
  const isReefer = equipmentSpec.isColdChain || equipmentType.includes('REEFER');
  const hasCoastalHeat = routeStops.some(
    (s) => s.terrain_profile === 'COASTAL_HEAT' || s.terrain_profile === 'PORT_TERMINAL'
  );
  const coldChainReeferCents = assertSafeIntegerCents(
    isReefer ? Math.round((baseLinehaulCents * (hasCoastalHeat ? 1_400 : 950)) / 10_000) + 7_500 : 0,
    'coldChainReeferCents'
  );

  // 5. Urgency priority tier
  const urgencyBps = urgency === 'CRITICAL' ? 2_200 : urgency === 'URGENT' ? 1_200 : 0;
  const subtotalBeforeUrgency =
    baseLinehaulCents +
    crossBorderCustomsFeeCents +
    terrainAndPortSurchargeCents +
    coldChainReeferCents;
  const urgencyAdjustmentCents = assertSafeIntegerCents(
    Math.round((subtotalBeforeUrgency * urgencyBps) / 10_000),
    'urgencyAdjustmentCents'
  );

  // Exact sum invariant
  const estimatedTotalCents = assertSafeIntegerCents(
    baseLinehaulCents +
      crossBorderCustomsFeeCents +
      terrainAndPortSurchargeCents +
      coldChainReeferCents +
      urgencyAdjustmentCents,
    'estimatedTotalCents'
  );

  const customsAdvisor = buildCustomsAdvisor(
    originHub,
    destinationHub,
    autoSelectedBorderHubs,
    isCrossBorder,
    requiresSeaAirFeeder
  );
  const corridorAdvisories = buildCorridorAdvisories(
    routeStops,
    equipmentType,
    isCrossBorder,
    requiresSeaAirFeeder
  );

  const borderDwellHours = customsAdvisor.estimatedClearanceHours;
  const avgSpeedKmh = routeStops.some((s) => s.terrain_profile === 'HIGHLAND_MOUNTAIN') ? 46 : 62;
  const driveHours = Math.max(2, Math.round(distanceKm / avgSpeedKmh));
  const estimatedTransitHours = driveHours + borderDwellHours + (requiresSeaAirFeeder ? 14 : 0);

  const escrowSplit = calculateEscrowSplit({
    grossAmountCents: estimatedTotalCents,
    platformCommissionBps: params.platformCommissionBps ?? 350,
    fuelAdvanceCents: 0,
    quickpayElected: false,
    quickpayFeeBps: params.quickpayFeeBps ?? 250,
  });

  const currencies = {} as CorridorEstimateResult['currencies'];
  for (const code of CURRENCY_CODES) {
    const conv = convertFromUsdCents(estimatedTotalCents, code, fxRates);
    currencies[code] = {
      usdCents: conv.usdCents,
      formattedEn: conv.formattedEn,
      formattedAr: conv.formattedAr,
      localMinorUnits: conv.localMinorUnits,
      fxRatePerUsd: conv.fxRatePerUsd,
    };
  }

  return {
    originHubCode: originHub.hub_code,
    destinationHubCode: destinationHub.hub_code,
    waypointHubCode: manualWaypointHub?.hub_code,
    originHub,
    destinationHub,
    manualWaypointHub,
    autoSelectedBorderHubs,
    routeStops,
    distanceKm,
    estimatedTransitHours,
    borderDwellHours,
    isCrossBorder,
    requiresSeaAirFeeder,
    equipmentType,
    weightTons,
    urgency,
    estimatedTotalCents,
    breakdownCents: {
      baseLinehaulCents,
      crossBorderCustomsFeeCents,
      terrainAndPortSurchargeCents,
      coldChainReeferCents,
      urgencyAdjustmentCents,
      estimatedTotalCents,
    },
    escrowSplit,
    currencies,
    customsAdvisor,
    corridorAdvisories,
  };
}
