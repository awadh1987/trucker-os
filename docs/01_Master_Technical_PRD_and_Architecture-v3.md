# Trucker OS (`trucker-ye.online`) — Master Technical PRD & System Architecture v3

**Document Status**: Single Source of Truth (Phase 1 Consolidated)  
**Production Domain**: `https://trucker-ye.online`  
**Portal Subdomains**: `market.trucker-ye.online`, `driver.trucker-ye.online`, `shipper.trucker-ye.online`, `api.trucker-ye.online`  
**Supported Locales**: Arabic (`ar`, RTL — default) & English (`en`, LTR)  
**Supported Currencies**: `USD` (Ledger Base, integer cents `BIGINT`), `SAR`, `YER_ADEN` (Southern Zone), `YER_SANAA` (Northern Zone)

---

## 1. Executive Vision & Regional Scope

Trucker OS is an end-to-end bilingual Freight Marketplace, Transportation Management System (TMS), Warehouse Management System (WMS), Live GPS Control Tower, Autonomous AI Dispatch suite, and US GAAP Double-Entry Financial Engine purpose-built for Yemen and GCC cross-border logistics corridors.

### Strategic Corridor Network (Built-In Gazetteer)
- **Yemen Seaports & Free Zones**: Aden Port (`YE-ADE`), Al Hudaydah (`YE-HOD`), Al Mukalla (`YE-RIY`)
- **Yemen Inland & Energy Hubs**: Sana'a (`YE-SAH`), Taiz (`YE-TAI`), Ibb (`YE-IBB`), Marib (`YE-MAR`), Dhamar (`YE-DHM`), Sayun (`YE-GXF`), Al Ghaydah (`YE-AAY`), Sa'dah (`YE-SAD`)
- **International Land Borders**: Al Wadeeah (`YE-WAD`), Shahn (`YE-SHN`), Sarfait (`YE-SRF`)
- **GCC Trade Hubs**: Riyadh (`SA-RUH`), Jeddah (`SA-JED`), Dammam (`SA-DMM`), Salalah (`OM-SLL`), Muscat (`OM-MCT`), Dubai (`AE-DXB`)

---

## 2. The Three-Pillar Marketplace Architecture

Trucker OS unifies supply, demand, and open market discovery across three interoperable pillars sharing one canonical PostgreSQL/PostGIS ledger and one Next.js frontend:

### Pillar 1 — Truck & Driver Portal (`/truck-portal`, `driver.trucker-ye.online`, Expo Mobile App)
- **Fleet & Driver Onboarding**: Commercial driver registration (bilingual Arabic/English name, E.164 phone, heavy commercial license, National ID/Passport, GCC/Al Wadeeah cross-border visa approval) paired with commercial truck registration (plate country & number, equipment class such as `FLATBED_12M`, `REEFER_53`, `CURTAINSIDE`, `LOWBED_HEAVY`, payload kg, CBM volume, daily & per-km rates).
- **1-Tap Availability State Machine**: `AVAILABLE_NOW`, `AVAILABLE_SOON`, `EN_ROUTE_LOADED`, `NOT_AVAILABLE`, `MAINTENANCE` with full audit history (`truck_availability_logs`).
- **Offline-First Mobile Driver & WMS Companion (`apps/mobile-driver-wms`)**: Local SQLite queues for 10-second GPS pings, ePOD photo & SVG receiver signatures, and idempotent ASN barcode scanning (EA/BOX/CASE/PALLET).
- **Carrier Treasury**: 40% hard-capped Fuel Advance requests and 2.5% QuickPay instant settlement upon verified POD.

### Pillar 2 — Shipper, Trader & Broker Portal (`/shipper-portal`, `shipper.trucker-ye.online`)
- **Shipment Publishing & Tendering**: Create bilingual freight loads with origin/destination hubs, commodity category, temperature control requirements, target rate (stored in integer USD cents), pickup/delivery windows, and guest PII masking preferences.
- **Direct Truck Rental & Bid Awarding**: Instant booking of available marketplace trucks (daily or per-km contracts) or competitive bid comparison across verified carriers.
- **Milestone Escrow Protection**: Automated escrow contract creation, funding verification, live POD document review, and deterministic release upon delivery.
- **WMS & 3D Load Builder**: SKU catalog, universal UoM conversion (`EA <-> BOX <-> CASE <-> PALLET`), and DOT/trailer cube-and-weight load planning (`SPRINTER_VAN`, `BOX_TRUCK_26`, `DRY_VAN_53`).

### Pillar 3 — Public Marketplace & Dynamic Entity Discovery (`/`, `/search`, `/[slug]`, `market.trucker-ye.online`)
- **Dual Live Boards**: Publicly browsable Available Trucks board and Open Freight Loads board with instant 4-currency switching and RTL/LTR toggle.
- **Omni-Search & Geospatial Map (`/search`)**: Unified query across truck plate, VIN/make, driver/shipper name, truck type, load status, and PostGIS `ST_DWithin` / Haversine radius filtering around any of the 20 Yemen & GCC hubs with GeoJSON FeatureCollection output.
- **Dynamic Public `<slug>` Directory (`/[slug]` & `/[slug]/[section]`)**: Clean SEO-indexed public URLs for verified organizations (`/al-saeed-overland`), truck units (`/ye-san-41092`), freight loads (`/trk-ye-2026-1001`), and regional hubs (`/aden-port`), complete with Schema.org JSON-LD and automatic guest PII redaction.
- **Guest PII Masking Policy**: Unauthenticated visitors see masked phone numbers (`+9677 *** **44`) and redacted shipper identities (`Verified Shipper — Sign in to reveal`). Authenticated verified accounts unlock full dispatch details.

---

## 3. Dual Client Relationships & Multi-Tenant Governance

In Yemen and GCC overland trade, logistics firms frequently act as **both** fleet owners and cargo shippers/brokers. Trucker OS supports this natively:

| Tenant Type | Capabilities | Accounting Ledger Isolation |
|---|---|---|
| `CARRIER` | Owns trucks & drivers, bids on loads, accepts direct rentals, receives escrow settlements & fuel advances | Sub-ledger on GL `1200` (Fuel Advances) and `2000` (Carrier Payables) |
| `SHIPPER` | Publishes loads, rents trucks directly, funds escrow contracts, receives ePOD | Sub-ledger on GL `1100` (AR) and `2100` (Escrow Deposit Liability) |
| `BROKER` | Matches shippers & carriers, enforces `>= 10.0%` broker margin guardrail (`MIN_BROKER_MARGIN_BPS = 1000`) | Dual AP/AR settlement journals with automated commission split |
| `HYBRID` | Single verified KYB organization holding **both** Shipper and Carrier roles under one corporate wallet | Unified tenant ID with strictly segregated Receivable vs Payable sub-ledgers |
| `WAREHOUSE_3PL` | Operates regional warehouses, ASN barcode receiving, inventory stock balances, and cross-docking | Storage & fulfillment revenue tracked on GL `4030` |

- **Relationship Graph**: A `HYBRID` organization can switch seamlessly between `/truck-portal` and `/shipper-portal` without duplicating KYB documents or user accounts.
- **Sub-User Delegation**: Tenant Admins invite dispatchers, accountants, warehouse managers, and commercial drivers with least-privilege RBAC scopes.

---

## 4. Communications, Notifications & Autonomous AI Agents

### 4.1 Transactional & Dispatch Communications
- **In-App Shipment & Rental Threads**: Scoped per `shipment_id` or `rental_booking_id` with full audit trail, bilingual auto-translation hints, and attached ePOD / customs clearance documents (B/L, Al Wadeeah border pass, lumper receipts).
- **Multi-Channel Notification Router**:
  - **WhatsApp Business API** (primary Yemen/GCC driver & trader channel)
  - **SMS Fallback** (low-connectivity corridor checkpoints)
  - **Email** (US GAAP invoices, settlement statements, KYB approvals)
  - **Mobile Push & WebSocket Control Tower** (geofence arrival, reefer temperature excursion, detention timer alerts)

### 4.2 Four Autonomous Bilingual AI Agents (`apps/api_python/ai_agents_service.py`)
1. **Atlas (Driver Check-Call Agent)**: Outbound Voice/SMS/WhatsApp check-calls in Arabic/English, ETA drift analysis, and automated keyword triage for breakdowns, punctures, and border queues.
2. **Nova (Shipper Concierge)**: Instant multi-currency lane quotes across the 20-hub gazetteer and shipment status inquiries.
3. **Mercury (Spot-Rate Negotiator)**: Autonomous carrier rate negotiation enforcing a hard `>= 10.0%` broker margin guardrail.
4. **Sentinel (Vision OCR Auditor)**: Document and photo verification for container seals, cargo securement, and lumper receipts.

---

## 5. Authentication, RBAC & Two-Factor Security (2FA)

- **Primary Auth Flow**: Email or E.164 mobile phone (`+967...`, `+966...`, `+968...`, `+971...`) + salted password hash, issuing short-lived JWT access tokens (`JWT_ACCESS_TOKEN_EXPIRE_MINUTES`) and rotating refresh tokens (`JWT_REFRESH_TOKEN_EXPIRE_DAYS`).
- **Two-Factor Authentication (2FA)**:
  - Mandatory for `SUPER_ADMIN`, `PLATFORM_OPS`, `ACCOUNTANT`, and high-value escrow release / QuickPay bank changes.
  - Supported factors: Authenticator App (`TOTP_APP`), WhatsApp OTP (`WHATSAPP_OTP`), SMS OTP (`SMS_OTP`), and Email OTP (`EMAIL_OTP`).
  - Self-service password recovery via 6-digit time-bound OTP (`/v2/auth/password-reset/request` & `/confirm`).
- **Role-Based Access Control (RBAC)**: `SUPER_ADMIN`, `PLATFORM_OPS`, `CARRIER_ADMIN`, `DISPATCHER`, `DRIVER`, `SHIPPER_ADMIN`, `BROKER_AGENT`, `WAREHOUSE_MANAGER`, `ACCOUNTANT`.
- **Idempotency & Auditability**: Financial and scan endpoints enforce `X-Idempotency-Key` headers and immutable audit logs.

---

## 6. Admin Panels & Control Towers

1. **Platform Super Admin Control Tower (`/super-admin`)**:
   - KYB/KYC verification queue (approve/reject carriers, shippers, brokers, and drivers).
   - Dual-Zone FX Oracle Desk: publish live timestamped rates for `SAR`, `YER_ADEN`, and `YER_SANAA` (with `USD` anchored at `1.000000`).
   - US GAAP Trial Balance & Income Statement oversight, escrow pool liquidity monitoring, and AI agent operational governance.
2. **Trucker & Fleet Admin (`/truck-portal`)**: Driver/truck registration, 1-tap availability toggle, live fleet roster, QuickPay & fuel advance status.
3. **Shipper & Trader Admin (`/shipper-portal`)**: Live shipment publishing, bid management, direct truck booking, milestone escrow tracking.
4. **User Account Control Panel (`/account`)**: Bilingual profile self-management, avatar upload, password rotation, 2FA method settings, and session sign-out.

---

## 7. Multi-Currency & US GAAP Double-Entry Financial Engine

- **Canonical Storage**: Every monetary figure across PostgreSQL (`BIGINT`) and TypeScript (`SafeInteger`) is stored strictly in **integer USD cents**. Floating-point arithmetic is banned from ledger persistence.
- **Dual-Zone Yemen FX Support**: Separate live rate feeds for `YER_ADEN` (default `2,050 YER/USD`, 0 minor decimals) and `YER_SANAA` (default `535 YER/USD`, 0 minor decimals), alongside `SAR` (`3.75 SAR/USD`, 2 minor decimals) and `USD` (`1.00`, 2 minor decimals).
- **Double-Entry Invariant**: Every posted journal entry (`journal_entries` + `journal_lines`) strictly enforces:
  - Minimum 2 lines, single-sided positive integer (`debit_cents > 0 XOR credit_cents > 0`)
  - `SUM(debit_cents) === SUM(credit_cents) > 0`
  - Immutability: posted journals are never mutated or deleted; corrections post a mirror reversal entry (`JournalStatus.REVERSED`).
- **Escrow & Settlement Controls**:
  - Platform commission default: `500 bps` (5.00%)
  - Carrier fuel advance hard cap: `4000 bps` (40.00% of gross freight)
  - Optional QuickPay instant payout fee: `250 bps` (2.50% of post-commission carrier gross)

---

## 8. Live Telemetry, Geofencing & Detention

- **10-Second GPS Ingestion**: Driver mobile app and OBD trackers stream coordinates, speed, heading, fuel level, and reefer temperature via HTTP (`/api/v2/telemetry/ping`) or WebSocket (`/ws/telemetry/control-tower`).
- **Storage & Fan-Out**: Persisted in TimescaleDB hypertables (`gps_telemetry_pings`), latest truck snapshot updated in PostGIS `GEOGRAPHY(POINT, 4326)`, and fanned out across replicas via Redis 7 Pub/Sub (`trucker:gps:live:v1`).
- **Automated Detention Engine**: PostGIS 0.5-mile (`804.672 m`) geofence arrival/departure triggers a 2-hour free-time clock, automatically billing `$75/hr` (`7,500 USD cents/hr`) thereafter.
- **Zero-Login Public Tracking**: Shareable read-only tracking tokens (`GET /v2/tracking/public/{tracking_token}`) and `/[slug]/tracking` views.

---

## 9. Production Deployment Architecture (`https://trucker-ye.online`)

- **Web Frontend**: Next.js 15 (`output: 'standalone'`) running on Node.js 22 behind TLS reverse proxy at `trucker-ye.online`.
- **Core API**: FastAPI + Uvicorn (`apps/api_python/main.py`) with 4 workers, async SQLAlchemy 2.0 (`asyncpg`), Pydantic v2.
- **Data Plane**: PostgreSQL 16 + PostGIS + TimescaleDB, Redis 7 (Pub/Sub + Geo index), Kafka (marketplace/telemetry/accounting/WMS scan topics), S3/MinIO buckets (`documents`, `kyc`, `pod`).
- **AI Studio Preview Mode**: When `NEXT_PUBLIC_API_URL` is unset, `apps/web-marketplace` routes `/api/v2/*` through built-in Next.js App Router API handlers backed by a deterministic in-memory store sharing `@trucker-os/shared-contracts`, enabling full zero-dependency interactive verification while keeping production FastAPI parity.
