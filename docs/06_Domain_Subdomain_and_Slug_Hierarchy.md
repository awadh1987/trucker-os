# 06. Domain, Subdomain & `<slug>` Routing Hierarchy (`trucker-ye.online`)

This specification defines the canonical domain, subdomain, reserved-route, and dynamic `<slug>` routing architecture for **Trucker OS (`https://trucker-ye.online`)** across Arabic (`RTL`) and English (`LTR`).

---

## 1. Canonical Host & Subdomain Architecture

| Surface | Production Host | Canonical App Router Path | Purpose |
| :--- | :--- | :--- | :--- |
| **Primary Platform & Brand Root** | `https://trucker-ye.online` (`www.trucker-ye.online` → 301 root) | `/` | Bilingual landing, 4-currency Rate Estimator, 110-hub network overview |
| **Public Freight Marketplace** | `https://market.trucker-ye.online` | `/market` | Live truck listings, open loads, instant bids & direct truck rental |
| **Truck & Driver Portal** | `https://driver.trucker-ye.online` | `/truck-portal` | Fleet availability, load tendering, GPS checkpoints, 40% fuel advance, QuickPay |
| **Shipper, Trader & Broker Portal** | `https://shipper.trucker-ye.online` | `/shipper-portal` | Shipment publishing, carrier bid awards, 1-click escrow, eBOL/ePOD inspection |
| **Public Zero-Login Tracking** | `https://track.trucker-ye.online/{token}` | `/track/[token]` | Shareable live corridor GPS map, 0.5-mile geofence timeline, ePOD status |
| **White-Label Tenant Subdomain** | `https://{tenant-slug}.trucker-ye.online` | `/[slug]` | Verified carrier, shipper, broker, or hybrid organization storefront |
| **Tenant Section Views** | `https://{tenant-slug}.trucker-ye.online/{section}` | `/[slug]/[section]` | `fleet`, `loads`, `escrow`, `tracking` |
| **Tenant White-Label Login** | `https://{tenant-slug}.trucker-ye.online/login` | `/[slug]/login` | Branded sign-in portal with organization colors & WhatsApp 2FA |
| **Tenant Admin Consoles** | `https://{tenant-slug}.trucker-ye.online/admin/{side}` | `/[slug]/admin/fleet`, `/[slug]/admin/shipper` | Tenant-isolated Fleet Admin & Shipper Admin portals |

---

## 2. Dynamic `<slug>` Resolution Order (`/[slug]`)

When a request hits `/[slug]` (or `{tenant-slug}.trucker-ye.online`), `@trucker-os/shared-contracts` normalizes the identifier via `normalizeSlug()` and validates it against `RESERVED_APP_SLUGS` before resolving in strict priority order:

1. **Reserved System Guardrail:** If `isReservedSlug(slug)` is `true`, dynamic slug lookup immediately returns `null` so no tenant, truck, load, or hub can ever hijack a system route.
2. **Verified Tenant / Organization:** Matches `tenant.slug` (e.g., `/al-noor-logistics`, `/yemen-grain`).
3. **Commercial Truck Unit:** Matches `truck.slug` or normalized plate number (e.g., `/ye-ade-88214`).
4. **Freight Shipment / Load:** Matches `shipment.slug` or reference code (e.g., `/trk-ye-2026-1001`).
5. **Yemen & GCC Logistics Hub (110 Hubs):** Matches `hub.slug`, `hub.hub_code`, or bilingual alias across all 22 Yemeni governorates and 6 GCC nations (e.g., `/aden-port`, `/sanaa-hub`, `/al-wadiah-border`, `/riyadh-dry-port`, `/jebel-ali-port`).

---

## 3. Reserved Routes & Reserved Subdomains

### Reserved System Subdomains (Never assignable as `{tenant-slug}`)
`www`, `market`, `driver`, `shipper`, `track`, `api`, `admin`, `platform`, `super`, `support`, `help`, `status`, `docs`, `cdn`, `mail`, `smtp`, `imap`, `ftp`, `ws`, `wss`, `auth`, `oauth`, `static`, `assets`, `app`, `m`, `mobile`, `staging`, `dev`, `preview`, `ai`, `assistant`, `voice`, `billing`, `escrow`, `pay`, `webhook`, `webhooks`.

### Reserved Root Path Segments (`RESERVED_APP_SLUGS`)
`account`, `admin`, `ai`, `api`, `app`, `apple-icon`, `assets`, `auth`, `docs`, `driver`, `enterprise`, `for-shippers`, `for-truckers`, `forgot-password`, `help`, `icon`, `login`, `market`, `opengraph-image`, `platform-admin`, `register`, `reset-password`, `robots.txt`, `search`, `shipments`, `shipper`, `shipper-admin`, `shipper-portal`, `sitemap.xml`, `static`, `status`, `super-admin`, `support`, `track`, `truck-admin`, `truck-portal`, `twitter-image`, `www`.

All tenant registration (`/api/v2/auth/register`), slug availability checks (`/api/v2/slugs/check`), and Super Admin tenant provisioning (`/api/v2/admin/super/tenants`) enforce `isReservedSlug()` + `isReservedSubdomain()` synchronously from `@trucker-os/shared-contracts`.

---

## 4. Subdomain Host Detection & Local / Preview Fallback

`apps/web-marketplace/src/middleware.ts` enforces subdomain routing consistently across production and preview environments:

1. **Header Inspection:** Reads `x-forwarded-host` (reverse proxy / Nginx / Cloudflare) falling back to `host`, strips any `:port`, and validates the subdomain label with strict DNS regex `^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$`.
2. **Production Host Mapping (`*.trucker-ye.online`):**
   - `market.trucker-ye.online/` → rewrites internally to `/market`
   - `driver.trucker-ye.online/` → rewrites internally to `/truck-portal`
   - `shipper.trucker-ye.online/` → rewrites internally to `/shipper-portal`
   - `track.trucker-ye.online/{token}` → rewrites internally to `/track/{token}`
   - `{tenant-slug}.trucker-ye.online/{subpath}` → rewrites internally to `/{tenant-slug}/{subpath}` (preserving `/login`, `/fleet`, `/loads`, `/escrow`, `/tracking`, `/admin/fleet`, `/admin/shipper`)
3. **Localhost & Preview Fallback (Port 3000):**
   - On `localhost`, `127.0.0.1`, or `*.run.app` preview hosts, developers and QA can test any subdomain route using `?subdomain=driver`, `?subdomain=shipper`, `?subdomain=market`, `?subdomain=track`, or `?subdomain=al-noor-logistics` without modifying `/etc/hosts`.
   - Never intercepts `/api/*`, `/_next/*`, or static files; rejects path traversal characters (`..`, `//`, `%2f`).

---

## 5. Canonical URLs, `hreflang`, and `lang`/`dir` Consistency

- **Canonical URLs:** Every public route emits `<link rel="canonical">` anchored to `https://trucker-ye.online` (or `process.env.APP_URL`), ensuring `market.trucker-ye.online` and `trucker-ye.online/market` never split search equity.
- **`hreflang` Alternates:** Root and dynamic entity metadata declare bilingual alternates:
  - `ar-YE` / `ar` (`?lang=ar`)
  - `en` (`?lang=en`)
  - `x-default` (canonical URL)
- **`lang` & `dir` Synchronization:** Default HTML renders `lang="ar" dir="rtl"` (Yemen & GCC primary audience) and synchronizes `document.documentElement.lang` and `document.documentElement.dir` (`ar`/`rtl` ↔ `en`/`ltr`) immediately on locale switch or `?lang=` query parameter without layout flicker.
- **4-Currency & Accounting Invariants:** All subdomain and `<slug>` routes share the same `USD`, `SAR`, `YER_ADEN`, and `YER_SANAA` formatter backed by integer USD-cent (`BIGINT`) accounting and balanced US GAAP double-entry verification (`SUM(debit_cents) === SUM(credit_cents)`).
