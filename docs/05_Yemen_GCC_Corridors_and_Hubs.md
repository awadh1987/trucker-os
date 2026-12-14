# 05 — Yemen (22 Governorates) & 6-Country GCC Corridors, Hubs, Borders & Pricing Reference

**Platform:** Trucker OS (`https://trucker-ye.online`)  
**Canonical Code Source of Truth:** `packages/shared-contracts/src/geoRegistry.ts` & `apps/api_python/geo_registry_yemen_gcc.py`  
**Accounting Invariant:** All corridor rates, surcharges, commissions, and escrow splits are computed strictly in safe integer USD cents (`BIGINT`) and presented across `USD`, `SAR`, `YER_ADEN`, and `YER_SANAA`.

---

## 1. Unified Geo-Network Coverage (104 Bilingual Hubs)

Every hub carries:
- Canonical `hub_code`, URL-safe `slug` (automatically routable at `/[slug]`), and search `aliases`
- Bilingual English (`name_en`) & Arabic (`name_ar`) names + governorate/region metadata
- Exact WGS84 `latitude` / `longitude` and `805 m` (**0.5-mile**) arrival/detention geofence ring
- `hub_category`: `SEAPORT`, `LAND_BORDER`, `DRY_PORT`, `INDUSTRIAL_CITY`, `GOVERNORATE_CAPITAL`, or `COMMERCIAL_HUB`
- `tier` (`1` = strategic ports/capitals/primary borders, `2` = remaining governorate capitals & secondary ports/industrial cities, `3` = transit sub-hubs & secondary crossings)
- `local_currency_zone` (`YER_ADEN`, `YER_SANAA`, `SAR`, `AED`, `OMR`, `KWD`, `QAR`, `BHD`) mapped to the 4 platform settlement currencies
- `terrain_profile` (`HIGHLAND_MOUNTAIN`, `COASTAL_HEAT`, `DESERT_HIGHWAY`, `PORT_TERMINAL`, `ISLAND_SEA_AIR`), road curvature multiplier, and surcharge basis points

---

## 2. Republic of Yemen — All 22 Official Governorates (`YE`)

| # | Governorate (EN / AR) | Primary Hub Code & Slug | Additional Ports, Industrial & Border Nodes | Terrain & Currency Zone |
|---|---|---|---|---|
| 1 | **Sana'a Capital Municipality** (`أمانة العاصمة صنعاء`) | `YE-SAH` (`/sanaa-hub`) | — | Highland Mountain · `YER_SANAA` |
| 2 | **Sana'a Governorate** (`محافظة صنعاء`) | `YE-SAN` (`/sanaa-governorate`) | Bani Matar / Manakhah approach | Highland Mountain · `YER_SANAA` |
| 3 | **Aden** (`عدن`) | `YE-ADE` (`/aden-port`) | `YE-AFZ` (`/aden-free-zone`) | Port Terminal / Coastal Heat · `YER_ADEN` |
| 4 | **Taiz** (`تعز`) | `YE-TAI` (`/taiz-hub`) | `YE-HWB` (`/taiz-al-hawban-industrial`), `YE-MOK` (`/al-mokha-port`) | Highland / Red Sea Port · `YER_ADEN` / `YER_SANAA` |
| 5 | **Al Hudaydah** (`الحديدة`) | `YE-HOD` (`/al-hudaydah-port`) | `YE-SLF` (`/al-saleef-port`), `YE-BJL` (`/bajil-industrial`) | Coastal Heat / Bulk Port · `YER_SANAA` |
| 6 | **Hadramaut** (`حضرموت`) | `YE-RIY` (`/al-mukalla-port`) | `YE-GXF` (`/seiyun-hub`), `YE-SHR` (`/ash-shihr-terminal`), **`YE-WAD` (`/al-wadeeah-border`)** | Port / Desert / SA Border · `YER_ADEN` / `SAR` |
| 7 | **Ibb** (`إب`) | `YE-IBB` (`/ibb-hub`) | `YE-YRM` (`/yarim-hub` — Samarah Pass) | Highland Mountain · `YER_SANAA` |
| 8 | **Dhamar** (`ذمار`) | `YE-DHM` (`/dhamar-hub`) | `YE-MBR` (`/mabar-hub`) | Highland Mountain · `YER_SANAA` |
| 9 | **Marib** (`مأرب`) | `YE-MAR` (`/marib-hub`) | `YE-SFR` (`/safer-energy-terminal`) | Desert Energy Corridor · `YER_ADEN` / `SAR` |
| 10 | **Al Mahrah** (`المهرة`) | `YE-GHY` (`/al-ghaydah-hub`) | `YE-NSH` (`/nishtun-port`), **`YE-SHN` (`/shahn-border`)**, **`YE-SRF` (`/sarfait-border`)** | Coastal / OM Border · `YER_ADEN` / `OMR` |
| 11 | **Shabwah** (`شبوة`) | `YE-AXK` (`/ataq-hub`) | `YE-BLH` (`/balhaf-bir-ali-port`) | Desert / Arabian Sea · `YER_ADEN` |
| 12 | **Abyan** (`أبين`) | `YE-ZJB` (`/zinjibar-hub`) | `YE-SHQ` (`/shuqrah-hub`) | Coastal Heat · `YER_ADEN` |
| 13 | **Lahij** (`لحج`) | `YE-LJH` (`/al-houta-hub`) | `YE-AND` (`/al-anad-logistics`) | Coastal / Highway Split · `YER_ADEN` |
| 14 | **Al Dhale'** (`الضالع`) | `YE-DHL` (`/al-dhale-hub`) | `YE-QTB` (`/qaatabah-hub`) | Highland Mountain · `YER_ADEN` |
| 15 | **Al Bayda** (`البيضاء`) | `YE-BYD` (`/al-bayda-hub`) | `YE-RDA` (`/radaa-hub`) | Highland Mountain · `YER_SANAA` |
| 16 | **Hajjah** (`حجة`) | `YE-HJJ` (`/hajjah-hub`) | **`YE-HRD` (`/haradh-border`)**, `YE-MDI` (`/midi-port`) | Highland / Red Sea Border · `YER_SANAA` |
| 17 | **Amran** (`عمران`) | `YE-AMR` (`/amran-hub`) | Cement & North Trunk | Highland Mountain · `YER_SANAA` |
| 18 | **Sa'dah** (`صعدة`) | `YE-SDH` (`/sadah-hub`) | **`YE-ALB` (`/alab-border`)** | Highland Mountain · `YER_SANAA` |
| 19 | **Al Jawf** (`الجوف`) | `YE-JWF` (`/al-hazm-hub`) | **`YE-BUQ` (`/al-buq-border`)** | Desert Plateau · `YER_SANAA` |
| 20 | **Al Mahwit** (`المحويت`) | `YE-MHW` (`/al-mahwit-hub`) | Western Escarpment | Highland Mountain · `YER_SANAA` |
| 21 | **Raymah** (`ريمة`) | `YE-RYM` (`/al-jabin-hub`) | Terraced Mountain Passes | Highland Mountain · `YER_SANAA` |
| 22 | **Socotra Archipelago** (`أرخبيل سقطرى`) | `YE-SOC` (`/socotra-hadibu`) | Sea/Air Feeder via Aden, Mukalla, or Salalah | Island Sea-Air Feeder · `YER_ADEN` / `USD` |

---

## 3. Six GCC Countries Freight Network

1. **Saudi Arabia (`SA` — 23 Hubs):** Riyadh Dry Port (`SA-RUH`), Jeddah Islamic Seaport (`SA-JED`), Dammam King Abdulaziz Port (`SA-DMM`), Jubail (`SA-JUB`), Al-Khobar/Dhahran (`SA-KHB`), Makkah (`SA-MKH`), Madinah (`SA-MED`), Yanbu (`SA-YNB`), Tabuk (`SA-TUU`), NEOM/Oxagon (`SA-NEO`), Buraidah/Qassim (`SA-ELQ`), Hail (`SA-HAS`), Abha/Khamis Mushait (`SA-AHB`), Jazan Port (`SA-GIZ`), Al-Tuwal Border (`SA-TWL`), Najran (`SA-EAM`), Sharurah (`SA-SHW`), Hofuf/Al-Ahsa (`SA-HOF`), Taif (`SA-TIF`), Al-Baha (`SA-ABT`), Sakaka (`SA-AJF`), Arar (`SA-RAE`), and **Al-Batha Border (`SA-BTH`)**.
2. **United Arab Emirates (`AE` — 11 Hubs):** Dubai Jebel Ali (`AE-DXB`), Al Maktoum / Dubai South (`AE-DWC`), Abu Dhabi Khalifa Port (`AE-AUH`), ICAD / Mussafah (`AE-ICD`), Sharjah Port Khalid (`AE-SHJ`), Ajman (`AE-AJM`), Umm Al Quwain (`AE-UAQ`), Ras Al Khaimah Saqr Port (`AE-RKT`), Fujairah (`AE-FJR`), **Al Ain / Mezyad Border (`AE-AAN`)**, and Al Ruwais (`AE-RUW`).
3. **Oman (`OM` — 11 Hubs):** Muscat / Khazaen Dry Port (`OM-MCT`), Sohar Port & Freezone (`OM-OHS`), Salalah Port (`OM-SLL`), Duqm SEZAD (`OM-DQM`), Nizwa (`OM-NIZ`), Sur (`OM-SUR`), Ibri (`OM-IBR`), **Al Buraimi Border (`OM-BRM`)**, Khasab (`OM-KHS`), Thumrait (`OM-THM`), and **Al-Mazyunah Border (`OM-MZN`)**.
4. **Kuwait (`KW` — 7 Hubs):** Kuwait City (`KW-KWI`), Shuwaikh Port (`KW-SWK`), Shuaiba Port (`KW-SHB`), Al Ahmadi (`KW-AHM`), Al Jahra (`KW-JHR`), **Al-Salmi Border (`KW-SLM`)**, and **Al-Nuwaiseeb Border (`KW-NWS`)**.
5. **Qatar (`QA` — 7 Hubs):** Doha (`QA-DOH`), Hamad Port (`QA-HMD`), Mesaieed (`QA-MSD`), Ras Laffan (`QA-RLF`), Al Wakrah (`QA-WKR`), Al Khor (`QA-KHR`), and **Abu Samra Border (`QA-ASM`)**.
6. **Bahrain (`BH` — 6 Hubs):** Manama (`BH-BAH`), Khalifa Bin Salman Port / Hidd (`BH-KBP`), Muharraq Cargo Village (`BH-MHQ`), Sitra (`BH-STR`), Riffa (`BH-RFA`), and **King Fahd Causeway Border (`BH-KFC`)**.

---

## 4. Deterministic Cross-Border Auto-Routing & Customs Readiness Rules

When a shipper or dispatcher requests an estimate between two countries without specifying a manual waypoint, `resolveOptimalBorderHubs` automatically inserts the optimal commercial land border(s):

- **Yemen ↔ Saudi Arabia:** Routes via **Al-Wadiah (`YE-WAD`)** as the primary commercial crossing (or **Haradh `YE-HRD`** when directly serving western Hajjah/Jazan coastal proximity).
- **Yemen ↔ Oman:** Selects the shortest corridor between **Shahn (`YE-SHN`)** (paired with Al-Mazyunah) and **Sarfait (`YE-SRF`)** (coastal Dhofar/Salalah).
- **Yemen ↔ UAE:** Eastern Yemen (Hadramaut / Al Mahrah, `lng >= 48.0°E`) routes via `YE-SHN` → `AE-AAN`; central/western Yemen routes via `YE-WAD` → `SA-BTH`.
- **Yemen ↔ Qatar / Kuwait / Bahrain:** Routes via `YE-WAD` + respective GCC crossing (`QA-ASM`, `KW-NWS`, or `BH-KFC`).
- **Intra-GCC Crossings:** `SA↔AE` via `SA-BTH`, `SA↔QA` via `QA-ASM`, `SA↔BH` via `BH-KFC`, `SA↔KW` via closest of `KW-NWS`/`KW-SLM`, `AE↔OM` via `AE-AAN`/`OM-BRM`.
- **Socotra Archipelago (`YE-SOC`):** Automatically triggers `requiresSeaAirFeeder: true`, adds coastal sea/air transfer surcharge and monsoon advisory, and lists feeder Bill of Lading documentation.

---

## 5. Itemized Integer USD-Cent Pricing Formula

Every estimate strictly preserves:
```text
estimatedTotalCents
  === baseLinehaulCents
    + crossBorderCustomsFeeCents
    + terrainAndPortSurchargeCents
    + coldChainReeferCents
    + urgencyAdjustmentCents
```
- **Road Curvature Factors:** `HIGHLAND_MOUNTAIN` = `1.38x`, `COASTAL_HEAT` = `1.24x`, `PORT_TERMINAL` = `1.22x`, `DESERT_HIGHWAY` = `1.20x`, `ISLAND_SEA_AIR` = `1.15x`.
- **Terrain & Port Surcharges:** Highland grades (`+11.0%`), Coastal heat (`+3.5%`), Seaport drayage (`+4.5%` + `$65` gate fee), Socotra sea/air feeder (`+28.0%` + `$420` transfer base).
- **Cold-Chain Reefer Surcharge:** `+14.0%` + `$75` when crossing coastal heat zones (`42°C+`), `+9.5%` + `$75` otherwise.
- **US GAAP Escrow Split:** `5.0%` marketplace commission (`500 bps`), hard `40.0%` carrier fuel advance ceiling, and optional `2.5%` QuickPay fee — all converted accurately into `USD`, `SAR`, `YER_ADEN`, and `YER_SANAA`.
