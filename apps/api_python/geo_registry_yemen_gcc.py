"""Trucker OS (trucker-ye.online) — Unified Yemen (22 Governorates) & 6-Country GCC Geo-Registry Mirror.

Mirrors `packages/shared-contracts/src/geoRegistry.ts` for FastAPI corridor estimation,
spatial search, and PostGIS hub seeding with strict integer USD-cent accounting invariants.
"""

from __future__ import annotations

import math
from dataclasses import dataclass
from typing import Any


@dataclass(frozen=True)
class GeoHubSpec:
    hub_code: str
    slug: str
    name_en: str
    name_ar: str
    country_iso2: str
    governorate_or_region_en: str
    governorate_or_region_ar: str
    hub_category: str
    tier: int
    local_currency_zone: str
    latitude: float
    longitude: float
    customs_clearance_available: bool = False
    customs_dwell_hours: int = 0
    terrain_profile: str = "DESERT_HIGHWAY"
    is_sea_air_feeder: bool = False
    yemen_governorate_id: str | None = None


# Canonical 104-node Yemen (all 22 governorates) & 6-country GCC master index
MASTER_GEO_HUBS: tuple[GeoHubSpec, ...] = (
    # Yemen — All 22 Governorates + Key Seaports, Industrial & Borders
    GeoHubSpec("YE-SAH", "sanaa-hub", "Sana'a Capital (Amanat Al Asimah)", "أمانة العاصمة — صنعاء", "YE", "Sana'a Capital Municipality", "أمانة العاصمة صنعاء", "GOVERNORATE_CAPITAL", 1, "YER_SANAA", 15.3694, 44.191, True, 3, "HIGHLAND_MOUNTAIN", False, "YE-GOV-01"),
    GeoHubSpec("YE-SAN", "sanaa-governorate", "Sana'a Governorate (Bani Matar / Manakhah)", "محافظة صنعاء (بني مطر / مناخة)", "YE", "Sana'a Governorate", "محافظة صنعاء", "GOVERNORATE_CAPITAL", 2, "YER_SANAA", 15.1667, 43.95, False, 0, "HIGHLAND_MOUNTAIN", False, "YE-GOV-02"),
    GeoHubSpec("YE-ADE", "aden-port", "Aden Seaport & Container Terminal", "ميناء عدن ومحطة الحاويات", "YE", "Aden", "عدن", "SEAPORT", 1, "YER_ADEN", 12.7855, 45.0187, True, 6, "PORT_TERMINAL", False, "YE-GOV-03"),
    GeoHubSpec("YE-AFZ", "aden-free-zone", "Aden Free Zone & Caltex Logistics Park", "المنطقة الحرة عدن", "YE", "Aden", "عدن", "INDUSTRIAL_CITY", 2, "YER_ADEN", 12.838, 45.036, True, 4, "COASTAL_HEAT", False, "YE-GOV-03"),
    GeoHubSpec("YE-TAI", "taiz-hub", "Taiz City Hub", "تعز — المركز التجاري", "YE", "Taiz", "تعز", "GOVERNORATE_CAPITAL", 1, "YER_ADEN", 13.5779, 44.0178, False, 0, "HIGHLAND_MOUNTAIN", False, "YE-GOV-04"),
    GeoHubSpec("YE-HWB", "taiz-al-hawban-industrial", "Al-Hawban Industrial Zone (Taiz)", "المنطقة الصناعية الحوبان", "YE", "Taiz", "تعز", "INDUSTRIAL_CITY", 2, "YER_SANAA", 13.6195, 44.0865, False, 0, "HIGHLAND_MOUNTAIN", False, "YE-GOV-04"),
    GeoHubSpec("YE-MOK", "al-mokha-port", "Al Mokha Seaport", "ميناء المخا", "YE", "Taiz", "تعز", "SEAPORT", 2, "YER_ADEN", 13.3159, 43.2498, True, 5, "COASTAL_HEAT", False, "YE-GOV-04"),
    GeoHubSpec("YE-HOD", "al-hudaydah-port", "Al Hudaydah Seaport", "ميناء الحديدة", "YE", "Al Hudaydah", "الحديدة", "SEAPORT", 1, "YER_SANAA", 14.798, 42.9545, True, 6, "COASTAL_HEAT", False, "YE-GOV-05"),
    GeoHubSpec("YE-SLF", "al-saleef-port", "Al Saleef Bulk Port", "ميناء الصليف", "YE", "Al Hudaydah", "الحديدة", "SEAPORT", 2, "YER_SANAA", 15.3081, 42.6719, True, 5, "COASTAL_HEAT", False, "YE-GOV-05"),
    GeoHubSpec("YE-BJL", "bajil-industrial", "Bajil Industrial & Cement Hub", "باجل الصناعية", "YE", "Al Hudaydah", "الحديدة", "INDUSTRIAL_CITY", 3, "YER_SANAA", 15.0584, 43.2851, False, 0, "COASTAL_HEAT", False, "YE-GOV-05"),
    GeoHubSpec("YE-RIY", "al-mukalla-port", "Al Mukalla Seaport (Hadramaut)", "ميناء المكلا (حضرموت)", "YE", "Hadramaut", "حضرموت", "SEAPORT", 1, "YER_ADEN", 14.5425, 49.1242, True, 5, "PORT_TERMINAL", False, "YE-GOV-06"),
    GeoHubSpec("YE-GXF", "seiyun-hub", "Seiyun Valley Hub (Hadramaut)", "سيئون — وادي حضرموت", "YE", "Hadramaut", "حضرموت", "COMMERCIAL_HUB", 2, "YER_ADEN", 15.9432, 48.7873, False, 0, "DESERT_HIGHWAY", False, "YE-GOV-06"),
    GeoHubSpec("YE-SHR", "ash-shihr-terminal", "Ash Shihr Energy & Coastal Port", "ميناء الشحر", "YE", "Hadramaut", "حضرموت", "SEAPORT", 3, "YER_ADEN", 14.7594, 49.6064, True, 4, "COASTAL_HEAT", False, "YE-GOV-06"),
    GeoHubSpec("YE-WAD", "al-wadeeah-border", "Al-Wadiah Land Border (YE ↔ SA)", "منفذ الوديعة البري", "YE", "Hadramaut", "حضرموت", "LAND_BORDER", 1, "SAR", 16.9522, 47.0689, True, 8, "DESERT_HIGHWAY", False, "YE-GOV-06"),
    GeoHubSpec("YE-IBB", "ibb-hub", "Ibb Governorate Hub", "إب — المحور المركزي", "YE", "Ibb", "إب", "GOVERNORATE_CAPITAL", 1, "YER_SANAA", 13.9667, 44.1833, False, 0, "HIGHLAND_MOUNTAIN", False, "YE-GOV-07"),
    GeoHubSpec("YE-YRM", "yarim-hub", "Yarim Pass Transit Hub (Ibb)", "يريم — ممر سمارة", "YE", "Ibb", "إب", "COMMERCIAL_HUB", 3, "YER_SANAA", 14.298, 44.3779, False, 0, "HIGHLAND_MOUNTAIN", False, "YE-GOV-07"),
    GeoHubSpec("YE-DHM", "dhamar-hub", "Dhamar Governorate Hub", "ذمار", "YE", "Dhamar", "ذمار", "GOVERNORATE_CAPITAL", 2, "YER_SANAA", 14.5427, 44.4051, False, 0, "HIGHLAND_MOUNTAIN", False, "YE-GOV-08"),
    GeoHubSpec("YE-MBR", "mabar-hub", "Ma'bar Logistics Corridor (Dhamar)", "معبر (ذمار)", "YE", "Dhamar", "ذمار", "COMMERCIAL_HUB", 3, "YER_SANAA", 14.7921, 44.2896, False, 0, "HIGHLAND_MOUNTAIN", False, "YE-GOV-08"),
    GeoHubSpec("YE-MAR", "marib-hub", "Marib City & Corridor Hub", "مأرب", "YE", "Marib", "مأرب", "GOVERNORATE_CAPITAL", 1, "YER_ADEN", 15.4542, 45.3269, False, 0, "DESERT_HIGHWAY", False, "YE-GOV-09"),
    GeoHubSpec("YE-SFR", "safer-energy-terminal", "Safer Oil & Gas Logistics Terminal", "صافر (مأرب)", "YE", "Marib", "مأرب", "INDUSTRIAL_CITY", 3, "YER_ADEN", 15.569, 45.804, False, 0, "DESERT_HIGHWAY", False, "YE-GOV-09"),
    GeoHubSpec("YE-GHY", "al-ghaydah-hub", "Al Ghaydah (Al Mahrah Capital)", "الغيضة (المهرة)", "YE", "Al Mahrah", "المهرة", "GOVERNORATE_CAPITAL", 2, "YER_ADEN", 16.2079, 52.176, False, 0, "COASTAL_HEAT", False, "YE-GOV-10"),
    GeoHubSpec("YE-NSH", "nishtun-port", "Nishtun Seaport (Al Mahrah)", "ميناء نشطون", "YE", "Al Mahrah", "المهرة", "SEAPORT", 2, "YER_ADEN", 15.8225, 52.2389, True, 5, "PORT_TERMINAL", False, "YE-GOV-10"),
    GeoHubSpec("YE-SHN", "shahn-border", "Shahn Land Border (YE ↔ OM)", "منفذ شحن البري", "YE", "Al Mahrah", "المهرة", "LAND_BORDER", 1, "OMR", 17.7751, 52.4956, True, 6, "DESERT_HIGHWAY", False, "YE-GOV-10"),
    GeoHubSpec("YE-SRF", "sarfait-border", "Sarfait Coastal Border (YE ↔ OM)", "منفذ صرفيت البري", "YE", "Al Mahrah", "المهرة", "LAND_BORDER", 2, "OMR", 16.6889, 53.0958, True, 5, "HIGHLAND_MOUNTAIN", False, "YE-GOV-10"),
    GeoHubSpec("YE-AXK", "ataq-hub", "Ataq (Shabwah Capital)", "عتق (شبوة)", "YE", "Shabwah", "شبوة", "GOVERNORATE_CAPITAL", 2, "YER_ADEN", 14.5377, 46.8319, False, 0, "DESERT_HIGHWAY", False, "YE-GOV-11"),
    GeoHubSpec("YE-BLH", "balhaf-bir-ali-port", "Balhaf / Bir Ali Coastal Terminal", "بلحاف / بئر علي", "YE", "Shabwah", "شبوة", "SEAPORT", 3, "YER_ADEN", 13.9912, 48.1864, False, 0, "COASTAL_HEAT", False, "YE-GOV-11"),
    GeoHubSpec("YE-ZJB", "zinjibar-hub", "Zinjibar (Abyan Capital)", "زنجبار (أبين)", "YE", "Abyan", "أبين", "GOVERNORATE_CAPITAL", 2, "YER_ADEN", 13.1287, 45.3807, False, 0, "COASTAL_HEAT", False, "YE-GOV-12"),
    GeoHubSpec("YE-SHQ", "shuqrah-hub", "Shuqrah Coastal Staging Hub (Abyan)", "شقرة (أبين)", "YE", "Abyan", "أبين", "COMMERCIAL_HUB", 3, "YER_ADEN", 13.3574, 45.6942, False, 0, "COASTAL_HEAT", False, "YE-GOV-12"),
    GeoHubSpec("YE-LJH", "al-houta-hub", "Al Houta (Lahij Capital)", "الحوطة (لحج)", "YE", "Lahij", "لحج", "GOVERNORATE_CAPITAL", 2, "YER_ADEN", 13.0622, 44.8819, False, 0, "COASTAL_HEAT", False, "YE-GOV-13"),
    GeoHubSpec("YE-AND", "al-anad-logistics", "Al-Anad Highway Junction (Lahij)", "تقاطع العند (لحج)", "YE", "Lahij", "لحج", "COMMERCIAL_HUB", 3, "YER_ADEN", 13.1753, 44.7731, False, 0, "DESERT_HIGHWAY", False, "YE-GOV-13"),
    GeoHubSpec("YE-DHL", "al-dhale-hub", "Al Dhale' Governorate Hub", "الضالع", "YE", "Al Dhale'", "الضالع", "GOVERNORATE_CAPITAL", 2, "YER_ADEN", 13.6957, 44.7314, False, 0, "HIGHLAND_MOUNTAIN", False, "YE-GOV-14"),
    GeoHubSpec("YE-QTB", "qaatabah-hub", "Qa'atabah Transit Station", "قعطبة (الضالع)", "YE", "Al Dhale'", "الضالع", "COMMERCIAL_HUB", 3, "YER_ADEN", 13.8414, 44.6967, False, 0, "HIGHLAND_MOUNTAIN", False, "YE-GOV-14"),
    GeoHubSpec("YE-BYD", "al-bayda-hub", "Al Bayda Governorate Hub", "البيضاء", "YE", "Al Bayda", "البيضاء", "GOVERNORATE_CAPITAL", 2, "YER_SANAA", 13.9852, 45.5727, False, 0, "HIGHLAND_MOUNTAIN", False, "YE-GOV-15"),
    GeoHubSpec("YE-RDA", "radaa-hub", "Rada'a Commercial Hub", "رداع (البيضاء)", "YE", "Al Bayda", "البيضاء", "COMMERCIAL_HUB", 3, "YER_SANAA", 14.4126, 44.8396, False, 0, "HIGHLAND_MOUNTAIN", False, "YE-GOV-15"),
    GeoHubSpec("YE-HJJ", "hajjah-hub", "Hajjah Governorate Hub", "حجة", "YE", "Hajjah", "حجة", "GOVERNORATE_CAPITAL", 2, "YER_SANAA", 15.6917, 43.6028, False, 0, "HIGHLAND_MOUNTAIN", False, "YE-GOV-16"),
    GeoHubSpec("YE-HRD", "haradh-border", "Haradh Land Border (YE ↔ SA West)", "منفذ حرض البري", "YE", "Hajjah", "حجة", "LAND_BORDER", 1, "SAR", 16.4044, 43.0772, True, 9, "COASTAL_HEAT", False, "YE-GOV-16"),
    GeoHubSpec("YE-MDI", "midi-port", "Midi Coastal Port (Hajjah)", "ميناء ميدي (حجة)", "YE", "Hajjah", "حجة", "SEAPORT", 3, "YER_ADEN", 16.3197, 42.8114, False, 0, "COASTAL_HEAT", False, "YE-GOV-16"),
    GeoHubSpec("YE-AMR", "amran-hub", "Amran Industrial & Governorate Hub", "عمران", "YE", "Amran", "عمران", "GOVERNORATE_CAPITAL", 2, "YER_SANAA", 15.6594, 43.9439, False, 0, "HIGHLAND_MOUNTAIN", False, "YE-GOV-17"),
    GeoHubSpec("YE-SDH", "sadah-hub", "Sa'dah Governorate Hub", "صعدة", "YE", "Sa'dah", "صعدة", "GOVERNORATE_CAPITAL", 2, "YER_SANAA", 16.9402, 43.7639, False, 0, "HIGHLAND_MOUNTAIN", False, "YE-GOV-18"),
    GeoHubSpec("YE-ALB", "alab-border", "Alab / Baqim Border (YE ↔ SA)", "منفذ علب / باقم", "YE", "Sa'dah", "صعدة", "LAND_BORDER", 3, "SAR", 17.4608, 43.4714, True, 9, "HIGHLAND_MOUNTAIN", False, "YE-GOV-18"),
    GeoHubSpec("YE-JWF", "al-hazm-hub", "Al Hazm (Al Jawf Capital)", "الحزم (الجوف)", "YE", "Al Jawf", "الجوف", "GOVERNORATE_CAPITAL", 2, "YER_SANAA", 16.1641, 44.7769, False, 0, "DESERT_HIGHWAY", False, "YE-GOV-19"),
    GeoHubSpec("YE-BUQ", "al-buq-border", "Al-Buq' / Al-Khadra Border", "منفذ البقع / الخضراء", "YE", "Al Jawf", "الجوف", "LAND_BORDER", 2, "SAR", 17.3406, 44.5789, True, 8, "DESERT_HIGHWAY", False, "YE-GOV-19"),
    GeoHubSpec("YE-MHW", "al-mahwit-hub", "Al Mahwit Governorate Hub", "المحويت", "YE", "Al Mahwit", "المحويت", "GOVERNORATE_CAPITAL", 2, "YER_SANAA", 15.4701, 43.5448, False, 0, "HIGHLAND_MOUNTAIN", False, "YE-GOV-20"),
    GeoHubSpec("YE-RYM", "al-jabin-hub", "Al Jabin (Raymah Capital)", "الجبين (ريمة)", "YE", "Raymah", "ريمة", "GOVERNORATE_CAPITAL", 2, "YER_SANAA", 14.6853, 43.6156, False, 0, "HIGHLAND_MOUNTAIN", False, "YE-GOV-21"),
    GeoHubSpec("YE-SOC", "socotra-hadibu", "Hadibu Port & Terminal (Socotra)", "حديبو — سقطرى", "YE", "Socotra", "سقطرى", "SEAPORT", 1, "YER_ADEN", 12.6488, 54.0189, True, 12, "ISLAND_SEA_AIR", True, "YE-GOV-22"),
    # GCC Core Hubs (SA, AE, OM, KW, QA, BH)
    GeoHubSpec("SA-RUH", "riyadh-dry-port", "Riyadh Dry Port & Logistics Park", "الرياض — الميناء الجاف", "SA", "Riyadh", "الرياض", "DRY_PORT", 1, "SAR", 24.6408, 46.7728, True, 4, "DESERT_HIGHWAY"),
    GeoHubSpec("SA-JED", "jeddah-seaport", "Jeddah Islamic Seaport", "ميناء جدة الإسلامي", "SA", "Makkah", "مكة المكرمة", "SEAPORT", 1, "SAR", 21.4858, 39.1925, True, 5, "COASTAL_HEAT"),
    GeoHubSpec("SA-DMM", "dammam-port", "Dammam (King Abdulaziz Port)", "الدمام — ميناء الملك عبدالعزيز", "SA", "Eastern Province", "المنطقة الشرقية", "SEAPORT", 1, "SAR", 26.4711, 50.1931, True, 4, "COASTAL_HEAT"),
    GeoHubSpec("SA-JUB", "jubail-industrial-port", "Jubail Industrial City & Port", "الجبيل الصناعي", "SA", "Eastern Province", "المنطقة الشرقية", "INDUSTRIAL_CITY", 2, "SAR", 27.0174, 49.6583, True, 4, "COASTAL_HEAT"),
    GeoHubSpec("SA-KHB", "al-khobar-dhahran", "Al-Khobar / Dhahran", "الخبر / الظهران", "SA", "Eastern Province", "المنطقة الشرقية", "COMMERCIAL_HUB", 2, "SAR", 26.2794, 50.2083, False, 0, "COASTAL_HEAT"),
    GeoHubSpec("SA-MKH", "makkah-hub", "Makkah Distribution Hub", "مكة المكرمة", "SA", "Makkah", "مكة المكرمة", "COMMERCIAL_HUB", 2, "SAR", 21.3891, 39.8579, False, 0, "DESERT_HIGHWAY"),
    GeoHubSpec("SA-MED", "madinah-hub", "Madinah Logistics Hub", "المدينة المنورة", "SA", "Al Madinah", "المدينة المنورة", "COMMERCIAL_HUB", 2, "SAR", 24.4672, 39.6111, False, 0, "DESERT_HIGHWAY"),
    GeoHubSpec("SA-YNB", "yanbu-industrial-port", "Yanbu Commercial & Industrial Port", "ميناء ينبع", "SA", "Al Madinah", "المدينة المنورة", "SEAPORT", 2, "SAR", 24.0895, 38.0618, True, 4, "COASTAL_HEAT"),
    GeoHubSpec("SA-TUU", "tabuk-hub", "Tabuk Northern Corridor Hub", "تبوك", "SA", "Tabuk", "تبوك", "COMMERCIAL_HUB", 2, "SAR", 28.3838, 36.555, False, 0, "DESERT_HIGHWAY"),
    GeoHubSpec("SA-NEO", "neom-oxagon", "NEOM / Oxagon Port", "نيوم / ميناء أوكساجون", "SA", "Tabuk", "تبوك", "SEAPORT", 1, "SAR", 28.05, 35.19, True, 3, "PORT_TERMINAL"),
    GeoHubSpec("SA-ELQ", "buraidah-qassim", "Buraidah / Al-Qassim Hub", "بريدة / القصيم", "SA", "Al-Qassim", "القصيم", "COMMERCIAL_HUB", 2, "SAR", 26.326, 43.975, False, 0, "DESERT_HIGHWAY"),
    GeoHubSpec("SA-HAS", "hail-hub", "Hail Logistics Hub", "حائل", "SA", "Hail", "حائل", "COMMERCIAL_HUB", 2, "SAR", 27.5114, 41.7208, False, 0, "DESERT_HIGHWAY"),
    GeoHubSpec("SA-AHB", "abha-khamis-mushait", "Abha / Khamis Mushait", "أبها / خميس مشيط", "SA", "Asir", "عسير", "COMMERCIAL_HUB", 2, "SAR", 18.3093, 42.7327, False, 0, "HIGHLAND_MOUNTAIN"),
    GeoHubSpec("SA-GIZ", "jazan-port", "Jazan Port & Economic City", "ميناء جازان", "SA", "Jazan", "جازان", "SEAPORT", 1, "SAR", 16.8892, 42.5511, True, 4, "COASTAL_HEAT"),
    GeoHubSpec("SA-TWL", "al-tuwal-border", "Al-Tuwal Border (SA ↔ YE West)", "منفذ الطوال", "SA", "Jazan", "جازان", "LAND_BORDER", 2, "SAR", 16.5194, 42.9694, True, 8, "COASTAL_HEAT"),
    GeoHubSpec("SA-EAM", "najran-hub", "Najran Logistics Hub", "نجران", "SA", "Najran", "نجران", "COMMERCIAL_HUB", 2, "SAR", 17.4933, 44.1277, False, 0, "DESERT_HIGHWAY"),
    GeoHubSpec("SA-SHW", "sharurah-hub", "Sharurah Border Staging Hub", "شرورة", "SA", "Najran", "نجران", "COMMERCIAL_HUB", 2, "SAR", 17.4867, 47.1103, True, 4, "DESERT_HIGHWAY"),
    GeoHubSpec("SA-HOF", "hofuf-al-ahsa", "Hofuf / Al-Ahsa Hub", "الهفوف / الأحساء", "SA", "Eastern Province", "المنطقة الشرقية", "COMMERCIAL_HUB", 2, "SAR", 25.38, 49.5888, False, 0, "DESERT_HIGHWAY"),
    GeoHubSpec("SA-TIF", "taif-hub", "Taif Highland Hub", "الطائف", "SA", "Makkah", "مكة المكرمة", "COMMERCIAL_HUB", 3, "SAR", 21.2703, 40.4158, False, 0, "HIGHLAND_MOUNTAIN"),
    GeoHubSpec("SA-ABT", "al-baha-hub", "Al-Baha Hub", "الباحة", "SA", "Al-Baha", "الباحة", "COMMERCIAL_HUB", 3, "SAR", 20.0129, 41.4677, False, 0, "HIGHLAND_MOUNTAIN"),
    GeoHubSpec("SA-AJF", "sakaka-al-jouf", "Sakaka / Al-Jouf Hub", "سكاكا / الجوف", "SA", "Al-Jouf", "الجوف", "COMMERCIAL_HUB", 3, "SAR", 29.9697, 40.2064, False, 0, "DESERT_HIGHWAY"),
    GeoHubSpec("SA-RAE", "arar-northern-hub", "Arar (Northern Borders)", "عرعر", "SA", "Northern Borders", "الحدود الشمالية", "COMMERCIAL_HUB", 3, "SAR", 30.9753, 41.0381, False, 0, "DESERT_HIGHWAY"),
    GeoHubSpec("SA-BTH", "al-batha-border", "Al-Batha Land Border (SA ↔ AE)", "منفذ البطحاء", "SA", "Eastern Province", "المنطقة الشرقية", "LAND_BORDER", 1, "SAR", 24.1322, 51.4489, True, 5, "DESERT_HIGHWAY"),
    GeoHubSpec("AE-DXB", "dubai-port", "Dubai / Jebel Ali Port", "دبي — ميناء جبل علي", "AE", "Dubai", "دبي", "SEAPORT", 1, "AED", 25.0085, 55.0609, True, 4, "PORT_TERMINAL"),
    GeoHubSpec("AE-DWC", "al-maktoum-dubai-south", "Al Maktoum / Dubai South", "دبي الجنوب اللوجستية", "AE", "Dubai", "دبي", "DRY_PORT", 2, "AED", 24.8964, 55.1614, True, 3, "COASTAL_HEAT"),
    GeoHubSpec("AE-AUH", "abu-dhabi-khalifa-port", "Abu Dhabi / Khalifa Port", "أبوظبي — ميناء خليفة", "AE", "Abu Dhabi", "أبوظبي", "SEAPORT", 1, "AED", 24.8092, 54.6478, True, 4, "PORT_TERMINAL"),
    GeoHubSpec("AE-ICD", "abu-dhabi-icad-mussafah", "ICAD / Mussafah Industrial", "أيكاد / مصفح الصناعية", "AE", "Abu Dhabi", "أبوظبي", "INDUSTRIAL_CITY", 2, "AED", 24.3318, 54.5131, False, 0, "COASTAL_HEAT"),
    GeoHubSpec("AE-SHJ", "sharjah-port-khalid", "Sharjah / Port Khalid", "الشارقة — ميناء خالد", "AE", "Sharjah", "الشارقة", "SEAPORT", 2, "AED", 25.3636, 55.3775, True, 4, "COASTAL_HEAT"),
    GeoHubSpec("AE-AJM", "ajman-port", "Ajman Port & Free Zone", "ميناء عجمان", "AE", "Ajman", "عجمان", "SEAPORT", 3, "AED", 25.4184, 55.4426, True, 3, "COASTAL_HEAT"),
    GeoHubSpec("AE-UAQ", "umm-al-quwain-port", "Umm Al Quwain Port", "أم القيوين", "AE", "Umm Al Quwain", "أم القيوين", "SEAPORT", 3, "AED", 25.5647, 55.5552, False, 0, "COASTAL_HEAT"),
    GeoHubSpec("AE-RKT", "ras-al-khaimah-saqr-port", "Ras Al Khaimah / Saqr Port", "رأس الخيمة — ميناء صقر", "AE", "Ras Al Khaimah", "رأس الخيمة", "SEAPORT", 2, "AED", 25.9736, 56.0469, True, 4, "COASTAL_HEAT"),
    GeoHubSpec("AE-FJR", "fujairah-port", "Fujairah Port", "ميناء الفجيرة", "AE", "Fujairah", "الفجيرة", "SEAPORT", 1, "AED", 25.1715, 56.3611, True, 4, "PORT_TERMINAL"),
    GeoHubSpec("AE-AAN", "al-ain-mezyad-border", "Al Ain / Mezyad Border", "العين / منفذ مزيد", "AE", "Abu Dhabi", "أبوظبي", "LAND_BORDER", 2, "AED", 24.0289, 55.8475, True, 4, "DESERT_HIGHWAY"),
    GeoHubSpec("AE-RUW", "ruwais-industrial", "Al Ruwais Industrial City", "الرويس الصناعية", "AE", "Abu Dhabi", "أبوظبي", "INDUSTRIAL_CITY", 3, "AED", 24.1103, 52.7306, False, 0, "DESERT_HIGHWAY"),
    GeoHubSpec("OM-MCT", "muscat-khazaen-dry-port", "Muscat / Khazaen Dry Port", "مسقط — ميناء خزائن الجاف", "OM", "Muscat", "مسقط", "DRY_PORT", 1, "OMR", 23.6819, 57.9912, True, 4, "COASTAL_HEAT"),
    GeoHubSpec("OM-OHS", "sohar-port-freezone", "Sohar Port & Freezone", "ميناء صحار", "OM", "Al Batinah North", "شمال الباطنة", "SEAPORT", 1, "OMR", 24.4922, 56.6186, True, 4, "PORT_TERMINAL"),
    GeoHubSpec("OM-SLL", "salalah-port", "Salalah Seaport & Free Zone", "ميناء صلالة", "OM", "Dhofar", "ظفار", "SEAPORT", 1, "OMR", 16.9562, 54.0067, True, 4, "PORT_TERMINAL"),
    GeoHubSpec("OM-DQM", "duqm-port-sezad", "Duqm Port & SEZAD", "ميناء الدقم", "OM", "Al Wusta", "الوسطى", "SEAPORT", 1, "OMR", 19.6714, 57.7064, True, 4, "COASTAL_HEAT"),
    GeoHubSpec("OM-NIZ", "nizwa-hub", "Nizwa Industrial Hub", "نزوى الصناعية", "OM", "Ad Dakhiliyah", "الداخلية", "INDUSTRIAL_CITY", 2, "OMR", 22.9333, 57.5333, False, 0, "DESERT_HIGHWAY"),
    GeoHubSpec("OM-SUR", "sur-industrial-port", "Sur LNG & Industrial Hub", "صور الصناعية", "OM", "Ash Sharqiyah South", "جنوب الشرقية", "INDUSTRIAL_CITY", 3, "OMR", 22.5667, 59.5289, False, 0, "COASTAL_HEAT"),
    GeoHubSpec("OM-IBR", "ibri-hub", "Ibri Logistics Junction", "عبري", "OM", "Ad Dhahirah", "الظاهرة", "COMMERCIAL_HUB", 2, "OMR", 23.2257, 56.5157, False, 0, "DESERT_HIGHWAY"),
    GeoHubSpec("OM-BRM", "al-buraimi-border", "Al Buraimi Border (OM ↔ AE)", "منفذ البريمي", "OM", "Al Buraimi", "البريمي", "LAND_BORDER", 2, "OMR", 24.2509, 55.7931, True, 4, "DESERT_HIGHWAY"),
    GeoHubSpec("OM-KHS", "khasab-port", "Khasab Port (Musandam)", "ميناء خصب", "OM", "Musandam", "مسندم", "SEAPORT", 3, "OMR", 26.2014, 56.245, True, 4, "COASTAL_HEAT"),
    GeoHubSpec("OM-THM", "thumrait-staging-hub", "Thumrait Logistics Staging", "ثمريت", "OM", "Dhofar", "ظفار", "COMMERCIAL_HUB", 2, "OMR", 17.6667, 54.0333, False, 0, "DESERT_HIGHWAY"),
    GeoHubSpec("OM-MZN", "al-mazyunah-border", "Al-Mazyunah Free Zone & Border", "منفذ المزيونة", "OM", "Dhofar", "ظفار", "LAND_BORDER", 1, "OMR", 17.835, 52.665, True, 5, "DESERT_HIGHWAY"),
    GeoHubSpec("KW-KWI", "kuwait-city-hub", "Kuwait City Commercial Hub", "مدينة الكويت", "KW", "Al Asimah", "العاصمة", "COMMERCIAL_HUB", 1, "KWD", 29.3759, 47.9774, False, 0, "COASTAL_HEAT"),
    GeoHubSpec("KW-SWK", "kuwait-shuwaikh-port", "Shuwaikh Commercial Seaport", "ميناء الشويخ", "KW", "Al Asimah", "العاصمة", "SEAPORT", 1, "KWD", 29.3536, 47.9261, True, 4, "PORT_TERMINAL"),
    GeoHubSpec("KW-SHB", "shuaiba-industrial-port", "Shuaiba Industrial Port", "ميناء الشعيبة", "KW", "Al Ahmadi", "الأحمدي", "SEAPORT", 2, "KWD", 29.0439, 48.1614, True, 4, "COASTAL_HEAT"),
    GeoHubSpec("KW-AHM", "al-ahmadi-industrial", "Al Ahmadi Industrial Hub", "الأحمدي الصناعية", "KW", "Al Ahmadi", "الأحمدي", "INDUSTRIAL_CITY", 2, "KWD", 29.0769, 48.0839, False, 0, "DESERT_HIGHWAY"),
    GeoHubSpec("KW-JHR", "al-jahra-hub", "Al Jahra Western Hub", "الجهراء", "KW", "Al Jahra", "الجهراء", "COMMERCIAL_HUB", 3, "KWD", 29.3375, 47.6581, False, 0, "DESERT_HIGHWAY"),
    GeoHubSpec("KW-SLM", "al-salmi-border", "Al-Salmi Land Border", "منفذ السالمي", "KW", "Al Jahra", "الجهراء", "LAND_BORDER", 2, "KWD", 29.1128, 46.5514, True, 5, "DESERT_HIGHWAY"),
    GeoHubSpec("KW-NWS", "al-nuwaiseeb-border", "Al-Nuwaiseeb Border", "منفذ النويصيب", "KW", "Al Ahmadi", "الأحمدي", "LAND_BORDER", 1, "KWD", 28.5453, 48.3669, True, 4, "COASTAL_HEAT"),
    GeoHubSpec("QA-DOH", "doha-hub", "Doha Logistics & Industrial", "الدوحة", "QA", "Doha", "الدوحة", "COMMERCIAL_HUB", 1, "QAR", 25.2854, 51.531, False, 0, "COASTAL_HEAT"),
    GeoHubSpec("QA-HMD", "hamad-port", "Hamad Port (Qatar Gateway)", "ميناء حمد الدولي", "QA", "Al Wakrah", "الوكرة", "SEAPORT", 1, "QAR", 25.0339, 51.6131, True, 4, "PORT_TERMINAL"),
    GeoHubSpec("QA-MSD", "mesaieed-industrial", "Mesaieed Industrial City", "مسيعيد الصناعية", "QA", "Al Wakrah", "الوكرة", "INDUSTRIAL_CITY", 2, "QAR", 24.9919, 51.5508, True, 4, "COASTAL_HEAT"),
    GeoHubSpec("QA-RLF", "ras-laffan-industrial", "Ras Laffan Industrial City", "رأس لفان الصناعية", "QA", "Al Khor", "الخور", "INDUSTRIAL_CITY", 2, "QAR", 25.9153, 51.5356, False, 0, "COASTAL_HEAT"),
    GeoHubSpec("QA-WKR", "al-wakrah-hub", "Al Wakrah Logistics Corridor", "الوكرة", "QA", "Al Wakrah", "الوكرة", "COMMERCIAL_HUB", 3, "QAR", 25.1715, 51.6034, False, 0, "COASTAL_HEAT"),
    GeoHubSpec("QA-KHR", "al-khor-hub", "Al Khor Commercial Hub", "الخور", "QA", "Al Khor", "الخور", "COMMERCIAL_HUB", 3, "QAR", 25.6804, 51.4969, False, 0, "COASTAL_HEAT"),
    GeoHubSpec("QA-ASM", "abu-samra-border", "Abu Samra Land Border", "منفذ أبو سمرة", "QA", "Al Rayyan", "الريان", "LAND_BORDER", 1, "QAR", 24.7447, 50.855, True, 4, "DESERT_HIGHWAY"),
    GeoHubSpec("BH-BAH", "manama-hub", "Manama Commercial Hub", "المنامة", "BH", "Capital", "العاصمة", "COMMERCIAL_HUB", 1, "BHD", 26.2285, 50.586, False, 0, "COASTAL_HEAT"),
    GeoHubSpec("BH-KBP", "bahrain-hidd-port", "Khalifa Bin Salman Port (Hidd)", "ميناء خليفة بن سلمان", "BH", "Muharraq", "المحرق", "SEAPORT", 1, "BHD", 26.2008, 50.7069, True, 4, "PORT_TERMINAL"),
    GeoHubSpec("BH-MHQ", "muharraq-air-cargo", "Muharraq / Bahrain Cargo Village", "المحرق — قرية الشحن", "BH", "Muharraq", "المحرق", "DRY_PORT", 2, "BHD", 26.2708, 50.6336, True, 3, "COASTAL_HEAT"),
    GeoHubSpec("BH-STR", "sitra-industrial", "Sitra Industrial Area", "سترة الصناعية", "BH", "Capital", "العاصمة", "INDUSTRIAL_CITY", 2, "BHD", 26.1547, 50.6206, False, 0, "COASTAL_HEAT"),
    GeoHubSpec("BH-RFA", "riffa-hub", "Riffa Distribution Hub", "الرفاع", "BH", "Southern", "الجنوبية", "COMMERCIAL_HUB", 3, "BHD", 26.13, 50.555, False, 0, "COASTAL_HEAT"),
    GeoHubSpec("BH-KFC", "king-fahd-causeway-border", "King Fahd Causeway Border", "جسر الملك فهد", "BH", "Northern", "الشمالية", "LAND_BORDER", 1, "BHD", 26.1836, 50.3289, True, 3, "COASTAL_HEAT"),
)

HUB_BY_CODE: dict[str, GeoHubSpec] = {h.hub_code: h for h in MASTER_GEO_HUBS}


def haversine_km(lat1: float, lng1: float, lat2: float, lng2: float) -> float:
    r = 6371.0
    d_lat = math.radians(lat2 - lat1)
    d_lng = math.radians(lng2 - lng1)
    a = (
        math.sin(d_lat / 2) ** 2
        + math.cos(math.radians(lat1)) * math.cos(math.radians(lat2)) * math.sin(d_lng / 2) ** 2
    )
    return 2.0 * r * math.atan2(math.sqrt(a), math.sqrt(1.0 - a))


def estimate_corridor_cents_python(
    origin_code: str,
    destination_code: str,
    equipment_type: str = "FLATBED_12M",
    weight_tons: float = 20.0,
    urgency: str = "STANDARD",
) -> dict[str, Any]:
    """Integer USD-cent parity estimator mirroring TypeScript `estimateCorridorFreight`."""
    origin = HUB_BY_CODE.get(origin_code.upper(), HUB_BY_CODE["YE-ADE"])
    dest = HUB_BY_CODE.get(destination_code.upper(), HUB_BY_CODE["YE-SAH"])
    is_cross_border = origin.country_iso2 != dest.country_iso2
    requires_sea_feeder = origin.is_sea_air_feeder or dest.is_sea_air_feeder

    straight_km = haversine_km(origin.latitude, origin.longitude, dest.latitude, dest.longitude)
    curvature = 1.38 if "HIGHLAND_MOUNTAIN" in (origin.terrain_profile, dest.terrain_profile) else 1.24
    distance_km = max(45, round(straight_km * curvature))

    per_km_map = {
        "FLATBED_12M": 255,
        "FLATBED_13_6M": 275,
        "STEP_DECK": 310,
        "LOWBED_HEAVY": 440,
        "EXTENDABLE_BEAM": 465,
        "CURTAINSIDE": 245,
        "CURTAINSIDER": 245,
        "DRY_BOX_VAN": 215,
        "MEGA_TRAILER": 260,
        "DYNA_LIGHT_TRUCK": 145,
        "REEFER_53": 330,
        "REEFER_CHILLED": 330,
        "REEFER_FROZEN": 350,
        "DUAL_TEMP_PHARMA_VAN": 315,
        "CONTAINER_CHASSIS_40FT": 305,
        "CONTAINER_CHASSIS_20FT": 265,
        "SIDE_LOADER_CONTAINER": 345,
        "FUEL_TANKER": 320,
        "WATER_TANKER": 295,
        "LIQUID_FOOD_TANKER": 295,
        "PNEUMATIC_BULK_CEMENT": 310,
        "TIPPER_DUMP": 260,
        "CAR_CARRIER": 340,
        "LIVESTOCK_CARRIER": 285,
        "CRANE_BOOM_TRUCK": 360,
        "PICKUP_HOTSHOT": 125,
    }
    min_linehaul_map = {
        "LOWBED_HEAVY": 48_000,
        "EXTENDABLE_BEAM": 52_000,
        "DYNA_LIGHT_TRUCK": 14_000,
        "PICKUP_HOTSHOT": 11_000,
    }
    eq = equipment_type.upper()
    per_km_cents = per_km_map.get(eq, 255)
    min_linehaul_cents = min_linehaul_map.get(eq, 26_000)
    payload_factor = 1.0 + max(0.0, weight_tons - 18.0) * 0.015

    base_linehaul_cents = max(min_linehaul_cents, round(distance_km * per_km_cents * payload_factor))
    cross_border_customs_fee_cents = 38_000 if is_cross_border else 0
    terrain_bps = 1100 if "HIGHLAND_MOUNTAIN" in (origin.terrain_profile, dest.terrain_profile) else 350
    port_gate_cents = (6_500 if origin.hub_category == "SEAPORT" else 0) + (
        6_500 if dest.hub_category == "SEAPORT" else 0
    )
    terrain_and_port_surcharge_cents = (
        round((base_linehaul_cents * terrain_bps) / 10_000)
        + port_gate_cents
        + (42_000 if requires_sea_feeder else 0)
    )
    is_cold_chain = ("REEFER" in eq) or (eq == "DUAL_TEMP_PHARMA_VAN")
    cold_chain_reefer_cents = round((base_linehaul_cents * 1400) / 10_000) + 7_500 if is_cold_chain else 0
    urgency_bps = 2200 if urgency.upper() == "CRITICAL" else 1200 if urgency.upper() == "URGENT" else 0
    subtotal = (
        base_linehaul_cents
        + cross_border_customs_fee_cents
        + terrain_and_port_surcharge_cents
        + cold_chain_reefer_cents
    )
    urgency_adjustment_cents = round((subtotal * urgency_bps) / 10_000)
    estimated_total_cents = subtotal + urgency_adjustment_cents

    return {
        "origin_hub_code": origin.hub_code,
        "destination_hub_code": dest.hub_code,
        "distance_km": distance_km,
        "is_cross_border": is_cross_border,
        "requires_sea_air_feeder": requires_sea_feeder,
        "estimated_total_cents": estimated_total_cents,
        "breakdown_cents": {
            "base_linehaul_cents": base_linehaul_cents,
            "cross_border_customs_fee_cents": cross_border_customs_fee_cents,
            "terrain_and_port_surcharge_cents": terrain_and_port_surcharge_cents,
            "cold_chain_reefer_cents": cold_chain_reefer_cents,
            "urgency_adjustment_cents": urgency_adjustment_cents,
            "estimated_total_cents": estimated_total_cents,
        },
    }
