# Trucker OS — Consolidated Monorepo Directory & File Plan

This document defines the canonical consolidated structure of the `trucker-os` repository after Phase 1 cleanup (eliminating the orphaned root `/api_python/` duplicate folder and introducing `@trucker-os/shared-contracts`).

---

## 1. Repository Topology

```text
trucker-os/
├── .env.example                          # Complete environment template (API, DB, FX, Kafka, S3, Web)
├── .github/workflows/ci_cd.yml           # CI/CD pipeline (Ruff, Pytest, Next.js build)
├── Dockerfile                            # Production FastAPI container image
├── docker-compose.yml                    # Local/Prod stack (Postgres+PostGIS, Redis, Kafka, MinIO, API)
├── package.json                          # Root npm workspaces (apps/web-marketplace, packages/shared-contracts)
├── pyproject.toml                        # Python 3.11+ package, Ruff, Mypy, Pytest config -> apps/api_python
├── turbo.json                            # Turborepo task graph
│
├── docs/                                 # Single Source of Truth Specifications
│   ├── 01_Master_Technical_PRD_and_Architecture-v3.md
│   ├── 02_Directory_and_Shared_Contracts_Plan.md
│   ├── 03_Localization_Currency_and_GAAP_Spec.md
│   └── 04_Dynamic_Slug_Routing_and_SEO_Architecture.md
│
├── packages/
│   └── shared-contracts/                 # @trucker-os/shared-contracts (Zero-dependency TS contracts)
│       ├── package.json
│       ├── tsconfig.json
│       └── src/
│           ├── index.ts                  # Barrel export
│           ├── domain.ts                 # Canonical enums, entities, dual-tenant & slug union types
│           ├── currency.ts               # Integer USD-cent FX conversion, escrow split & GAAP journal validator
│           └── i18n.ts                   # RTL/LTR helpers, reserved slugs, normalization & guest PII masking
│
├── apps/
│   ├── api_python/                       # Canonical FastAPI Backend (ONLY Python backend directory)
│   │   ├── __init__.py
│   │   ├── main.py                       # FastAPI entrypoint, WebSocket Control Tower, CORS & router mounts
│   │   ├── models.py                     # SQLAlchemy 2.0 + PostGIS + TimescaleDB schema
│   │   ├── accounting_service.py         # US GAAP double-entry engine, escrow, 40% fuel advance, 2.5% QuickPay
│   │   ├── currency_and_accounting_v2.py # 4-currency FX oracle, Trial Balance & Income Statement builders
│   │   ├── ai_agents_service.py          # Atlas, Nova, Mercury & Sentinel autonomous bilingual AI agents
│   │   ├── auth_profile_router.py        # Registration, login, profile update & OTP password reset
│   │   ├── fleet_registration_router.py  # Pillar 1 Driver & Truck onboarding
│   │   ├── shipments_router.py           # Pillar 2 Live shipment publishing
│   │   ├── routers_marketplace.py        # 3-Pillar Marketplace & guest PII masking
│   │   ├── routers_search_engine.py      # Omni-search, 20-hub Yemen/GCC gazetteer & GeoJSON output
│   │   ├── routers_telemetry.py          # 10s GPS pings, 0.5-mi geofence, $75/hr detention & public tracking
│   │   ├── routers_wms.py                # SKU catalog, UoM converter, ASN scans & 3D Load-Builder
│   │   ├── seed_yemen_gcc.py             # Yemen & GCC seed dataset
│   │   └── test_marketplace_and_accounting.py
│   │
│   ├── web-marketplace/                  # Next.js 15 App Router Web Platform (trucker-ye.online)
│   │   ├── next.config.ts                # output: 'standalone', transpilePackages: ['@trucker-os/shared-contracts']
│   │   ├── package.json
│   │   ├── tsconfig.json                 # Path aliases for @/* and @trucker-os/shared-contracts
│   │   └── src/
│   │       ├── context/
│   │       │   └── TruckerContext.tsx    # Global Locale (AR/EN), Currency (4x), Live FX, Theme & Auth Provider
│   │       ├── components/
│   │       │   ├── AppShell.tsx          # Unified navigation shell (Top Bar + Regional Utility Bar + Footer)
│   │       │   ├── BrandLogo.tsx         # Trucker OS geometric mark
│   │       │   └── SlugEntityView.tsx    # Interactive public profile / truck / shipment / hub view
│   │       ├── lib/
│   │       │   ├── mockStore.ts          # Preview in-memory store (tenants, trucks, shipments, FX, users)
│   │       │   └── slugRegistry.ts       # Unified dynamic <slug> resolver + Schema.org JSON-LD generator
│   │       └── app/
│   │           ├── layout.tsx            # Google Fonts (Plus Jakarta Sans, IBM Plex Sans Arabic, JetBrains Mono)
│   │           ├── globals.css           # Tailwind v4 + Dark/Light/Desert CSS custom properties + RTL rules
│   │           ├── page.tsx              # Pillar 3 Public Marketplace home
│   │           ├── search/page.tsx       # Omni-search & Yemen/GCC GeoJSON corridor map
│   │           ├── truck-portal/page.tsx # Pillar 1 Truckers & Drivers Admin
│   │           ├── shipper-portal/page.tsx # Pillar 2 Shippers & Traders Admin
│   │           ├── super-admin/page.tsx  # Platform Super Admin (KYB/KYC & Live Dual-Zone FX Oracle)
│   │           ├── login/page.tsx        # Sign In, Register & OTP Self-Reset
│   │           ├── account/page.tsx      # User Profile & Security Self-Management
│   │           ├── [slug]/
│   │           │   ├── page.tsx          # Dynamic Public Slug page (Tenant / Truck / Shipment / Hub) + SEO
│   │           │   └── [section]/page.tsx # Nested sub-routes (fleet, loads, escrow, tracking)
│   │           └── api/v2/[...path]/route.ts # Preview API parity layer for /v2/* endpoints
│   │
│   └── mobile-driver-wms/                # Expo React Native Offline-First Driver & Warehouse App
│       ├── App.tsx                       # SQLite offline queues (GPS, ePOD, ASN barcode scanner)
│       ├── app.json
│       ├── package.json
│       └── tsconfig.json
```

---

## 2. Consolidation Actions Completed in Phase 1

1. **Removed Duplicate `/api_python/`**: Deleted the orphaned root `/api_python/__init__.py` and `/api_python/models.py` (which were byte-for-byte duplicates of `/apps/api_python/models.py`). All imports, CI checks, Dockerfiles, and `pyproject.toml` point exclusively to `apps/api_python/`.
2. **Created `@trucker-os/shared-contracts`**: Established a single TypeScript contract package shared across Next.js pages, server components, API route handlers, and future mobile/web packages.
3. **Preserved All Existing Services**: Retained every FastAPI router, accounting/FX module, autonomous AI agent, seed script, pytest suite, Next.js portal page, and Expo mobile/WMS screen intact.
