/**
 * Trucker OS (trucker-ye.online) — Master 22-Type Commercial Truck & Equipment Catalog.
 *
 * Covers Yemen domestic, mountain highlands, coastal seaports, and GCC cross-border corridors.
 * All monetary rates are strict integer USD cents (BIGINT-safe).
 */

import type { LogisticsHub, TruckType } from './domain';

export type EquipmentCategoryId =
  | 'FLATBED_HEAVY'
  | 'CURTAINSIDE_DRY'
  | 'COLD_CHAIN'
  | 'CONTAINERS_INTERMODAL'
  | 'TANKERS_BULK'
  | 'SPECIALTY_REGIONAL';

export type CargoProfileId =
  | 'GENERAL_DRY'
  | 'PERISHABLE_PHARMA'
  | 'HEAVY_MACHINERY_STEEL'
  | 'INTERMODAL_CONTAINERS'
  | 'LIQUID_FUEL_BULK'
  | 'VEHICLES_LIVESTOCK';

export interface EquipmentCategorySpec {
  id: EquipmentCategoryId;
  labelEn: string;
  labelAr: string;
}

export interface EquipmentSpec {
  code: TruckType;
  category: EquipmentCategoryId;
  nameEn: string;
  nameAr: string;
  shortEn: string;
  shortAr: string;
  typicalPayloadMinTons: number;
  typicalPayloadMaxTons: number;
  defaultWeightTons: number;
  perKmRateCents: number; // integer USD cents
  minLinehaulCents: number; // integer USD cents
  isColdChain: boolean;
  isHeavyOversized: boolean;
  isHazmatCapable: boolean;
  gccCrossBorderCommon: boolean;
  mountainSuitable: boolean;
  recommendedCargoProfiles: CargoProfileId[];
  notesEn: string;
  notesAr: string;
}

export interface CargoProfileSpec {
  id: CargoProfileId;
  labelEn: string;
  labelAr: string;
  recommendedEquipmentCodes: TruckType[];
}

export interface CompatibilityGuidance {
  id: string;
  severity: 'OPTIMAL' | 'INFO' | 'WARNING' | 'CRITICAL';
  titleEn: string;
  titleAr: string;
  detailEn: string;
  detailAr: string;
  suggestedEquipmentCode?: TruckType;
}

export const EQUIPMENT_CATEGORIES: readonly EquipmentCategorySpec[] = [
  {
    id: 'FLATBED_HEAVY',
    labelEn: 'Flatbeds & Heavy Haul',
    labelAr: 'السطحات والنقل الثقيل',
  },
  {
    id: 'CURTAINSIDE_DRY',
    labelEn: 'Curtainsiders & Dry Cargo',
    labelAr: 'الستائر والبضائع الجافة',
  },
  {
    id: 'COLD_CHAIN',
    labelEn: 'Cold Chain / Temperature-Controlled',
    labelAr: 'سلاسل التبريد والتحكم الحراري',
  },
  {
    id: 'CONTAINERS_INTERMODAL',
    labelEn: 'Containers & Intermodal',
    labelAr: 'الحاويات والنقل متعدد الوسائط',
  },
  {
    id: 'TANKERS_BULK',
    labelEn: 'Tankers & Bulk',
    labelAr: 'الصهاريج والمواد السائبة',
  },
  {
    id: 'SPECIALTY_REGIONAL',
    labelEn: 'Specialty & Regional Fleet',
    labelAr: 'الأسطول التخصصي والإقليمي',
  },
] as const;

export const CARGO_PROFILES: readonly CargoProfileSpec[] = [
  {
    id: 'GENERAL_DRY',
    labelEn: 'General / Palletized Dry Goods',
    labelAr: 'بضائع جافة / طبليات عامة',
    recommendedEquipmentCodes: ['CURTAINSIDE', 'DRY_BOX_VAN', 'FLATBED_12M', 'MEGA_TRAILER', 'DYNA_LIGHT_TRUCK'],
  },
  {
    id: 'PERISHABLE_PHARMA',
    labelEn: 'Chilled / Frozen Food & Pharma',
    labelAr: 'أغذية ومستلزمات طبية مبردة/مجمدة',
    recommendedEquipmentCodes: ['REEFER_53', 'DUAL_TEMP_PHARMA_VAN'],
  },
  {
    id: 'HEAVY_MACHINERY_STEEL',
    labelEn: 'Heavy Machinery, Steel & Construction',
    labelAr: 'معدات ثقيلة وحديد ومواد بناء',
    recommendedEquipmentCodes: ['LOWBED_HEAVY', 'FLATBED_12M', 'FLATBED_13_6M', 'STEP_DECK', 'EXTENDABLE_BEAM', 'CRANE_BOOM_TRUCK'],
  },
  {
    id: 'INTERMODAL_CONTAINERS',
    labelEn: 'Port Containers (20ft / 40ft)',
    labelAr: 'حاويات الموانئ (20 / 40 قدم)',
    recommendedEquipmentCodes: ['CONTAINER_CHASSIS_40FT', 'CONTAINER_CHASSIS_20FT', 'SIDE_LOADER_CONTAINER'],
  },
  {
    id: 'LIQUID_FUEL_BULK',
    labelEn: 'Fuel, Liquids, Cement & Aggregates',
    labelAr: 'وقود وسوائل وأسمنت ومواد سائبة',
    recommendedEquipmentCodes: ['FUEL_TANKER', 'LIQUID_FOOD_TANKER', 'PNEUMATIC_BULK_CEMENT', 'TIPPER_DUMP'],
  },
  {
    id: 'VEHICLES_LIVESTOCK',
    labelEn: 'Vehicles, Livestock & Express Hotshot',
    labelAr: 'سيارات ومواشٍ وشحن سريع',
    recommendedEquipmentCodes: ['CAR_CARRIER', 'LIVESTOCK_CARRIER', 'PICKUP_HOTSHOT'],
  },
] as const;

export const MASTER_EQUIPMENT_CATALOG: readonly EquipmentSpec[] = [
  // 1. Flatbeds & Heavy Haul (5)
  {
    code: 'FLATBED_12M',
    category: 'FLATBED_HEAVY',
    nameEn: '12m Heavy Flatbed',
    nameAr: 'سطحة ثقيلة 12 متر',
    shortEn: '12m Flatbed',
    shortAr: 'سطحة 12م',
    typicalPayloadMinTons: 12,
    typicalPayloadMaxTons: 32,
    defaultWeightTons: 24,
    perKmRateCents: 255,
    minLinehaulCents: 26_000,
    isColdChain: false,
    isHeavyOversized: false,
    isHazmatCapable: false,
    gccCrossBorderCommon: true,
    mountainSuitable: true,
    recommendedCargoProfiles: ['GENERAL_DRY', 'HEAVY_MACHINERY_STEEL'],
    notesEn: 'Workhorse of Yemen port-to-highland and Al Wadeeah steel, timber, and bagged grain haulage.',
    notesAr: 'العمود الفقري لنقل الحديد والأخشاب والحبوب بين الموانئ اليمنية والمرتفعات والمنفذ السعودي.',
  },
  {
    code: 'FLATBED_13_6M',
    category: 'FLATBED_HEAVY',
    nameEn: '13.6m / 45ft Flatbed',
    nameAr: 'سطحة 13.6 متر / 45 قدم',
    shortEn: '13.6m / 45ft Flatbed',
    shortAr: 'سطحة 13.6م',
    typicalPayloadMinTons: 15,
    typicalPayloadMaxTons: 36,
    defaultWeightTons: 28,
    perKmRateCents: 275,
    minLinehaulCents: 28_000,
    isColdChain: false,
    isHeavyOversized: false,
    isHazmatCapable: false,
    gccCrossBorderCommon: true,
    mountainSuitable: false,
    recommendedCargoProfiles: ['HEAVY_MACHINERY_STEEL', 'GENERAL_DRY'],
    notesEn: 'GCC highway-standard long deck ideal for Saudi/UAE industrial corridors and wide pallet stacks.',
    notesAr: 'سطحة طويلة بمعيار الطرق الخليجية مثالية للمناطق الصناعية في السعودية والإمارات.',
  },
  {
    code: 'STEP_DECK',
    category: 'FLATBED_HEAVY',
    nameEn: 'Drop-Deck / Step-Deck',
    nameAr: 'سطحة منخفضة / ستيب ديك',
    shortEn: 'Step-Deck',
    shortAr: 'ستيب ديك',
    typicalPayloadMinTons: 14,
    typicalPayloadMaxTons: 34,
    defaultWeightTons: 26,
    perKmRateCents: 310,
    minLinehaulCents: 32_000,
    isColdChain: false,
    isHeavyOversized: true,
    isHazmatCapable: false,
    gccCrossBorderCommon: true,
    mountainSuitable: true,
    recommendedCargoProfiles: ['HEAVY_MACHINERY_STEEL'],
    notesEn: 'Lower deck height clears bridges and overhead gantries for tall generators and industrial skids.',
    notesAr: 'ارتفاع أرضي منخفض لتجاوز الجسور والأنفاق عند نقل المولدات والآلات المرتفعة.',
  },
  {
    code: 'LOWBED_HEAVY',
    category: 'FLATBED_HEAVY',
    nameEn: 'Lowboy / RGN Heavy Machinery',
    nameAr: 'لوبويد معدات ثقيلة / RGN',
    shortEn: 'Lowboy / RGN',
    shortAr: 'لوبويد ثقيل',
    typicalPayloadMinTons: 20,
    typicalPayloadMaxTons: 60,
    defaultWeightTons: 38,
    perKmRateCents: 440,
    minLinehaulCents: 48_000,
    isColdChain: false,
    isHeavyOversized: true,
    isHazmatCapable: false,
    gccCrossBorderCommon: true,
    mountainSuitable: false,
    recommendedCargoProfiles: ['HEAVY_MACHINERY_STEEL'],
    notesEn: 'Multi-axle detachable gooseneck for excavators, bulldozers, transformers, and oilfield rigs.',
    notesAr: 'متعددة المحاور لنقل الحفارات والجرافات والمحولات الكهربائية ومعدات حقول النفط.',
  },
  {
    code: 'EXTENDABLE_BEAM',
    category: 'FLATBED_HEAVY',
    nameEn: 'Extendable / Oversized Beam Trailer',
    nameAr: 'مقطورة تمديد للحمولات الطويلة',
    shortEn: 'Extendable Beam',
    shortAr: 'مقطورة تمديد',
    typicalPayloadMinTons: 18,
    typicalPayloadMaxTons: 50,
    defaultWeightTons: 34,
    perKmRateCents: 465,
    minLinehaulCents: 52_000,
    isColdChain: false,
    isHeavyOversized: true,
    isHazmatCapable: false,
    gccCrossBorderCommon: true,
    mountainSuitable: false,
    recommendedCargoProfiles: ['HEAVY_MACHINERY_STEEL'],
    notesEn: 'Telescopic chassis for long steel girders, wind/solar structures, pipes, and bridge beams.',
    notesAr: 'شاسيه تلسكوبي قابل للتمديد لنقل الجسور الفولاذية والأنابيب وهياكل الطاقة الشمسية.',
  },

  // 2. Curtainsiders & Dry Cargo (4)
  {
    code: 'CURTAINSIDE',
    category: 'CURTAINSIDE_DRY',
    nameEn: 'Curtainsider / Tautliner',
    nameAr: 'شاحنة ستارة عابرة للحدود / تارتلاينر',
    shortEn: 'Curtainsider',
    shortAr: 'ستارة حدودية',
    typicalPayloadMinTons: 10,
    typicalPayloadMaxTons: 28,
    defaultWeightTons: 22,
    perKmRateCents: 245,
    minLinehaulCents: 25_000,
    isColdChain: false,
    isHeavyOversized: false,
    isHazmatCapable: false,
    gccCrossBorderCommon: true,
    mountainSuitable: true,
    recommendedCargoProfiles: ['GENERAL_DRY'],
    notesEn: 'Fast side-loading weatherproof tarp preferred for GCC-Yemen cross-border customs inspections.',
    notesAr: 'تحميل جانبي سريع ومقاوم للأتربة، مفضلة في الفحص الجمركي بمنافذ الوديعة والبطحاء.',
  },
  {
    code: 'DRY_BOX_VAN',
    category: 'CURTAINSIDE_DRY',
    nameEn: 'Dry Box Van',
    nameAr: 'صندوق جاف مغلق',
    shortEn: 'Dry Box Van',
    shortAr: 'صندوق جاف',
    typicalPayloadMinTons: 6,
    typicalPayloadMaxTons: 24,
    defaultWeightTons: 18,
    perKmRateCents: 215,
    minLinehaulCents: 22_000,
    isColdChain: false,
    isHeavyOversized: false,
    isHazmatCapable: false,
    gccCrossBorderCommon: true,
    mountainSuitable: true,
    recommendedCargoProfiles: ['GENERAL_DRY'],
    notesEn: 'Hard-walled lockable enclosure for electronics, retail FMCG, textiles, and sealed parcels.',
    notesAr: 'صندوق مغلق ومحكم القفل لنقل الإلكترونيات والمواد الاستهلاكية والملابس والطرود.',
  },
  {
    code: 'MEGA_TRAILER',
    category: 'CURTAINSIDE_DRY',
    nameEn: 'High-Cube Box / Mega Trailer',
    nameAr: 'مقطورة صندوق عالي / ميجا',
    shortEn: 'Mega High-Cube',
    shortAr: 'ميجا صندوق عالي',
    typicalPayloadMinTons: 12,
    typicalPayloadMaxTons: 28,
    defaultWeightTons: 22,
    perKmRateCents: 260,
    minLinehaulCents: 27_000,
    isColdChain: false,
    isHeavyOversized: false,
    isHazmatCapable: false,
    gccCrossBorderCommon: true,
    mountainSuitable: false,
    recommendedCargoProfiles: ['GENERAL_DRY'],
    notesEn: '3m internal clearance (100+ CBM) for high-volume appliances, packaging, and e-commerce.',
    notesAr: 'ارتفاع داخلي 3 أمتار وسعة تتجاوز 100 متر مكعب للأجهزة المنزلية والمنتجات عالية الحجم.',
  },
  {
    code: 'DYNA_LIGHT_TRUCK',
    category: 'CURTAINSIDE_DRY',
    nameEn: 'Dyna / Light Box Truck',
    nameAr: 'دينا خفيفة / صندوق نقل داخلي',
    shortEn: 'Dyna Light Truck',
    shortAr: 'دينا خفيفة',
    typicalPayloadMinTons: 1.5,
    typicalPayloadMaxTons: 7,
    defaultWeightTons: 4,
    perKmRateCents: 145,
    minLinehaulCents: 14_000,
    isColdChain: false,
    isHeavyOversized: false,
    isHazmatCapable: false,
    gccCrossBorderCommon: false,
    mountainSuitable: true,
    recommendedCargoProfiles: ['GENERAL_DRY'],
    notesEn: 'Agile narrow-wheelbase urban & mountain-pass delivery truck ideal for Raymah, Al Mahwit, and Sana’a.',
    notesAr: 'شاحنة مرنة للمدن والعقبات الجبلية الضيقة مثل ريمة والمحويت وتعز وصنعاء.',
  },

  // 3. Cold Chain / Temperature-Controlled (2)
  {
    code: 'REEFER_53',
    category: 'COLD_CHAIN',
    nameEn: 'Reefer / Refrigerated & Freezer Truck',
    nameAr: 'براد مبرد ومجمد',
    shortEn: 'Reefer (+4°C/-18°C)',
    shortAr: 'براد تبريد وتجميد',
    typicalPayloadMinTons: 10,
    typicalPayloadMaxTons: 26,
    defaultWeightTons: 20,
    perKmRateCents: 330,
    minLinehaulCents: 34_000,
    isColdChain: true,
    isHeavyOversized: false,
    isHazmatCapable: false,
    gccCrossBorderCommon: true,
    mountainSuitable: true,
    recommendedCargoProfiles: ['PERISHABLE_PHARMA'],
    notesEn: 'Continuous diesel-powered refrigeration (-25°C to +15°C) rated for 48°C Red Sea & Gulf heat.',
    notesAr: 'تبريد وتجميد مستمر (-25° إلى +15° مئوية) مصمم لتحمل حرارة ساحل البحر الأحمر والخليج.',
  },
  {
    code: 'DUAL_TEMP_PHARMA_VAN',
    category: 'COLD_CHAIN',
    nameEn: 'Dual-Temp / Chilled Pharma & Food Van',
    nameAr: 'شاحنة تبريد مزدوجة للأغذية والأدوية',
    shortEn: 'Dual-Temp Pharma',
    shortAr: 'تبريد مزدوج أدوية',
    typicalPayloadMinTons: 2,
    typicalPayloadMaxTons: 14,
    defaultWeightTons: 8,
    perKmRateCents: 315,
    minLinehaulCents: 29_000,
    isColdChain: true,
    isHeavyOversized: false,
    isHazmatCapable: false,
    gccCrossBorderCommon: true,
    mountainSuitable: true,
    recommendedCargoProfiles: ['PERISHABLE_PHARMA'],
    notesEn: 'GDP-compliant dual-compartment chilled (+2°C/+8°C) and frozen zones with live thermal telemetry.',
    notesAr: 'مقصورتان حراريتان منفصلتان للأدوية واللقاحات (+2°/+8°) والأغذية مع مراقبة حرارية حية.',
  },

  // 4. Containers & Intermodal (3)
  {
    code: 'CONTAINER_CHASSIS_40FT',
    category: 'CONTAINERS_INTERMODAL',
    nameEn: '40ft Container Chassis',
    nameAr: 'شاسيه حاويات 40 قدم',
    shortEn: '40ft Chassis',
    shortAr: 'شاسيه 40 قدم',
    typicalPayloadMinTons: 14,
    typicalPayloadMaxTons: 32,
    defaultWeightTons: 26,
    perKmRateCents: 305,
    minLinehaulCents: 30_000,
    isColdChain: false,
    isHeavyOversized: false,
    isHazmatCapable: false,
    gccCrossBorderCommon: true,
    mountainSuitable: true,
    recommendedCargoProfiles: ['INTERMODAL_CONTAINERS'],
    notesEn: 'Twist-lock skeletal trailer for 40ft standard & High-Cube ISO containers from Aden, Jeddah, and Jebel Ali.',
    notesAr: 'مقطورة بأقفال حاويات معيارية 40 قدم وهاي كيوب من موانئ عدن والحديدة وجدة وجبل علي.',
  },
  {
    code: 'CONTAINER_CHASSIS_20FT',
    category: 'CONTAINERS_INTERMODAL',
    nameEn: '20ft Container Chassis',
    nameAr: 'شاسيه حاويات 20 قدم',
    shortEn: '20ft Chassis',
    shortAr: 'شاسيه 20 قدم',
    typicalPayloadMinTons: 10,
    typicalPayloadMaxTons: 26,
    defaultWeightTons: 20,
    perKmRateCents: 265,
    minLinehaulCents: 25_000,
    isColdChain: false,
    isHeavyOversized: false,
    isHazmatCapable: false,
    gccCrossBorderCommon: true,
    mountainSuitable: true,
    recommendedCargoProfiles: ['INTERMODAL_CONTAINERS'],
    notesEn: 'Heavy-duty 20ft ISO container chassis suited for dense port imports and tighter inland depots.',
    notesAr: 'شاسيه حاويات 20 قدم مثالي للبضائع عالية الكثافة والمستودعات الداخلية ذات المساحات المحدودة.',
  },
  {
    code: 'SIDE_LOADER_CONTAINER',
    category: 'CONTAINERS_INTERMODAL',
    nameEn: 'Side-Loader / Container Carrier',
    nameAr: 'ناقلة حاويات جانبية',
    shortEn: 'Side-Loader',
    shortAr: 'ناقلة جانبية',
    typicalPayloadMinTons: 12,
    typicalPayloadMaxTons: 30,
    defaultWeightTons: 24,
    perKmRateCents: 345,
    minLinehaulCents: 36_000,
    isColdChain: false,
    isHeavyOversized: false,
    isHazmatCapable: false,
    gccCrossBorderCommon: true,
    mountainSuitable: false,
    recommendedCargoProfiles: ['INTERMODAL_CONTAINERS'],
    notesEn: 'Self-loading hydraulic twin cranes ground 20ft/40ft containers without a yard reach-stacker.',
    notesAr: 'مجهزة برافعات هيدروليكية جانبية لتنزيل الحاويات مباشرة على الأرض دون الحاجة لرافعة ميناء.',
  },

  // 5. Tankers & Bulk (4)
  {
    code: 'FUEL_TANKER',
    category: 'TANKERS_BULK',
    nameEn: 'Fuel / Petroleum Tanker',
    nameAr: 'صهريج وقود ومشتقات نفطية',
    shortEn: 'Fuel Tanker',
    shortAr: 'صهريج وقود',
    typicalPayloadMinTons: 18,
    typicalPayloadMaxTons: 38,
    defaultWeightTons: 30,
    perKmRateCents: 320,
    minLinehaulCents: 34_000,
    isColdChain: false,
    isHeavyOversized: false,
    isHazmatCapable: true,
    gccCrossBorderCommon: true,
    mountainSuitable: true,
    recommendedCargoProfiles: ['LIQUID_FUEL_BULK'],
    notesEn: 'ADR baffled aluminum/steel fuel tanker (36,000–45,000 L) for diesel, petrol, and aviation fuel.',
    notesAr: 'صهريج وقود مطابق لمعايير السلامة ADR بسعة 36–45 ألف لتر لنقل الديزل والبنزين والوقود.',
  },
  {
    code: 'LIQUID_FOOD_TANKER',
    category: 'TANKERS_BULK',
    nameEn: 'Water / Chemical / Food-Grade Liquid Tanker',
    nameAr: 'صهريج سوائل / مياه / مواد غذائية',
    shortEn: 'Liquid / Food Tanker',
    shortAr: 'صهريج سوائل/غذائي',
    typicalPayloadMinTons: 14,
    typicalPayloadMaxTons: 34,
    defaultWeightTons: 26,
    perKmRateCents: 295,
    minLinehaulCents: 30_000,
    isColdChain: false,
    isHeavyOversized: false,
    isHazmatCapable: true,
    gccCrossBorderCommon: true,
    mountainSuitable: true,
    recommendedCargoProfiles: ['LIQUID_FUEL_BULK'],
    notesEn: 'Stainless-steel insulated tanker for potable water, edible oils, milk, and industrial liquids.',
    notesAr: 'صهريج ستانلس ستيل معزول لنقل المياه الصالحة للشرب والزيوت الغذائية والسوائل الصناعية.',
  },
  {
    code: 'PNEUMATIC_BULK_CEMENT',
    category: 'TANKERS_BULK',
    nameEn: 'Pneumatic Bulk / Cement Tanker',
    nameAr: 'صهريج مواد سائبة / أسمنت هوائي',
    shortEn: 'Bulk Cement Silo',
    shortAr: 'صهريج أسمنت هوائي',
    typicalPayloadMinTons: 20,
    typicalPayloadMaxTons: 40,
    defaultWeightTons: 32,
    perKmRateCents: 310,
    minLinehaulCents: 32_000,
    isColdChain: false,
    isHeavyOversized: false,
    isHazmatCapable: false,
    gccCrossBorderCommon: true,
    mountainSuitable: true,
    recommendedCargoProfiles: ['LIQUID_FUEL_BULK'],
    notesEn: 'Pressurized dry-bulk silo trailer with onboard air compressor for bulk cement, flour, and resins.',
    notesAr: 'صهريج سايلو مضغوط بضاغط هواء مدمج لتفريغ الأسمنت السائب والدقيق والحبيبات البلاستيكية.',
  },
  {
    code: 'TIPPER_DUMP',
    category: 'TANKERS_BULK',
    nameEn: 'Dump Truck / Tipper',
    nameAr: 'قلاب / شاحنة تفريغ',
    shortEn: 'Dump / Tipper',
    shortAr: 'قلاب تفريغ',
    typicalPayloadMinTons: 12,
    typicalPayloadMaxTons: 32,
    defaultWeightTons: 24,
    perKmRateCents: 260,
    minLinehaulCents: 24_000,
    isColdChain: false,
    isHeavyOversized: false,
    isHazmatCapable: false,
    gccCrossBorderCommon: false,
    mountainSuitable: true,
    recommendedCargoProfiles: ['LIQUID_FUEL_BULK', 'HEAVY_MACHINERY_STEEL'],
    notesEn: 'Hydraulic rear-tipping bed for quarry aggregates, sand, clinker, mining ore, and bulk grain.',
    notesAr: 'صندوق تفريغ هيدروليكي خلفي لنقل الكري والرمال والكلنكر والمواد التعدينية والحبوب السائبة.',
  },

  // 6. Specialty & Regional Fleet (4)
  {
    code: 'CAR_CARRIER',
    category: 'SPECIALTY_REGIONAL',
    nameEn: 'Car Carrier / Auto Transporter',
    nameAr: 'ناقلة سيارات',
    shortEn: 'Car Carrier',
    shortAr: 'ناقلة سيارات',
    typicalPayloadMinTons: 8,
    typicalPayloadMaxTons: 24,
    defaultWeightTons: 16,
    perKmRateCents: 340,
    minLinehaulCents: 36_000,
    isColdChain: false,
    isHeavyOversized: false,
    isHazmatCapable: false,
    gccCrossBorderCommon: true,
    mountainSuitable: false,
    recommendedCargoProfiles: ['VEHICLES_LIVESTOCK'],
    notesEn: 'Double-deck 6–8 vehicle transporter serving Jebel Ali, Riyadh, Jeddah, and Aden auto imports.',
    notesAr: 'ناقلة سيارات بطابقين (6–8 مركبات) تربط معارض جبل علي والرياض وجدة بموانئ عدن وصنعاء.',
  },
  {
    code: 'LIVESTOCK_CARRIER',
    category: 'SPECIALTY_REGIONAL',
    nameEn: 'Livestock Carrier',
    nameAr: 'شاحنة نقل مواشٍ',
    shortEn: 'Livestock Carrier',
    shortAr: 'ناقلة مواشٍ',
    typicalPayloadMinTons: 6,
    typicalPayloadMaxTons: 22,
    defaultWeightTons: 14,
    perKmRateCents: 285,
    minLinehaulCents: 28_000,
    isColdChain: false,
    isHeavyOversized: false,
    isHazmatCapable: false,
    gccCrossBorderCommon: true,
    mountainSuitable: true,
    recommendedCargoProfiles: ['VEHICLES_LIVESTOCK'],
    notesEn: 'Ventilated multi-tier cattle/sheep carrier with shaded canopy for Gulf & Red Sea livestock trade.',
    notesAr: 'مقصورات متعددة الطوابق جيدة التهوية ومظللة لتجارة المواشي بين موانئ اليمن ودول الخليج.',
  },
  {
    code: 'CRANE_BOOM_TRUCK',
    category: 'SPECIALTY_REGIONAL',
    nameEn: 'Crane Truck / Boom Truck',
    nameAr: 'شاحنة رافعة / ونش',
    shortEn: 'Crane / Boom Truck',
    shortAr: 'شاحنة ونش/رافعة',
    typicalPayloadMinTons: 6,
    typicalPayloadMaxTons: 20,
    defaultWeightTons: 12,
    perKmRateCents: 360,
    minLinehaulCents: 35_000,
    isColdChain: false,
    isHeavyOversized: true,
    isHazmatCapable: false,
    gccCrossBorderCommon: false,
    mountainSuitable: true,
    recommendedCargoProfiles: ['HEAVY_MACHINERY_STEEL'],
    notesEn: 'Flatbed equipped with 7–15t hydraulic knuckle-boom crane for remote site self-unloading.',
    notesAr: 'شاحنة مجهزة بونش هيدروليكي (7–15 طن) للتحميل والتنزيل الذاتي في المواقع الإنشائية والنائية.',
  },
  {
    code: 'PICKUP_HOTSHOT',
    category: 'SPECIALTY_REGIONAL',
    nameEn: 'Pickup / Hotshot',
    nameAr: 'بيك أب / هوت شوت سريع',
    shortEn: 'Pickup / Hotshot',
    shortAr: 'بيك أب سريع',
    typicalPayloadMinTons: 0.5,
    typicalPayloadMaxTons: 3.5,
    defaultWeightTons: 2,
    perKmRateCents: 125,
    minLinehaulCents: 11_000,
    isColdChain: false,
    isHeavyOversized: false,
    isHazmatCapable: false,
    gccCrossBorderCommon: true,
    mountainSuitable: true,
    recommendedCargoProfiles: ['VEHICLES_LIVESTOCK', 'GENERAL_DRY'],
    notesEn: 'Urgent express 4x4 pickup / hotshot courier for spare parts, oilfield tools, and fast last-mile.',
    notesAr: 'شحن عاجل بمركبات دفع رباعي لنقل قطع الغيار ومعدات حقول النفط والتوصيل السريع.',
  },
] as const;

const LEGACY_EQUIPMENT_ALIASES: Record<string, TruckType> = {
  CURTAINSIDER: 'CURTAINSIDE',
  REEFER_CHILLED: 'REEFER_53',
  REEFER_FROZEN: 'REEFER_53',
  WATER_TANKER: 'LIQUID_FOOD_TANKER',
};

const EQUIPMENT_MAP: ReadonlyMap<string, EquipmentSpec> = new Map(
  MASTER_EQUIPMENT_CATALOG.map((item) => [item.code, item])
);

export function normalizeEquipmentCode(code?: string): TruckType {
  if (!code) return 'FLATBED_12M';
  const upper = code.trim().toUpperCase();
  if (EQUIPMENT_MAP.has(upper)) return upper as TruckType;
  if (LEGACY_EQUIPMENT_ALIASES[upper]) return LEGACY_EQUIPMENT_ALIASES[upper];
  return 'FLATBED_12M';
}

export function findEquipmentSpec(code?: string): EquipmentSpec {
  const normalized = normalizeEquipmentCode(code);
  return EQUIPMENT_MAP.get(normalized) ?? MASTER_EQUIPMENT_CATALOG[0];
}

export function getEquipmentLabel(code: string | undefined, locale: 'en' | 'ar'): string {
  const spec = findEquipmentSpec(code);
  return locale === 'ar' ? spec.nameAr : spec.nameEn;
}

export function searchEquipmentCatalog(
  query: string,
  category?: EquipmentCategoryId | 'ALL'
): EquipmentSpec[] {
  const q = query.trim().toLowerCase();
  return MASTER_EQUIPMENT_CATALOG.filter((item) => {
    if (category && category !== 'ALL' && item.category !== category) return false;
    if (!q) return true;
    const hay = `${item.code} ${item.nameEn} ${item.nameAr} ${item.shortEn} ${item.shortAr} ${item.notesEn} ${item.notesAr}`.toLowerCase();
    return hay.includes(q);
  });
}

/**
 * Smart Truck-to-Cargo & Corridor Compatibility Engine.
 * Evaluates equipment specs against cargo profile, payload tonnage, and corridor terrain/climate.
 */
export function evaluateTruckCargoCompatibility(params: {
  equipmentCode: string;
  cargoProfile: CargoProfileId;
  weightTons: number;
  originHub: LogisticsHub;
  destinationHub: LogisticsHub;
  routeStops: LogisticsHub[];
}): CompatibilityGuidance[] {
  const spec = findEquipmentSpec(params.equipmentCode);
  const items: CompatibilityGuidance[] = [];

  const hasCoastalHeat = params.routeStops.some(
    (s) => s.terrain_profile === 'COASTAL_HEAT' || s.terrain_profile === 'PORT_TERMINAL'
  );
  const hasHighlandPass = params.routeStops.some(
    (s) => s.terrain_profile === 'HIGHLAND_MOUNTAIN'
  );
  const isCrossBorder = params.originHub.country_iso2 !== params.destinationHub.country_iso2;

  // 1. Payload Exceeds Truck Capacity
  if (params.weightTons > spec.typicalPayloadMaxTons) {
    const upgradeCode: TruckType =
      params.weightTons > 36
        ? 'LOWBED_HEAVY'
        : params.cargoProfile === 'PERISHABLE_PHARMA'
          ? 'REEFER_53'
          : params.cargoProfile === 'INTERMODAL_CONTAINERS'
            ? 'CONTAINER_CHASSIS_40FT'
            : 'FLATBED_13_6M';
    items.push({
      id: 'compat-overweight',
      severity: 'CRITICAL',
      titleEn: `Payload (${params.weightTons}t) exceeds ${spec.shortEn} rated max (${spec.typicalPayloadMaxTons}t)`,
      titleAr: `الوزن (${params.weightTons} طن) يتجاوز الحمولة القصوى لـ ${spec.shortAr} (${spec.typicalPayloadMaxTons} طن)`,
      detailEn: `Axle-load weighbridges at ports and borders will reject overweight loads. Upgrade to higher-capacity equipment or split into two trips.`,
      detailAr: `موازين المحاور في الموانئ والمنافذ ترفض الأوزان الزائدة. يُوصى بالترقية لشاحنة ذات حمولة أعلى أو تقسيم الشحنة.`,
      suggestedEquipmentCode: upgradeCode !== spec.code ? upgradeCode : undefined,
    });
  }

  // 2. Perishable / Pharma Cargo on Non-Cold-Chain Truck (especially Hot Coastal Hubs)
  if (params.cargoProfile === 'PERISHABLE_PHARMA' && !spec.isColdChain) {
    const suggested: TruckType = params.weightTons <= 12 ? 'DUAL_TEMP_PHARMA_VAN' : 'REEFER_53';
    items.push({
      id: 'compat-coldchain-required',
      severity: 'CRITICAL',
      titleEn: hasCoastalHeat
        ? 'High Coastal Heat Risk — Reefer / Dual-Temp Unit Required'
        : 'Temperature-Controlled Equipment Required for Perishables / Pharma',
      titleAr: hasCoastalHeat
        ? 'خطر حرارة الساحل المرتفعة — يلزم براد أو شاحنة تبريد مزدوجة'
        : 'يلزم نقل مبرد للأغذية والمستلزمات الطبية الحساسة للحرارة',
      detailEn: hasCoastalHeat
        ? 'Ambient temperatures along Al Hudaydah, Aden, Jazan, and Dubai exceed 42°C. Switch to a Reefer or Dual-Temp Pharma unit to protect cargo integrity.'
        : 'Dry trailers cannot maintain +2°C/+8°C or -18°C cold-chain thresholds. Switch to a refrigerated unit.',
      detailAr: hasCoastalHeat
        ? 'تتجاوز درجات الحرارة في الحديدة وعدن وجازان ودبي 42° مئوية. استبدل الشاحنة ببراد مبرد أو شاحنة تبريد مزدوجة لحماية البضاعة.'
        : 'المقطورات الجافة لا تحفظ درجات التبريد المطلوبة. يُرجى التبديل إلى وحدة تبريد معتمدة.',
      suggestedEquipmentCode: suggested,
    });
  }

  // 3. Heavy Machinery / Steel on Light / Enclosed Box
  if (
    params.cargoProfile === 'HEAVY_MACHINERY_STEEL' &&
    !['FLATBED_12M', 'FLATBED_13_6M', 'STEP_DECK', 'LOWBED_HEAVY', 'EXTENDABLE_BEAM', 'CRANE_BOOM_TRUCK', 'TIPPER_DUMP'].includes(spec.code)
  ) {
    const suggested: TruckType = params.weightTons >= 28 ? 'LOWBED_HEAVY' : 'FLATBED_12M';
    items.push({
      id: 'compat-heavy-machinery',
      severity: 'WARNING',
      titleEn: 'Switch to Lowboy or Flatbed for Heavy Machinery / Steel',
      titleAr: 'يُنصح باستخدام لوبويد أو سطحة للمعدات الثقيلة والحديد',
      detailEn: 'Overhead crane loading and chained lashing points require an open Flatbed, Step-Deck, or RGN Lowboy.',
      detailAr: 'التحميل بالرافعات وتثبيت السلاسل يتطلب سطحة مفتوحة أو لوبويد معدات ثقيلة بدلاً من الصندوق المغلق.',
      suggestedEquipmentCode: suggested,
    });
  }

  // 4. Port Containers on Non-Container Chassis
  if (
    params.cargoProfile === 'INTERMODAL_CONTAINERS' &&
    !['CONTAINER_CHASSIS_40FT', 'CONTAINER_CHASSIS_20FT', 'SIDE_LOADER_CONTAINER', 'FLATBED_12M'].includes(spec.code)
  ) {
    const suggested: TruckType = params.weightTons > 22 ? 'CONTAINER_CHASSIS_40FT' : 'CONTAINER_CHASSIS_20FT';
    items.push({
      id: 'compat-container-chassis',
      severity: 'WARNING',
      titleEn: 'Use Twist-Lock Container Chassis for ISO Port Containers',
      titleAr: 'استخدم شاسيه حاويات بأقفال تويست لوك لحاويات الموانئ',
      detailEn: 'Aden, Al Hudaydah, Jeddah, and Jebel Ali container terminals mandate certified twist-lock chassis at gate-in.',
      detailAr: 'محطات الحاويات في عدن والحديدة وجدة وجبل علي تشترط شاسيه حاويات معتمد بأقفال أمان.',
      suggestedEquipmentCode: suggested,
    });
  }

  // 5. Fuel / Bulk Liquids on Non-Tanker
  if (
    params.cargoProfile === 'LIQUID_FUEL_BULK' &&
    spec.category !== 'TANKERS_BULK'
  ) {
    items.push({
      id: 'compat-tanker-required',
      severity: 'CRITICAL',
      titleEn: 'Certified Tanker or Tipper Required for Fuel / Bulk Cargo',
      titleAr: 'يلزم صهريج معتمد أو قلاب للوقود والسوائل والمواد السائبة',
      detailEn: 'Select a Fuel Tanker, Food-Grade Liquid Tanker, Pneumatic Cement Silo, or Dump Tipper matching your bulk commodity.',
      detailAr: 'اختر صهريج وقود أو صهريج سوائل غذائية أو صهريج أسمنت هوائي أو قلاب حسب طبيعة المادة السائبة.',
      suggestedEquipmentCode: 'FUEL_TANKER',
    });
  }

  // 6. Highland Mountain Escarpment Axle / Turning Tip for Long/Oversized Trailers
  if (hasHighlandPass && !spec.mountainSuitable) {
    items.push({
      id: 'compat-mountain-length',
      severity: 'WARNING',
      titleEn: 'High-Altitude Yemen Mountain Pass Guidance (Axle & Turning Radius)',
      titleAr: 'تنبيه الممرات الجبلية المرتفعة في اليمن (المحاور ونصف قطر الدوران)',
      detailEn: `${spec.shortEn} requires pilot escort or split-axle verification on steep hairpins (Samarah, Manakhah, Raymah, Taiz). A 12m Flatbed or Curtainsider clears passes faster.`,
      detailAr: `تتطلب ${spec.shortAr} تنسيقاً مسبقاً على المنعطفات الحادة (سمارة، مناخة، ريمة، تعز). السطحة 12م أو الستارة أسرع وأكثر مرونة في المرتفعات.`,
      suggestedEquipmentCode: params.cargoProfile === 'GENERAL_DRY' ? 'CURTAINSIDE' : 'FLATBED_12M',
    });
  }

  // 7. Cross-Border Light Truck Note
  if (isCrossBorder && !spec.gccCrossBorderCommon) {
    items.push({
      id: 'compat-crossborder-fleet',
      severity: 'INFO',
      titleEn: 'Cross-Border GCC Fleet Note',
      titleAr: 'ملاحظة أسطول العبور الخليجي',
      detailEn: `${spec.shortEn} is primarily operated for domestic routes. For faster Al Wadeeah / Shahn / Batha border clearance, Curtainsiders, 12m Flatbeds, and Reefers have highest carrier availability.`,
      detailAr: `تُستخدم ${spec.shortAr} غالباً للنقل الداخلي. لتخليص أسرع عبر الوديعة وشحن والبطحاء، تتوفر الستائر والسطحات والبرادات بشكل أوسع.`,
    });
  }

  // 8. Optimal Match Confirmation when zero Critical/Warning flags exist
  if (items.filter((i) => i.severity === 'CRITICAL' || i.severity === 'WARNING').length === 0) {
    items.unshift({
      id: 'compat-optimal',
      severity: 'OPTIMAL',
      titleEn: `Optimal Equipment Match — ${spec.shortEn} (${spec.typicalPayloadMinTons}–${spec.typicalPayloadMaxTons}t)`,
      titleAr: `توافق مثالي للمعدة — ${spec.shortAr} (${spec.typicalPayloadMinTons}–${spec.typicalPayloadMaxTons} طن)`,
      detailEn: spec.notesEn,
      detailAr: spec.notesAr,
    });
  }

  return items;
}
