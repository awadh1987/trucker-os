# Trucker OS — Dynamic `<slug>` Routing, SEO & Metadata Architecture

---

## 1. Public URL & Dynamic `<slug>` Route Taxonomy

Trucker OS provides clean, shareable, search-indexed root-level slugs on `https://trucker-ye.online/<slug>` alongside dedicated operational portals.

### 1.1 Reserved Application Routes (Protected Namespace)
Static Next.js App Router segments take precedence over `/[slug]` and are explicitly listed in `RESERVED_APP_SLUGS`:
- `/` — Public Marketplace Home
- `/search` — Omni-Search & Yemen/GCC Live Corridor Map
- `/truck-portal` — Pillar 1 Truck & Driver Admin
- `/shipper-portal` — Pillar 2 Shipper & Trader Admin
- `/super-admin` — Platform Governance & FX Oracle Desk
- `/login` — Auth, Registration & OTP Password Reset
- `/account` — User Profile & Security Self-Management
- `/api/*` — Backend Proxy / Preview API Routes

### 1.2 Dynamic Entity Slugs (`/[slug]`)
The unified resolver (`apps/web-marketplace/src/lib/slugRegistry.ts`) resolves any non-reserved slug in deterministic order:
1. **Verified Tenant / Organization** (`kind: 'TENANT'`) — e.g. `/al-saeed-overland`, `/yemen-grain-traders`, `/hadramout-exports`
2. **Live Truck Listing** (`kind: 'TRUCK'`) — slugified plate number, e.g. `/ye-san-41092`, `/ye-ade-88214`, `/sa-ryd-7741` (plus any newly registered unit)
3. **Open Freight Shipment** (`kind: 'SHIPMENT'`) — slugified shipment reference, e.g. `/trk-ye-2026-1001`, `/trk-gcc-2026-1002` (plus any newly published load)
4. **Yemen & GCC Logistics Hub** (`kind: 'HUB'`) — e.g. `/aden-port`, `/sanaa-hub`, `/al-wadeeah-border`, `/jeddah-seaport`

### 1.3 Nested Sub-Routes (`/[slug]/[section]`)
Every resolved entity supports contextual sub-views with canonical breadcrumbs (`Marketplace / Entity / Section`):
- `/[slug]/fleet` — Carrier fleet units or trucks operating near a logistics hub
- `/[slug]/loads` — Shipper/broker open shipments or loads on a hub corridor
- `/[slug]/escrow` — Live interactive Milestone Escrow Calculator & Balanced US GAAP Double-Entry Journal preview in all 4 currencies
- `/[slug]/tracking` — Zero-login corridor telemetry, hub coordinates, and live ETA/geofence status

---

## 2. SEO, OpenGraph & Schema.org JSON-LD Strategy

- **Dynamic `generateMetadata`**: Both `/[slug]/page.tsx` and `/[slug]/[section]/page.tsx` emit tailored `<title>`, `<meta name="description">`, canonical URL (`https://trucker-ye.online/<slug>`), `openGraph`, and `twitter` card metadata derived from the resolved entity.
- **Schema.org Structured Data (`application/ld+json`)**:
  - `TENANT` → `Organization` (with `areaServed`, verified status, and address)
  - `TRUCK` → `Product` / `Vehicle` (with `Offer` price in USD)
  - `SHIPMENT` → `DeliveryEvent` / `Offer` (origin/destination corridor & rate)
  - `HUB` → `Place` (with `GeoCoordinates` latitude/longitude)
- **Clean Fallback Behavior**: Unknown slugs or unsupported sub-sections never crash or expose stack traces; they render a bilingual recovery view (with HTTP-friendly `robots: { index: false }` metadata) offering direct links to verified directory slugs, Omni-Search, and the Marketplace home.
